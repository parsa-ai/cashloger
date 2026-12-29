"use client"

import { useId, useMemo, useRef } from "react"
import { ChevronLeft, Wallet } from "lucide-react"

import { Dialog, DialogBody, DialogContent, DialogDescription, DialogNav, DialogTrigger } from "@/components/ui/dialog"
import { CategoryAvatar } from "@/components/web/Avatars"
import { BudgetBar, useBudgetProgress } from "@/components/web/BudgetProgress"
import { Group, IconTile, Row } from "@/components/web/Group"
import { TransactionRow } from "@/components/web/TransactionRow"
import { useViewActive } from "@/components/web/ViewActive"
import { formatBudgetPercent, getBudgetStatus, getBudgetTransactions, getCategoryBudgets, type ConfiguredBudget } from "@/lib/budgets"
import { formatMoney } from "@/lib/money"
import { BUDGETS_PATH } from "@/lib/nav"
import type { Category, LogEntry } from "@/lib/types"
import { formatMonthTitle, haptic } from "@/lib/utils"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"

function BudgetOverviewRow({ budget, entries, date }: { budget: ConfiguredBudget; entries: LogEntry[]; date: Date }) {
    const { category, limit, spent, usedRatio } = budget
    const unit = useMoneyUnit()
    const { ratio, fill } = useBudgetProgress(usedRatio)
    const summaryId = useId()
    const dialogRef = useRef<HTMLDivElement>(null)
    const remaining = limit - spent
    const transactions = useMemo(() => getBudgetTransactions(entries, category.id), [entries, category.id])

    return (
        <Dialog>
            <DialogTrigger asChild>
                <button type="button" aria-label={`تراکنش‌های ${category.label}`} aria-describedby={summaryId} onClick={() => haptic()}
                    className="press-row block w-full space-y-2 border-t border-separator px-4 py-3 text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary/70">
                    <span className="flex min-w-0 items-center gap-2.5">
                        <CategoryAvatar label={category.label} color={category.color} size={32} />
                        <span className="min-w-0 flex-1">
                            <span className="block wrap-break-word text-[15px]">{category.label}</span>
                            <span id={summaryId} className="block text-[12px] text-muted-foreground">
                                {getBudgetStatus(usedRatio).text} · <span className="num">{formatBudgetPercent(ratio)}</span>
                            </span>
                        </span>
                        <span className="min-w-0 text-left leading-tight">
                            <span className="num block wrap-break-word text-[14px] font-medium">
                                {formatMoney(Math.abs(remaining), unit)} {unit.label}
                            </span>
                            <span className="block text-[12px] text-muted-foreground">{remaining < 0 ? "مازاد مصرف" : "باقی‌مانده"}</span>
                        </span>
                        <ChevronLeft aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
                    </span>
                    <BudgetBar usedRatio={usedRatio} fill={fill} />
                </button>
            </DialogTrigger>
            <DialogContent bottomSheet hasDescription ref={dialogRef} onOpenAutoFocus={(event) => {
                event.preventDefault()
                dialogRef.current?.focus({ preventScroll: true })
            }}>
                <DialogNav title={`تراکنش‌های ${category.label}`} closeLabel="بستن" />
                <DialogBody className="space-y-3">
                    <DialogDescription className="flex flex-wrap justify-between gap-2 px-1">
                        <span>{formatMonthTitle(date)}</span>
                        <span>مبالغ به {unit.label}</span>
                    </DialogDescription>
                    {transactions.length > 0 ? (
                        <Group>
                            {transactions.map((entry) => (
                                <TransactionRow key={entry.id} entry={entry} category={category} showDate readOnly />
                            ))}
                        </Group>
                    ) : (
                        <p className="px-1 py-3 text-[14px] text-muted-foreground">این دسته در این ماه هزینه‌ای ندارد.</p>
                    )}
                </DialogBody>
            </DialogContent>
        </Dialog>
    )
}

export function BudgetOverview({ categories, entries, date }: { categories: Category[]; entries: LogEntry[]; date: Date }) {
    const active = useViewActive()
    const priority = useMemo(() => getCategoryBudgets(categories, entries)
        .filter((budget) => budget.limit !== null)
        .filter((budget) => getBudgetStatus(budget.usedRatio).atRisk)
        .sort((a, b) => b.usedRatio - a.usedRatio)
        .slice(0, 3), [categories, entries])

    if (!active) return null

    return (
        <Group>
            <Row href={BUDGETS_PATH} title="بودجه ماهیانه"
                leading={<IconTile color="var(--primary)"><Wallet aria-hidden /></IconTile>} />
            {priority.map((budget) => (
                <BudgetOverviewRow key={budget.category.id} budget={budget} entries={entries} date={date} />
            ))}
        </Group>
    )
}
