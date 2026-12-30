"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

import { AppHeader } from "@/components/web/AppHeader"
import { AppViews } from "@/components/web/AppViews"
import DataLoader from "@/components/web/DataLoader"
import { GuestWelcome } from "@/components/web/GuestWelcome"
import { Onboarding } from "@/components/web/Onboarding"
import { PAGE_GUIDES, PageInfoButton } from "@/components/web/PageInfo"
import { useProfile } from "@/components/web/ProfileProvider"
import { ReminderBridge } from "@/components/web/Reminders"
import { SwipeNav } from "@/components/web/SwipeNav"
import { TabBar } from "@/components/web/TabBar"
import { TransactionSheetHost } from "@/components/web/TransactionSheet"
import { ACCOUNT_PATH, isAppView } from "@/lib/nav"
import useDateStore from "@/store/useYearStore"

function AppFrame({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const { isGuest } = useProfile()
    const accountLocked = isGuest && pathname === ACCOUNT_PATH

    useEffect(() => {
        const { refreshToday } = useDateStore.getState()
        let timer: ReturnType<typeof setTimeout>
        const updateDay = () => {
            clearTimeout(timer)
            refreshToday()
            const now = new Date()
            const midnight = new Date(now)
            midnight.setHours(24, 0, 0, 0)
            timer = setTimeout(updateDay, midnight.getTime() - now.getTime())
        }
        updateDay()
        window.addEventListener("pageshow", updateDay)
        window.addEventListener("focus", updateDay)
        document.addEventListener("visibilitychange", updateDay)
        return () => {
            clearTimeout(timer)
            window.removeEventListener("pageshow", updateDay)
            window.removeEventListener("focus", updateDay)
            document.removeEventListener("visibilitychange", updateDay)
        }
    }, [])

    const frame = (
        <div className="flex min-h-dvh flex-col">
            <AppHeader />
            <main className="mx-auto w-full max-w-2xl flex-1 overflow-x-clip px-4 pt-(--app-content-top) pb-(--app-content-bottom) [--app-content-top:calc(env(safe-area-inset-top)+68px)] [--app-content-bottom:calc(max(env(safe-area-inset-bottom),12px)+96px)]">
                {!accountLocked && (
                    <SwipeNav>
                        <AppViews>{children}</AppViews>
                    </SwipeNav>
                )}
                {pathname !== "/" && pathname !== "/logs" && pathname !== "/login" && (
                    <div className="mt-4">
                        <PageInfoButton key={pathname} guide={PAGE_GUIDES[pathname]} />
                    </div>
                )}
            </main>
            <TabBar />
            <TransactionSheetHost />
            {!isGuest && (
                <>
                    <Onboarding />
                    <ReminderBridge />
                </>
            )}
        </div>
    )

    return isGuest ? <GuestWelcome>{frame}</GuestWelcome> : frame
}

export function AppContent({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    if (!isAppView(pathname)) return children

    return (
        <DataLoader>
            <AppFrame>{children}</AppFrame>
        </DataLoader>
    )
}
