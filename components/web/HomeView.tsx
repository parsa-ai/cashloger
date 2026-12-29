"use client"

import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp } from "lucide-react"

import { Dialog, DialogBody, DialogContent, DialogNav } from "@/components/ui/dialog"
import { AnimatedNumber } from "@/components/web/AnimatedNumber"
import { AppLoading } from "@/components/web/AppLoading"
import { BudgetOverview } from "@/components/web/BudgetOverview"
import { buildChartItems, CategoryBreakdown, SpendingChart } from "@/components/web/Chart"
import { CategoryAvatar } from "@/components/web/Avatars"
import { Group } from "@/components/web/Group"
import { SegmentedControl } from "@/components/web/SegmentedControl"
import { cashBalanceAtMonth, summarizeCashFlow } from "@/lib/balance"
import { formatMoney } from "@/lib/money"
import { LogKind } from "@/lib/types"
import { cn, haptic, isSamePersianMonth } from "@/lib/utils"
import { useBoxByEntry, useCategoriesByUsage, useMonthEntries } from "@/store/selectors"
import { useLogStore } from "@/store/useChartStore"
import { useUiStore } from "@/store/useUiStore"
import useDateStore from "@/store/useYearStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"

function Stat({ label, value, kind }: { label: string; value: number; kind: LogKind }) {
    const openAdd = useUiStore((s) => s.openAdd)
    const Icon = kind === "income" ? ArrowDown : ArrowUp
    return (
        <button type="button" className="press-row flex min-w-0 items-center gap-2.5 px-4 py-2.5 text-start"
            aria-label={`ثبت ${label}`} onClick={() => {
                haptic()
                openAdd(kind)
            }}>
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-fill", kind === "income" && "bg-success/12 text-success")}>
                <Icon aria-hidden className="size-4" strokeWidth={2.4} />
            </span>
            <span className="min-w-0 space-y-0.5">
                <span className="block text-[12px] text-muted-foreground">{label}</span>
                <span className="block text-[15px] font-semibold wrap-break-word"><AnimatedNumber value={value} /></span>
            </span>
        </button>
    )
}


function SummaryCard({ income, costs, saved, net, balance, isCurrent }:
    ReturnType<typeof summarizeCashFlow> & { balance: number; isCurrent: boolean }) {
    const unit = useMoneyUnit()

    return (
        <section className="overflow-hidden rounded-xl bg-card">
            <div className="px-4 pt-4 pb-3">
                <h2 className="text-[14px] font-medium text-muted-foreground">
                    {isCurrent ? "موجودی نقدی ثبت‌شده" : "موجودی پایان ماه"}
                </h2>
                <p className={cn("mt-1 text-[34px] leading-tight font-bold", balance < 0 && "text-destructive")}>
                    <AnimatedNumber value={balance} />
                    <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{unit.label}</span>
                </p>
            </div>
            <div className="grid grid-cols-2 border-t border-separator [&>:first-child]:border-e [&>:first-child]:border-separator">
                <Stat label="درآمد ماه" value={income} kind="income" />
                <Stat label="هزینهٔ ماه" value={costs} kind="cost" />
            </div>
            <div className="space-y-1 border-t border-separator px-4 py-3 text-[14px]">
                {saved !== 0 && (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-muted-foreground">
                        <span>{saved > 0 ? "انتقال خالص به پس‌انداز" : "برداشت خالص از پس‌انداز"}</span>
                        <span className="num">{formatMoney(Math.abs(saved), unit)} {unit.label}</span>
                    </div>
                )}
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span>خالص ماه</span>
                    <span className="font-semibold text-foreground">
                        <AnimatedNumber value={net} /> {unit.label}
                    </span>
                </div>
            </div>
        </section>
    )
}

// ثبت سریع: لمس هر دسته شیت ثبت را با همان دسته باز می‌کند.
// همهٔ دسته‌ها بدون اسکرول دیده می‌شوند (پرکاربردترها اول)
function CategoryChips({ kind }: { kind: LogKind }) {
    const openAdd = useUiStore((s) => s.openAdd)
    const categories = useCategoriesByUsage(kind)
    if (categories.length === 0) return null

    const kindLabel = kind === "income" ? "درآمد" : "هزینه"

    return (
        <section>
            <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                    <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                            haptic()
                            openAdd(kind, c.id)
                        }}
                        aria-label={`ثبت ${kindLabel} در ${c.label}`}
                        className="press flex h-10 max-w-full items-center gap-2 rounded-full bg-card ps-1.5 pe-4 text-[14px] font-medium"
                    >
                        <CategoryAvatar label={c.label} color={c.color} size={28} />
                        <span className="max-w-32 truncate">{c.label}</span>
                    </button>
                ))}
            </div>
        </section>
    )
}

export function HomeView() {
    const kind = useUiStore((s) => s.addKind)
    const setKind = useUiStore((s) => s.setAddKind)

    const [breakdownOpen, setBreakdownOpen] = useState(false)

    const isLoading = useLogStore((s) => s.isLoading)
    const categories = useLogStore((s) => s.categories)
    const allEntries = useLogStore((s) => s.entries)
    const date = useDateStore((s) => s.date)
    const today = useDateStore((s) => s.today)
    const entries = useMonthEntries(date)
    const boxByEntry = useBoxByEntry()

    const cashFlow = useMemo(() => summarizeCashFlow(entries), [entries])
    const balance = useMemo(() => cashBalanceAtMonth(allEntries, date, today), [allEntries, date, today])

    const items = useMemo(
        () => buildChartItems(entries, categories.filter((c) => c.kind === kind), kind === "cost", boxByEntry),
        [entries, categories, kind, boxByEntry]
    )

    if (isLoading) return <AppLoading className="min-h-64" />

    return (
        <div className="space-y-6 pt-2">
            <SummaryCard {...cashFlow} balance={balance} isCurrent={isSamePersianMonth(date, today)} />
            <div className="space-y-3">
                <SegmentedControl
                    value={kind}
                    onChange={setKind}
                    options={[
                        { value: "cost", label: "هزینه‌ها" },
                        { value: "income", label: "درآمدها" },
                    ]}
                />
                <CategoryChips kind={kind} />
            </div>
            <div className="overflow-hidden">
                <SpendingChart
                    key={kind}
                    items={items}
                    isCosts={kind === "cost"}
                    onOpen={() => {
                        haptic()
                        setBreakdownOpen(true)
                    }}
                />
            </div>
            {kind === "cost" && <BudgetOverview categories={categories} entries={entries} date={date} />}

            <Dialog open={breakdownOpen && items.length > 0} onOpenChange={setBreakdownOpen}>
                <DialogContent>
                    <DialogNav title={kind === "cost" ? "هزینه‌ها" : "درآمدها"} />
                    <DialogBody>
                        <Group>
                            <CategoryBreakdown items={items} />
                        </Group>
                    </DialogBody>
                </DialogContent>
            </Dialog>
        </div>
    )
}
