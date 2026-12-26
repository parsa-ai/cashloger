"use client"

import { useEffect, useState } from "react"
import { isAuthRetryableFetchError, type Session } from "@supabase/supabase-js"
import { Loader2 } from "lucide-react"

import { ProfileProvider } from "@/components/web/ProfileProvider"
import { createClient, createSessionClient, readOfflineAccount } from "@/lib/supabase/client"
import { consumeGuestSignIn, GUEST_ID, GUEST_SIGN_IN_PARAM, loadSnapshot } from "@/lib/sync"
import { useLogStore } from "@/store/useChartStore"

type Account = { id: string; email: string | null }

// The cached app shell is shared. Only the current browser account can open
// its saved snapshot, and an account change unmounts all private views.
function DataLoader({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null)
    const [account, setAccount] = useState<Account | null>()
    const [profile, setProfile] = useState<{ userId: string; username: string | null } | null>(null)
    const storeUserId = useLogStore((s) => s.userId)
    const userId = account === undefined ? undefined : account?.id ?? GUEST_ID

    useEffect(() => {
        const supabase = createClient()
        let cancelled = false
        let revision = 0
        let sessionResolved = false
        let refreshing = false

        const openAccount = (next: Account | null, online: boolean, clearPrevious = false) => {
            const store = useLogStore.getState()
            const nextId = next?.id ?? GUEST_ID
            if (store.userId && store.userId !== nextId && store.userId !== GUEST_ID) {
                store.reset(clearPrevious && store.queue.length === 0)
            }
            store.init(nextId, online)
            setAccount(next)
        }

        const updateSession = (next: Session | null) => {
            if (cancelled) return
            revision++
            sessionResolved = true
            setSession(next)
            openAccount(next && { id: next.user.id, email: next.user.email ?? null }, navigator.onLine, true)
            if (!next) return

            const url = new URL(window.location.href)
            const transfer = url.searchParams.get(GUEST_SIGN_IN_PARAM)
            if (!transfer) return

            if (consumeGuestSignIn(transfer)) useLogStore.getState().importGuest()
            url.searchParams.delete(GUEST_SIGN_IN_PARAM)
            window.history.replaceState(window.history.state, "", url)
        }

        const restoreOffline = async () => {
            const started = revision
            const saved = await readOfflineAccount()
            if (cancelled || started !== revision) return

            const currentId = useLogStore.getState().userId
            setSession(null)
            openAccount(saved && (saved.id === currentId || loadSnapshot(saved.id)) ? saved : null, false)
        }

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
            // INITIAL_SESSION can report null when a refresh fails on the network.
            if (next || event === "SIGNED_OUT") updateSession(next)
        })

        const refreshSession = async () => {
            if (refreshing) return
            if (!navigator.onLine) {
                await restoreOffline()
                return
            }
            refreshing = true
            const started = revision
            try {
                const { data, error } = await supabase.auth.getSession()
                if (cancelled || started !== revision) return
                if (isAuthRetryableFetchError(error)) await restoreOffline()
                else updateSession(data.session)
            } catch {
                if (!cancelled && started === revision) await restoreOffline()
            } finally {
                refreshing = false
            }
        }

        // A stalled connection can still report navigator.onLine as true.
        const startupTimeout = setTimeout(() => {
            if (!sessionResolved) void restoreOffline()
        }, 2000)
        void refreshSession()

        const onVisible = () => {
            if (document.visibilityState === "visible") void refreshSession()
        }
        const onOnline = () => { void refreshSession() }
        const onOffline = () => useLogStore.getState().setOnline(false)
        const timer = setInterval(() => {
            const store = useLogStore.getState()
            if (navigator.onLine && (!sessionResolved || !store.isOnline || store.queue.length > 0 || store.guestImport === "pending")) {
                void refreshSession()
            }
        }, 30_000)

        window.addEventListener("focus", onVisible)
        window.addEventListener("pageshow", onVisible)
        window.addEventListener("online", onOnline)
        window.addEventListener("offline", onOffline)
        document.addEventListener("visibilitychange", onVisible)
        return () => {
            cancelled = true
            subscription.unsubscribe()
            clearTimeout(startupTimeout)
            clearInterval(timer)
            window.removeEventListener("focus", onVisible)
            window.removeEventListener("pageshow", onVisible)
            window.removeEventListener("online", onOnline)
            window.removeEventListener("offline", onOffline)
            document.removeEventListener("visibilitychange", onVisible)
        }
    }, [])

    useEffect(() => {
        if (!session || !navigator.onLine) return
        let cancelled = false
        const id = session.user.id
        void createSessionClient(session).from("profiles").select("username").eq("id", id).maybeSingle()
            .then(({ data, error }) => {
                if (!cancelled && !error) setProfile({ userId: id, username: data?.username ?? null })
            })
        return () => { cancelled = true }
    }, [session])

    if (userId === undefined || storeUserId !== userId) {
        return (
            <div className="grid min-h-dvh place-content-center text-center text-muted-foreground" role="status">
                <Loader2 className="mx-auto size-6 animate-spin" />
            </div>
        )
    }

    return (
        <ProfileProvider key={userId} username={profile?.userId === userId ? profile.username : null} email={account?.email ?? null} isGuest={!account}>
            {children}
        </ProfileProvider>
    )
}

export default DataLoader
