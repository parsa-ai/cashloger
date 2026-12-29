import { LogEntry } from "@/lib/types"
import { addDays, shiftPersianMonth } from "@/lib/utils"

export function summarizeCashFlow(entries: readonly LogEntry[]) {
    let income = 0
    let costs = 0
    let saved = 0

    for (const entry of entries) {
        if (entry.goal) saved += entry.mode === "decrease" ? entry.visitors : -entry.visitors
        else if (entry.mode === "increase") income += entry.visitors
        else costs += entry.visitors
    }

    return { income, costs, saved, net: income - costs - saved }
}

export function cashBalanceAtMonth(
    entries: readonly LogEntry[],
    month: Date,
    today: Date,
) {
    const nextMonth = shiftPersianMonth(month, 1)
    const tomorrow = addDays(today, 1)
    const end = Math.min(nextMonth.setHours(0, 0, 0, 0), tomorrow.setHours(0, 0, 0, 0))
    let balance = 0

    for (const entry of entries) {
        if (entry.date.getTime() < end) {
            // تراکنش‌های هدف و صندوق هم در دفتر تغییر نقدی دارند.
            balance += entry.mode === "increase" ? entry.visitors : -entry.visitors
        }
    }

    return balance
}
