"use client"

import { useEffect, useRef, useState } from "react"
import { formatMoney, moneyDecimals } from "@/lib/money"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

export function useAnimatedValue(value: number, duration: number, initialValue = value, ease = easeOut) {
    const [display, setDisplay] = useState(initialValue)
    const fromRef = useRef(initialValue)

    useEffect(() => {
        const from = fromRef.current
        if (from === value) return

        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const start = performance.now()
        let frame = 0

        const tick = (now: number) => {
            const t = reduce ? 1 : Math.min(1, (now - start) / duration)
            const current = from + (value - from) * ease(t)
            fromRef.current = t === 1 ? value : current
            setDisplay(t === 1 ? value : current)
            if (t < 1) frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [value, duration, ease])

    return display
}

// عدد با شمارش نرم از مقدار قبلی به مقدار جدید
export function AnimatedNumber({ value, duration = 500, from }: { value: number; duration?: number; from?: number }) {
    const unit = useMoneyUnit()
    const display = useAnimatedValue(value, duration, from)
    // اعداد میانی با همان دقت مقدار نهایی نمایش داده می‌شوند؛ وگرنه «۱۲٫۳۴۶» (ممیز) شبیه «۱۲٬۳۴۶» (هزارگان) دیده می‌شود
    return <span className="num">{formatMoney(display, unit, moneyDecimals(value, unit))}</span>
}
