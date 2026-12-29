"use client"

import { CategoryAvatar } from "@/components/web/Avatars"
import { Row } from "@/components/web/Group"
import { SafeDial } from "@/components/web/Safe"
import { formatMoney } from "@/lib/money"
import { Box, Category, Goal, LogEntry } from "@/lib/types"
import { navigate } from "@/lib/nav"
import { cn, haptic, UNCATEGORIZED_LABEL } from "@/lib/utils"
import { useUiStore } from "@/store/useUiStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"

// تراکنش هدف پس‌انداز یا خرید/فروش صندوق با لمس، همان هدف یا صندوق را باز می‌کند (ویرایشش از همان‌جاست)
export function TransactionRow({
    entry,
    category,
    goal,
    box,
    showDate,
    readOnly = false,
}: {
    entry: LogEntry
    category?: Category
    goal?: Goal
    box?: Box
    showDate?: boolean
    readOnly?: boolean
}) {
    const unit = useMoneyUnit()
    const openEdit = useUiStore((s) => s.openEdit)
    const openGoal = useUiStore((s) => s.openGoal)
    const openBox = useUiStore((s) => s.openBox)
    const isIncome = entry.mode === "increase"
    const label = entry.goal
        ? `${isIncome ? "برداشت از" : "پس‌انداز برای"} ${goal?.label ?? "هدف"}`
        : entry.boxEntry
          ? `${isIncome ? "فروش" : "خرید"} ${box?.label ?? "صندوق"}`
          : category?.label ?? UNCATEGORIZED_LABEL
    const color = entry.goal ? goal?.color : entry.boxEntry ? box?.color : category?.color
    const when = showDate
        ? entry.date.toLocaleDateString("fa-IR", { day: "numeric", month: "long" })
        : entry.date.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
    const subtitle = entry.description ? `${entry.description} · ${when}` : when

    return (
        <Row
            onClick={readOnly ? undefined : () => {
                haptic()
                if (entry.goal) {
                    navigate("/goals")
                    openGoal(entry.goal)
                } else if (entry.boxEntry) {
                    if (!box) return
                    navigate("/boxes")
                    openBox(box.id)
                } else openEdit(entry)
            }}
            leading={
                entry.boxEntry ? (
                    <SafeDial color={color ?? "var(--muted-foreground)"} size={40} />
                ) : (
                    <CategoryAvatar label={goal?.label ?? label} color={color} size={40} />
                )
            }
            title={label}
            subtitle={readOnly ? <span className="block whitespace-normal wrap-break-word">{subtitle}</span> : subtitle}
            trailing={
                <span className={cn("num text-[15px] font-semibold", isIncome && "text-success")}>
                    {isIncome ? "+" : "−"}
                    {formatMoney(entry.visitors, unit)}
                </span>
            }
        />
    )
}
