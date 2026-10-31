import { Box, BoxEntry, Goal } from "@/lib/types"

// واحدهای قابل انتخاب. مقدارها همیشه به واحد پایهٔ هر خانواده (factor = 1) ذخیره می‌شوند
// و واحد صندوق فقط شکل نمایش را عوض می‌کند (مثلاً ۴٫۶۰۸ گرم = ۱ مثقال، ۱۰۰ سنت = ۱ دلار)
export const UNITS = [
    { id: "gram", label: "گرم", family: "weight", factor: 1 },
    { id: "mithqal", label: "مثقال", family: "weight", factor: 4.608 },
    { id: "sot", label: "سوت", family: "weight", factor: 0.001 },
    { id: "dollar", label: "دلار", family: "usd", factor: 1 },
    { id: "cent", label: "سنت", family: "usd", factor: 0.01 },
    { id: "euro", label: "یورو", family: "eur", factor: 1 },
    { id: "pound", label: "پوند", family: "gbp", factor: 1 },
    { id: "penny", label: "پنی", family: "gbp", factor: 0.01 },
    { id: "usdt", label: "تتر", family: "usdt", factor: 1 },
    { id: "btc", label: "بیت‌کوین", family: "btc", factor: 1 },
    { id: "satoshi", label: "ساتوشی", family: "btc", factor: 1e-8 },
    { id: "coin", label: "سکه", family: "coin", factor: 1 },
    { id: "piece", label: "عدد", family: "piece", factor: 1 },
] as const

export interface Unit {
    id: string
    label: string
    family: string
    factor: number
}

// صندوق‌های آماده؛ با یک لمس نام و واحد پر می‌شود. بقیه را کاربر با «دیگر» می‌سازد
export const BOX_PRESETS = [
    { id: "gold", label: "طلا", unit: "gram" },
    { id: "dollar", label: "دلار", unit: "dollar" },
    { id: "euro", label: "یورو", unit: "euro" },
    { id: "usdt", label: "تتر", unit: "usdt" },
    { id: "coin", label: "سکه", unit: "coin" },
    { id: "btc", label: "بیت‌کوین", unit: "btc" },
] as const

// برای صندوق دلخواه: یک واحد پایه از هر خانواده
export const BASE_UNITS: Unit[] = UNITS.filter((u) => u.factor === 1)

export function getUnit(id: string): Unit {
    // صندوق‌های قدیمی ممکن است واحد متنی داشته باشند؛ همان متن، بدون تبدیل
    return UNITS.find((u) => u.id === id) ?? { id, label: id, family: `raw:${id}`, factor: 1 }
}

export function familyUnits(unit: Unit): Unit[] {
    const units = UNITS.filter((u) => u.family === unit.family)
    return units.length > 0 ? units : [unit]
}

// حداکثر رقم اعشار مقدار (برای بیت‌کوین و مانند آن)
export const QTY_DECIMALS = 8

// جلوگیری از خطای ممیز شناور در جمع و تفریق مقدارها (۰٫۱ + ۰٫۲)
export function roundQty(value: number) {
    return Math.round(value * 1e8) / 1e8
}

export function formatQty(value: number) {
    return value.toLocaleString("fa-IR", { maximumFractionDigits: QTY_DECIMALS })
}

// مقدار پایه ← عدد به واحد داده‌شده
export function inUnit(base: number, unit: Unit) {
    return roundQty(base / unit.factor)
}

export function formatIn(base: number, unit: Unit) {
    return formatQty(inUnit(base, unit))
}

export interface BoxStats {
    // مقدار فعلی به واحد پایه
    amount: number
    // میانگین قیمت خرید هر واحد پایه به تومان؛ null اگر هیچ خریدی قیمت نداشت
    avgPrice: number | null
    // بهای خرید مقدار فعلی (amount × avgPrice)
    value: number | null
}

// مقدار و بهای صندوق از روی خرید و فروش‌ها، به روش میانگین قیمت: فروش، مقدار و بها را به یک نسبت کم می‌کند
export function boxStats(entries: BoxEntry[]): BoxStats {
    const sorted = [...entries].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    let amount = 0
    let pricedAmount = 0
    let cost = 0
    for (const e of sorted) {
        if (e.kind === "buy") {
            amount += e.amount
            if (e.price) {
                pricedAmount += e.amount
                cost += e.amount * e.price
            }
        } else if (amount > 0) {
            const ratio = Math.min(e.amount, amount) / amount
            pricedAmount -= pricedAmount * ratio
            cost -= cost * ratio
            amount -= Math.min(e.amount, amount)
        }
    }
    amount = Math.max(0, roundQty(amount))
    const avgPrice = pricedAmount > 1e-12 ? cost / pricedAmount : null
    return { amount, avgPrice, value: avgPrice === null ? null : Math.round(amount * avgPrice) }
}

export function allBoxStats(boxes: Box[], entries: BoxEntry[]) {
    const byBox = new Map<string, BoxEntry[]>(boxes.map((b) => [b.id, []]))
    for (const e of entries) byBox.get(e.box_id)?.push(e)
    return new Map([...byBox].map(([id, list]) => [id, boxStats(list)]))
}

// چه مقدار از هر صندوق در اهداف استفاده شده (بدون هدف exceptGoalId)
export function allocatedByBox(goals: Goal[], exceptGoalId?: string) {
    const used = new Map<string, number>()
    for (const goal of goals) {
        if (goal.id === exceptGoalId) continue
        for (const h of goal.holdings ?? []) used.set(h.box_id, roundQty((used.get(h.box_id) ?? 0) + h.amount))
    }
    return used
}

// مقدار آزاد صندوق (هنوز به هیچ هدفی نرفته)
export function freeAmount(boxId: string, amount: number, goals: Goal[], exceptGoalId?: string) {
    return Math.max(0, roundQty(amount - (allocatedByBox(goals, exceptGoalId).get(boxId) ?? 0)))
}

// ارزش سهم صندوق‌ها در یک هدف به تومان (به میانگین قیمت خرید)؛ صندوق‌های حذف‌شده یا بی‌قیمت حساب نمی‌شوند
export function holdingsValue(goal: Goal, stats: Map<string, BoxStats>) {
    let total = 0
    for (const h of goal.holdings ?? []) {
        const s = stats.get(h.box_id)
        if (s?.avgPrice) total += Math.round(Math.min(h.amount, s.amount) * s.avgPrice)
    }
    return total
}
