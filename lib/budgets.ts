import type { Category, LogEntry } from "@/lib/types"
import { shiftPersianMonth } from "@/lib/utils"

interface CategorySpending {
    category: Category
    spent: number
}

export type ConfiguredBudget = CategorySpending & { limit: number; usedRatio: number }
export type CategoryBudget = ConfiguredBudget | (CategorySpending & { limit: null; usedRatio: null })

const NEAR_LIMIT = 0.8
const percentFormat = new Intl.NumberFormat("fa-IR", {
    style: "percent",
    maximumFractionDigits: 0,
    roundingMode: "trunc",
})

export function formatBudgetPercent(usedRatio: number) {
    return percentFormat.format(usedRatio)
}

function isCategoryExpense(entry: LogEntry): entry is LogEntry & { key: string } {
    return entry.mode === "decrease" && Boolean(entry.key) && !entry.goal && !entry.boxEntry
}

export function getBudgetTransactions(entries: readonly LogEntry[], categoryId: string) {
    return entries.filter((entry) => isCategoryExpense(entry) && entry.key === categoryId)
        .sort((a, b) => b.date.getTime() - a.date.getTime())
}

function addCategorySpending(totals: Map<string, number>, entries: readonly LogEntry[]) {
    for (const entry of entries) {
        if (!isCategoryExpense(entry)) continue
        totals.set(entry.key, (totals.get(entry.key) ?? 0) + entry.visitors)
    }
}

export function getCategoryBudgets(categories: readonly Category[], entries: readonly LogEntry[]): CategoryBudget[] {
    const spending = new Map<string, number>()
    addCategorySpending(spending, entries)

    return categories.filter((category) => category.kind === "cost").map((category) => {
        const spent = spending.get(category.id) ?? 0
        const limit = category.budget && category.budget > 0 ? category.budget : null
        return limit === null
            ? { category, spent, limit: null, usedRatio: null }
            : { category, spent, limit, usedRatio: spent / limit }
    })
}

export function getBudgetStatus(usedRatio: number | null) {
    if (usedRatio === null) return { text: "بدون سقف", tone: "ok", atRisk: false } as const
    if (usedRatio > 1) return { text: "بیشتر از سقف", tone: "danger", atRisk: true } as const
    if (usedRatio === 1) return { text: "به سقف رسیده", tone: "danger", atRisk: true } as const
    if (usedRatio >= NEAR_LIMIT) return { text: "نزدیک سقف", tone: "warning", atRisk: true } as const
    return { text: "در محدودهٔ بودجه", tone: "ok", atRisk: false } as const
}

export function daysLeftInMonth(today: Date) {
    const tomorrow = new Date(today)
    const startOfNextMonth = shiftPersianMonth(today, 1)
    const start = tomorrow.setHours(24, 0, 0, 0)
    const end = startOfNextMonth.setHours(0, 0, 0, 0)
    return Math.max(0, Math.round((end - start) / 86_400_000))
}

export function averageCategorySpending(months: readonly (readonly LogEntry[])[]) {
    const averages = new Map<string, number>()
    // ماه بدون تراکنش می‌تواند قبل از شروع ثبت یا نشان‌دهندهٔ دادهٔ ناقص باشد.
    if (months.length === 0 || months.some((entries) => entries.length === 0)) return averages

    const totals = new Map<string, number>()
    for (const entries of months) addCategorySpending(totals, entries)
    for (const [categoryId, spent] of totals) {
        const average = Math.round(spent / months.length)
        if (average > 0) averages.set(categoryId, average)
    }
    return averages
}
