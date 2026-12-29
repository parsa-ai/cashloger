"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, LogIn } from "lucide-react"
import { sleepy } from "blobatar/expression"

import { UserBlob } from "@/components/web/Avatars"
import { MonthPicker } from "@/components/web/MonthPicker"
import { NavLink } from "@/components/web/NavLink"
import { PAGE_GUIDES } from "@/components/web/PageInfo"
import { useBlobName, useProfile } from "@/components/web/ProfileProvider"
import { BUDGETS_PATH, navigate, tabIndex, TOOLS_PATH } from "@/lib/nav"
import { haptic } from "@/lib/utils"
import { useLogStore } from "@/store/useChartStore"

// صفحهٔ بالادستی هر صفحهٔ داخلی، وقتی تاریخچه‌ای برای برگشت نیست
const PARENTS: Record<string, string> = {
    "/user": "/",
    "/categories": TOOLS_PATH,
    "/goals": TOOLS_PATH,
    "/boxes": TOOLS_PATH,
    [BUDGETS_PATH]: TOOLS_PATH,
}

// «در حال ارسال» فقط اگر بیش از یک لحظه طول بکشد، تا با هر ثبت چشمک نزند
function useSending() {
    const isOnline = useLogStore((s) => s.isOnline)
    const pending = useLogStore((s) => s.queue.length)
    const [slow, setSlow] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => setSlow(pending > 0), pending > 0 ? 1500 : 0)
        return () => clearTimeout(timer)
    }, [pending])

    return isOnline && pending > 0 && slow
}

// تراشهٔ پروفایل (هم‌شکل تراشهٔ دسته‌ها): وضعیت همگام‌سازی را هم خود بلاب نشان می‌دهد؛
// آفلاین چشم‌هایش را می‌بندد و تعداد ارسال‌نشده‌ها کنارش می‌آید، در حال ارسال حلقه‌ای دورش می‌چرخد
function ProfileChip() {
    const blobName = useBlobName()
    const isOnline = useLogStore((s) => s.isOnline)
    const pending = useLogStore((s) => s.queue.length)
    const sync = useLogStore((s) => s.sync)
    const sending = useSending()

    const status = !isOnline
        ? pending > 0
            ? `آفلاین، ${pending.toLocaleString("fa-IR")} تراکنش ارسال نشده`
            : "آفلاین"
        : sending
          ? "در حال ارسال"
          : "همگام است"

    return (
        <NavLink
            href="/user"
            aria-label={`پروفایل (${status})`}
            onClick={() => {
                haptic()
                if (pending > 0) void sync()
            }}
            className="glass press pointer-events-auto flex h-11 items-center gap-2 justify-self-start rounded-full ps-1 pe-3.5 text-[14px] font-semibold"
        >
            <span className="relative grid size-9 shrink-0 place-items-center">
                <UserBlob name={blobName} size={sending ? 30 : 36} expression={isOnline ? undefined : sleepy} className="transition-[width,height] duration-300" />
                {sending && (
                    <span aria-hidden className="absolute inset-0 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
                )}
                {!isOnline && (
                    <span
                        aria-hidden
                        className="num absolute -end-1 -top-1 grid h-[18px] min-w-[18px] animate-fade-in place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-white ring-2 ring-background"
                    >
                        {pending > 0 ? pending.toLocaleString("fa-IR") : "!"}
                    </span>
                )}
            </span>
            پروفایل
        </NavLink>
    )
}

// دکمهٔ برگشت صفحه‌های داخلی: اگر از داخل برنامه آمده‌ایم همان‌جا برمی‌گردد، وگرنه به صفحهٔ بالادستی
// آیا داخل همین برنامه جابه‌جا شده‌ایم (پس history.back از برنامه بیرون نمی‌رود)
let entryPath: string | null = null
let navigated = false

function BackButton({ pathname }: { pathname: string }) {
    return (
        <button
            type="button"
            aria-label="بازگشت"
            onClick={() => {
                haptic()
                if (navigated) window.history.back()
                else navigate(PARENTS[pathname] ?? "/", { replace: true })
            }}
            className="glass press pointer-events-auto grid size-11 place-items-center justify-self-start rounded-full text-primary"
        >
            <ChevronRight className="size-6" />
        </button>
    )
}

// هدر شناور شیشه‌ای: پروفایل یا برگشت، عنوان صفحه، انتخاب ماه در تب‌ها
export function AppHeader() {
    const pathname = usePathname()
    const { isGuest } = useProfile()
    const isTab = tabIndex(pathname) !== -1
    const guide = PAGE_GUIDES[pathname]
    const showMonth = pathname === "/" || pathname === "/logs"

    useEffect(() => {
        if (entryPath === null) entryPath = pathname
        else if (pathname !== entryPath) navigated = true
    }, [pathname])

    return (
        <>
            {/* محو شدن محتوا زیر نوار وضعیت گوشی */}
            <div
                aria-hidden
                className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[calc(env(safe-area-inset-top)+72px)] bg-gradient-to-b from-background via-background/70 to-transparent"
            />
            <header className="pointer-events-none fixed inset-x-0 top-0 z-40 pt-[calc(env(safe-area-inset-top)+8px)]">
                <div className="mx-auto grid max-w-2xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4">
                    {isTab ? (
                        isGuest ? (
                            <Link href="/login" prefetch={false} className="glass press pointer-events-auto flex h-11 items-center gap-2 justify-self-start rounded-full px-3.5 text-[14px] font-semibold text-primary">
                                <LogIn aria-hidden className="size-[18px]" />
                                ورود
                            </Link>
                        ) : <ProfileChip />
                    ) : <BackButton pathname={pathname} />}

                    {showMonth ? (
                        <>
                            <h1 className="sr-only">{guide.title}</h1>
                            <MonthPicker className="glass pointer-events-auto justify-self-end" />
                        </>
                    ) : (
                        <div className="glass pointer-events-auto flex h-11 min-w-0 items-center justify-center rounded-full px-5">
                            <h1 key={pathname} className="animate-fade-in truncate text-[16px] font-bold">
                                {guide.title}
                            </h1>
                        </div>
                    )}
                </div>
            </header>
        </>
    )
}
