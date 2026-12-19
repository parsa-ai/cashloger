"use client"

import { useEffect, useState } from "react"
import type { Session } from "@supabase/supabase-js"
import { Loader2 } from "lucide-react"

import { ProfileProvider } from "@/components/web/ProfileProvider"
import { createClient, createSessionClient } from "@/lib/supabase/client"
import { useLogStore } from "@/store/useChartStore"

// The cached app shell is shared. Only the current browser session can open
// an account's snapshot, and an account change unmounts all private views.
function DataLoader({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null)
    const [ready, setReady] = useState(false)
    const [profile, setProfile] = useState<{ userId: string; username: string | null } | null>(null)
    const storeUserId = useLogStore((s) => s.userId)
    const userId = session?.user.id ?? null

    useEffect(() => {
        const supabase = createClient()
        let cancelled = false
        let revision = 0

        const updateSession = (next: Session | null) => {
            if (cancelled) return
            revision++
            const store = useLogStore.getState()
            if (store.userId && store.userId !== next?.user.id) {
                // Preserve pending offline changes if a session expires unexpectedly.
                // An explicit sign-out removes the snapshot after confirmation.
                store.reset(store.queue.length === 0)
            }
            setSession(next)
            setReady(true)
            if (!next && navigator.onLine) window.location.replace("/login")
        }

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
            updateSession(next)
        })

        const refreshSession = async () => {
            const started = revision
            try {
                const { data, error } = await supabase.auth.getSession()
                if (cancelled || started !== revision || error) return
                updateSession(data.session)
                return data.session
            } catch {
                // Keep the current account available if the network is down.
            }
        }
        const onVisible = () => {
            if (document.visibilityState !== "visible") return
            void refreshSession().then(() => useLogStore.getState().sync())
        }
        const onOnline = () => {
            void refreshSession().then(() => useLogStore.getState().setOnline(true))
        }
        const onOffline = () => useLogStore.getState().setOnline(false)
        const timer = setInterval(() => {
            void refreshSession().then(() => {
                const store = useLogStore.getState()
                if (store.queue.length > 0) void store.sync()
            })
        }, 30_000)

        window.addEventListener("focus", onVisible)
        window.addEventListener("pageshow", onVisible)
        window.addEventListener("online", onOnline)
        window.addEventListener("offline", onOffline)
        document.addEventListener("visibilitychange", onVisible)
        return () => {
            cancelled = true
            subscription.unsubscribe()
            clearInterval(timer)
            window.removeEventListener("focus", onVisible)
            window.removeEventListener("pageshow", onVisible)
            window.removeEventListener("online", onOnline)
            window.removeEventListener("offline", onOffline)
            document.removeEventListener("visibilitychange", onVisible)
        }
    }, [])

    useEffect(() => {
        if (!userId) return
        const store = useLogStore.getState()
        store.init(userId)
        if (!navigator.onLine) store.setOnline(false)
    }, [userId])

    useEffect(() => {
        if (!session) return
        let cancelled = false
        const id = session.user.id
        void createSessionClient(session).from("profiles").select("username").eq("id", id).maybeSingle()
            .then(({ data, error }) => {
                if (!cancelled && !error) setProfile({ userId: id, username: data?.username ?? null })
            })
        return () => { cancelled = true }
    }, [session])

    if (!session || storeUserId !== userId) {
        return (
            <div className="grid min-h-dvh place-content-center text-center text-muted-foreground" role="status">
                {!ready || session ? <Loader2 className="mx-auto size-6 animate-spin" /> : (
                    <button className="text-primary" onClick={() => window.location.reload()}>برای ورود دوباره تلاش کن</button>
                )}
            </div>
        )
    }

    return (
        <ProfileProvider key={userId} username={profile?.userId === userId ? profile.username : null} email={session.user.email ?? null}>
            {children}
        </ProfileProvider>
    )
}

export default DataLoader
