"use client"

import { useMemo, useState } from "react"
import { CalendarDays, Search, Tags, X } from "lucide-react"
import { sad, surprised } from "blobatar/expression"

import { ExportButton } from "@/components/web/ExportSheet"
import { Button } from "@/components/ui/button"
import { AppLoading } from "@/components/web/AppLoading"
import { EmptyState } from "@/components/web/EmptyState"
import { Group } from "@/components/web/Group"
import { SegmentedControl } from "@/components/web/SegmentedControl"
import { TransactionRow } from "@/components/web/TransactionRow"
import { formatMoney } from "@/lib/money"
import { LogEntry } from "@/lib/types"
import { formatDayTitle, haptic, UNCATEGORIZED_LABEL } from "@/lib/utils"
import { UNCATEGORIZED_COLOR } from "@/lib/palette"
import { useBoxByEntry, useMonthEntries } from "@/store/selectors"
import { useLogStore } from "@/store/useChartStore"
import { useUiStore } from "@/store/useUiStore"
import useDateStore from "@/store/useYearStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"

type Filter = "all" | "cost" | "income"
type GroupBy = "day" | "category"

interface EntryGroup {
    key: string
    title: React.ReactNode
    entries: LogEntry[]
    total: number
}

const signed = (e: LogEntry) => (e.mode === "increase" ? e.visitors : -e.visitors)

export function TransactionList() {
    const unit = useMoneyUnit()
    const [filter, setFilter] = useState<Filter>("all")
    const [query, setQuery] = useState("")
    const [groupBy, setGroupBy] = useState<GroupBy>("day")
    const setAddKind = useUiStore((s) => s.setAddKind)

    const isLoading = useLogStore((s) => s.isLoading)
    const categories = useLogStore((s) => s.categories)
    const goals = useLogStore((s) => s.goals)
    const date = useDateStore((s) => s.date) || new Date()
    const entries = useMonthEntries(date)
    const boxByEntry = useBoxByEntry()

    // گروه‌بندی بر اساس روز، جدیدترین اول
    const days = useMemo(() => {
        // جستجو در اسم دسته، توضیح و مبلغ (ارقام فارسی هم)
        const q = query.trim().replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[,٬]/g, "")
        const labels = new Map([...categories, ...goals].map((c) => [c.id, c.label]))
        const filtered = entries.filter((e) => {
            if (filter !== "all" && (filter === "cost" ? e.mode !== "decrease" : e.mode !== "increase")) return false
            if (!q) return true
            return (
                (labels.get(e.goal ?? e.key ?? "") ?? (e.boxEntry && boxByEntry.get(e.boxEntry)?.label) ?? "").includes(q) ||
                (e.description ?? "").includes(q) ||
                String(e.visitors).includes(q)
            )
        })
        const sorted = [...filtered].sort((a, b) => b.date.getTime() - a.date.getTime())
        const groups = new Map<string, EntryGroup>()
        for (const entry of sorted) {
            let key: string
            let title: () => React.ReactNode
            if (groupBy === "day") {
                key = entry.date.toDateString()
                title = () => formatDayTitle(entry.date)
            } else {
                // هدف‌ها و صندوق‌ها هم هر کدام یک گروه‌اند؛ تراکنش‌های بی‌دسته با هم
                const goal = entry.goal ? goals.find((g) => g.id === entry.goal) : undefined
                const box = entry.boxEntry ? boxByEntry.get(entry.boxEntry) : undefined
                const category = categories.find((c) => c.id === entry.key)
                key = entry.goal ? `goal:${entry.goal}` : entry.boxEntry ? `box:${box?.id}` : `cat:${entry.key}`
                const label = goal?.label ?? box?.label ?? (entry.goal ? "هدف" : entry.boxEntry ? "صندوق" : category?.label ?? UNCATEGORIZED_LABEL)
                const color = goal?.color ?? box?.color ?? category?.color ?? UNCATEGORIZED_COLOR
                title = () => (
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
                        {label}
                    </span>
                )
            }
            const group = groups.get(key) ?? { key, title: title(), entries: [], total: 0 }
            group.entries.push(entry)
            group.total += signed(entry)
            groups.set(key, group)
        }
        const list = [...groups.values()]
        // در حالت دسته، پرگردش‌ترین دسته‌ها اول
        if (groupBy === "category") list.sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
        return list
    }, [entries, filter, query, categories, goals, boxByEntry, groupBy])

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-card px-3.5">
                    <Search className="size-4 shrink-0 text-muted-foreground" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="جستجو در دسته، توضیح یا مبلغ"
                        enterKeyHint="search"
                        className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:hidden"
                    />
                    {query && (
                        <button type="button" onClick={() => setQuery("")} aria-label="پاک کردن جستجو" className="press grid size-6 place-items-center rounded-full bg-fill-strong">
                            <X className="size-3.5" />
                        </button>
                    )}
                </label>
                <Button
                    variant="tinted"
                    size="icon"
                    aria-label={groupBy === "day" ? "گروه‌بندی بر اساس دسته" : "گروه‌بندی بر اساس روز"}
                    aria-pressed={groupBy === "category"}
                    onClick={() => {
                        haptic()
                        setGroupBy(groupBy === "day" ? "category" : "day")
                    }}
                >
                    {groupBy === "day" ? <Tags /> : <CalendarDays />}
                </Button>
                <ExportButton />
            </div>
            <div>
                <SegmentedControl
                    value={filter}
                    onChange={(value) => {
                        setFilter(value)
                        if (value !== "all") setAddKind(value)
                    }}
                    options={[
                        { value: "all", label: "همه" },
                        { value: "cost", label: "هزینه" },
                        { value: "income", label: "درآمد" },
                    ]}
                />
            </div>

            {isLoading && <AppLoading className="min-h-64" />}

            {!isLoading && days.length === 0 && (
                query.trim() ? (
                    <EmptyState expression={surprised} title="چیزی پیدا نشد" description="یه کلمهٔ دیگه امتحان کن." />
                ) : (
                    <EmptyState expression={sad} title="تراکنشی برای این ماه نیست" description="با دکمهٔ + یکی ثبت کن." />
                )
            )}

            <div className="space-y-6 pt-2">
                {days.map((group) => (
                    <Group
                        key={group.key}
                        title={group.title}
                        action={
                            <span className="num text-[13px] text-muted-foreground">
                                {group.total > 0 ? "+" : group.total < 0 ? "−" : ""}
                                {formatMoney(Math.abs(group.total), unit)}
                            </span>
                        }
                    >
                        {group.entries.map((entry) => (
                            <TransactionRow
                                key={entry.id}
                                entry={entry}
                                category={categories.find((c) => c.id === entry.key)}
                                goal={entry.goal ? goals.find((g) => g.id === entry.goal) : undefined}
                                box={entry.boxEntry ? boxByEntry.get(entry.boxEntry) : undefined}
                                showDate={groupBy === "category"}
                            />
                        ))}
                    </Group>
                ))}
            </div>
        </div>
    )
}
