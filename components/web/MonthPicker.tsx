"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn, formatMonthTitle, haptic, isSamePersianMonth, shiftPersianMonth } from "@/lib/utils"
import useDateStore from "@/store/useYearStore"

export function MonthPicker({ className }: { className?: string }) {
    const date = useDateStore((s) => s.date)
    const today = useDateStore((s) => s.today)
    const setDate = useDateStore((s) => s.setDate)
    const isCurrent = isSamePersianMonth(date, today)

    const go = (months: number) => {
        haptic()
        setDate(shiftPersianMonth(date, months))
    }

    return (
        <div className={cn("flex h-11 max-w-full min-w-0 items-center rounded-full px-1", className)}>
            <button type="button" onClick={() => go(-1)} aria-label="ماه قبل" className="press grid h-9 w-8 shrink-0 place-items-center text-primary min-[375px]:w-9">
                <ChevronRight className="size-5" />
            </button>
            <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                    haptic()
                    setDate(today)
                }}
                aria-label={isCurrent ? undefined : "برگشت به این ماه"}
                className={cn(
                    "press h-8 min-w-0 rounded-full px-2 text-[14px] font-semibold transition-colors duration-200 sm:min-w-[72px]",
                    !isCurrent && "bg-tint text-primary"
                )}
            >
                <span key={date.toDateString()} className="block animate-fade-in truncate">
                    {formatMonthTitle(date)}
                </span>
            </button>
            <button
                type="button"
                onClick={() => go(1)}
                disabled={isCurrent}
                aria-label="ماه بعد"
                className="press grid h-9 w-8 shrink-0 place-items-center text-primary transition-opacity disabled:opacity-25 min-[375px]:w-9"
            >
                <ChevronLeft className="size-5" />
            </button>
        </div>
    )
}
