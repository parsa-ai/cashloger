import { Box, Goal } from "@/lib/types"

// صندوق‌های آماده؛ بقیه (پوند، بیت‌کوین، تتر، سکه، …) را کاربر خودش می‌سازد
export const BOX_PRESETS = [
    { id: "gold", label: "طلا", unit: "گرم" },
    { id: "dollar", label: "دلار", unit: "دلار" },
] as const

// حداکثر رقم اعشار مقدار صندوق (برای بیت‌کوین و مانند آن)
export const QTY_DECIMALS = 8

// جلوگیری از خطای ممیز شناور در جمع و تفریق مقدارها (۰٫۱ + ۰٫۲)
export function roundQty(value: number) {
    return Math.round(value * 1e8) / 1e8
}

export function formatQty(value: number) {
    return value.toLocaleString("fa-IR", { maximumFractionDigits: QTY_DECIMALS })
}

// ارزش مقداری از صندوق به تومان؛ null اگر صندوق قیمت ندارد
export function boxValue(box: Box, amount = box.amount) {
    return box.price ? Math.round(amount * box.price) : null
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
export function freeAmount(box: Box, goals: Goal[], exceptGoalId?: string) {
    return Math.max(0, roundQty(box.amount - (allocatedByBox(goals, exceptGoalId).get(box.id) ?? 0)))
}

// ارزش سهم صندوق‌ها در یک هدف به تومان؛ صندوق‌های حذف‌شده یا بی‌قیمت حساب نمی‌شوند
export function holdingsValue(goal: Goal, boxes: Box[]) {
    let total = 0
    for (const h of goal.holdings ?? []) {
        const box = boxes.find((b) => b.id === h.box_id)
        if (box) total += boxValue(box, h.amount) ?? 0
    }
    return total
}
