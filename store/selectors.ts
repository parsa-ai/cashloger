import { useMemo } from "react"

import { allBoxStats, holdingsValue } from "@/lib/boxes"
import { goalBalances } from "@/lib/goals"
import { getPersianYearMonth } from "@/lib/utils"
import { Box, LogEntry, LogKind, YearlyLog } from "@/lib/types"
import { useLogStore } from "@/store/useChartStore"

const EMPTY: LogEntry[] = []

// تراکنش‌های ماه شمسیِ تاریخ داده‌شده
export function getMonthEntries(logs: readonly YearlyLog[], { year, month }: ReturnType<typeof getPersianYearMonth>) {
    return logs.find((y) => y.year === year)?.months.find((m) => m.month === month)?.entries ?? EMPTY
}

export function useMonthEntries(date: Date) {
    const month = getPersianYearMonth(date)
    return useLogStore((s) => getMonthEntries(s.logs, month))
}

// دسته‌های یک نوع، پرکاربردترها اول (هم‌تعدادها به ترتیب ساخت)
export function useCategoriesByUsage(kind: LogKind) {
    const categories = useLogStore((s) => s.categories)
    const entries = useLogStore((s) => s.entries)
    return useMemo(() => {
        const counts = new Map<string, number>()
        for (const e of entries) if (e.key) counts.set(e.key, (counts.get(e.key) ?? 0) + 1)
        return categories
            .filter((c) => c.kind === kind)
            .map((c, i) => ({ c, i, n: counts.get(c.id) ?? 0 }))
            .sort((a, b) => b.n - a.n || a.i - b.i)
            .map(({ c }) => c)
    }, [categories, entries, kind])
}

// موجودی فعلی هر هدف (مبلغ اولیه + تراکنش‌های هدف)
export function useGoalBalances() {
    const goals = useLogStore((s) => s.goals)
    const entries = useLogStore((s) => s.entries)
    return useMemo(() => goalBalances(goals, entries), [goals, entries])
}

// پس‌انداز هر هدف: نقد (از useGoalBalances) + ارزش سهم صندوق‌ها، به تومان
export function useGoalTotals() {
    const goals = useLogStore((s) => s.goals)
    const stats = useBoxStats()
    const balances = useGoalBalances()
    return useMemo(() => {
        const totals = new Map<string, { cash: number; holdings: number; total: number }>()
        for (const goal of goals) {
            const cash = balances.get(goal.id) ?? 0
            const holdings = holdingsValue(goal, stats)
            totals.set(goal.id, { cash, holdings, total: cash + holdings })
        }
        return totals
    }, [goals, stats, balances])
}

// صندوقِ هر خرید/فروش (شناسهٔ BoxEntry ← Box)، برای نمایش تراکنش‌های صندوق
export function useBoxByEntry() {
    const boxes = useLogStore((s) => s.boxes)
    const entries = useLogStore((s) => s.boxEntries)
    return useMemo(() => {
        const byId = new Map(boxes.map((b) => [b.id, b]))
        const map = new Map<string, Box>()
        for (const e of entries) {
            const box = byId.get(e.box_id)
            if (box) map.set(e.id, box)
        }
        return map
    }, [boxes, entries])
}

// مقدار و بهای خرید هر صندوق از روی خرید و فروش‌هایش
export function useBoxStats() {
    const boxes = useLogStore((s) => s.boxes)
    const entries = useLogStore((s) => s.boxEntries)
    return useMemo(() => allBoxStats(boxes, entries), [boxes, entries])
}
