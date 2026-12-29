"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogNav } from "@/components/ui/dialog"
import { AppLoading } from "@/components/web/AppLoading"
import { CategoryAvatar } from "@/components/web/Avatars"
import { BudgetCard, BudgetDetails } from "@/components/web/BudgetProgress"
import { EmptyState } from "@/components/web/EmptyState"
import { Group } from "@/components/web/Group"
import { MoneyInput } from "@/components/web/MoneyInput"
import { NavLink } from "@/components/web/NavLink"
import { averageCategorySpending, daysLeftInMonth, getCategoryBudgets, type ConfiguredBudget } from "@/lib/budgets"
import { formatMoney } from "@/lib/money"
import type { Category } from "@/lib/types"
import { cn, getPersianYearMonth, haptic, isSamePersianMonth, shiftPersianMonth } from "@/lib/utils"
import { getMonthEntries, useMonthEntries } from "@/store/selectors"
import { useLogStore } from "@/store/useChartStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"
import { toast } from "@/store/useToastStore"
import useDateStore from "@/store/useYearStore"

const EXIT_DURATION = 260
const LIMIT_FORM_ID = "spending-limit-form"

type Sheet =
    | { view: "add" }
    | { view: "detail"; budget: ConfiguredBudget; previous?: ConfiguredBudget }
    | { view: "edit" | "confirm"; budget: ConfiguredBudget }

function BudgetForm({ budget, choices, suggestions, onSave }: {
    budget?: ConfiguredBudget
    choices: Category[]
    suggestions: Map<string, number>
    onSave: (id: string, amount: number) => void
}) {
    const [categoryId, setCategoryId] = useState<string | null>(null)
    const [amount, setAmount] = useState(budget?.limit ?? null)
    const unit = useMoneyUnit()
    const category = budget?.category ?? choices.find((item) => item.id === categoryId)
    const suggestion = category && suggestions.get(category.id)
    const valid = amount === null || (Number.isSafeInteger(amount) && amount > 0)
    const canSave = category && amount !== null && valid && amount !== budget?.limit

    return (
        <>
            <DialogNav title={budget ? "ویرایش سقف مصرف" : "افزودن سقف جدید"} closeLabel="بستن" />
            <DialogBody>
                <form id={LIMIT_FORM_ID} className="space-y-4" onSubmit={(event) => {
                    event.preventDefault()
                    if (canSave) onSave(category.id, amount)
                }}>
                    <DialogDescription>سقف تعیین‌شده در ماه‌های بعد هم اعمال می‌شود.</DialogDescription>
                    {budget ? (
                        <div className="flex items-center gap-2.5 rounded-xl bg-card p-3">
                            <CategoryAvatar label={budget.category.label} color={budget.category.color} size={34} />
                            <span className="text-[15px] font-semibold">{budget.category.label}</span>
                        </div>
                    ) : (
                        <fieldset className="min-w-0">
                            <legend className="mb-2 px-1 text-[13px] text-muted-foreground">دسته‌بندی هزینه</legend>
                            <div className="grid grid-cols-2 gap-2">
                                {choices.map((item) => {
                                    const selected = item.id === categoryId
                                    return (
                                        <button key={item.id} type="button" aria-pressed={selected}
                                            onClick={() => {
                                                haptic()
                                                setCategoryId(item.id)
                                            }}
                                            className={cn("press flex min-h-11 min-w-0 items-center gap-2 rounded-xl border p-2 text-start text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-primary/70",
                                                selected ? "border-primary bg-tint text-primary" : "border-transparent bg-card")}>
                                            <CategoryAvatar label={item.label} color={item.color} size={28} />
                                            <span className="min-w-0 wrap-break-word">{item.label}</span>
                                        </button>
                                    )
                                })}
                            </div>
                            {choices.length === 0 && <p className="px-1 text-[13px] text-muted-foreground">همهٔ دسته‌های هزینه سقف دارند.</p>}
                        </fieldset>
                    )}
                    <Group title="مبلغ سقف ماهانه">
                        <MoneyInput value={amount} onChange={setAmount} placeholder="۰" label="مبلغ سقف ماهانه" maxDigits={16} />
                    </Group>
                    {!valid && <p role="alert" className="px-1 text-[13px] text-destructive">مبلغ کوچک‌تری وارد کن.</p>}
                    {suggestion !== undefined && (
                        <button type="button" onClick={() => setAmount(suggestion)}
                            className="press flex min-h-11 w-full flex-wrap items-center justify-between gap-1 rounded-xl bg-card px-3 py-2 text-start text-[13px] focus-visible:outline-2 focus-visible:outline-primary/70">
                            <span className="text-muted-foreground">میانگین خرج سه ماه گذشته</span>
                            <span className="num font-semibold text-primary">{formatMoney(suggestion, unit)} {unit.label}</span>
                        </button>
                    )}
                </form>
            </DialogBody>
            <div className="shrink-0 border-t border-separator px-4 pt-3 pb-2">
                <Button type="submit" form={LIMIT_FORM_ID} size="lg" className="w-full" disabled={!canSave}>
                    {budget ? "ذخیرهٔ تغییرات" : "ثبت سقف مصرف"}
                </Button>
            </div>
        </>
    )
}

export function BudgetsView() {
    const categories = useLogStore((s) => s.categories)
    const isLoading = useLogStore((s) => s.isLoading)
    const logs = useLogStore((s) => s.logs)
    const updateCategory = useLogStore((s) => s.updateCategory)
    const date = useDateStore((s) => s.date)
    const today = useDateStore((s) => s.today)
    const entries = useMonthEntries(date)
    const daysLeft = isSamePersianMonth(date, today) ? daysLeftInMonth(today) : null
    const [sheet, setSheet] = useState<Sheet>({ view: "add" })
    const [open, setOpen] = useState(false)
    const [exiting, setExiting] = useState<ConfiguredBudget | null>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const addRef = useRef<HTMLButtonElement>(null)
    const contentRef = useRef<HTMLDivElement>(null)
    const pageRef = useRef<HTMLDivElement>(null)

    const budgets = useMemo(() => getCategoryBudgets(categories, entries), [categories, entries])
    const choices = budgets.filter((budget) => budget.limit === null).map((budget) => budget.category)
    const cards = budgets.flatMap((budget) => {
        if (budget.limit !== null) return [budget]
        return exiting?.category.id === budget.category.id ? [exiting] : []
    })
    const selected = sheet.view === "add" ? undefined : sheet.budget
    const current = selected && budgets.find((budget) => budget.category.id === selected.category.id)
    const visible = current && current.limit !== null ? current : selected

    const suggestions = useMemo(() => {
        const months = [1, 2, 3].map((offset) => getMonthEntries(logs, getPersianYearMonth(shiftPersianMonth(today, -offset))))
        return averageCategorySpending(months)
    }, [logs, today])

    useEffect(() => {
        if (!exiting) return
        const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : EXIT_DURATION
        const timer = setTimeout(() => setExiting(null), duration)
        return () => clearTimeout(timer)
    }, [exiting])

    useEffect(() => {
        if (open) contentRef.current?.focus({ preventScroll: true })
    }, [open, sheet.view])

    const show = (next: Sheet, trigger: HTMLButtonElement) => {
        haptic()
        triggerRef.current = trigger
        setSheet(next)
        setOpen(true)
    }

    const changeLimit = (id: string, amount: number | null) => {
        const currentCategory = useLogStore.getState().categories.find((category) => category.id === id && category.kind === "cost")
        if (!currentCategory || ((currentCategory.budget ?? 0) <= 0) !== (sheet.view === "add")) {
            toast("سقف این دسته تغییر کرده. دوباره دسته را انتخاب کن.", "error")
            setOpen(false)
            return false
        }
        try {
            updateCategory(id, { budget: amount })
            haptic()
            if (amount === null) toast("سقف مصرف حذف شد", "success")
            else if (sheet.view === "add") toast("سقف مصرف ثبت شد", "success")
            return true
        } catch (error) {
            toast(error instanceof Error ? error.message : "ذخیرهٔ سقف مصرف ممکن نشد.", "error")
            return false
        }
    }

    const save = (id: string, amount: number) => {
        if (!changeLimit(id, amount)) return
        if (sheet.view === "edit" && visible) setSheet({ view: "detail", budget: visible, previous: visible })
        else setOpen(false)
    }

    const remove = (budget: ConfiguredBudget) => {
        if (!changeLimit(budget.category.id, null)) return
        setExiting(budget)
        setOpen(false)
    }

    if (isLoading) return <AppLoading className="min-h-64" />

    return (
        <div ref={pageRef} tabIndex={-1} className="space-y-4 pt-2 outline-none">
            {budgets.length === 0 && (
                <EmptyState title="هنوز دستهٔ هزینه‌ای نداری" description="برای تعیین سقف، اول یک دستهٔ هزینه بساز.">
                    <Button asChild variant="tinted"><NavLink href="/categories">دسته‌بندی‌ها</NavLink></Button>
                </EmptyState>
            )}
            {budgets.length > 0 && cards.length === 0 && (
                <EmptyState title="هنوز بودجه‌ای تعیین نکردی" description="برای یک دستهٔ هزینه سقف ماهانه بگذار تا ببینی چقدر از آن را خرج کرده‌ای." />
            )}
            {budgets.length > 0 && (
                <Group>
                    {cards.map((budget) => {
                        const leaving = budget === exiting
                        return (
                            <div key={budget.category.id} className="budget-card-slot" data-exiting={leaving || undefined} inert={leaving}>
                                <div className="min-h-0 overflow-hidden">
                                    <BudgetCard budget={budget} onClick={(event) => show({ view: "detail", budget }, event.currentTarget)} />
                                </div>
                            </div>
                        )
                    })}
                    <button type="button" ref={addRef} disabled={choices.length === 0} aria-haspopup="dialog"
                        onClick={(event) => show({ view: "add" }, event.currentTarget)}
                        className="press-row flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary/70">
                        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-primary">
                            <Plus className="size-5" />
                        </span>
                        <span className="min-w-0">
                            <span className="block text-[15px] text-primary">افزودن سقف جدید</span>
                            {choices.length === 0 && <span className="block text-[12px] text-muted-foreground">همهٔ دسته‌های هزینه سقف دارند.</span>}
                        </span>
                    </button>
                </Group>
            )}

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent bottomSheet hasDescription ref={contentRef}
                    onOpenAutoFocus={(event) => {
                        event.preventDefault()
                        contentRef.current?.focus({ preventScroll: true })
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault()
                        const trigger = triggerRef.current
                        const target = trigger?.isConnected && !trigger.closest("[inert]") ? trigger : addRef.current
                        if (target && !target.disabled) target.focus({ preventScroll: true })
                        else pageRef.current?.focus({ preventScroll: true })
                    }}>
                    {sheet.view === "add" && (
                        <BudgetForm key="add" choices={choices} suggestions={suggestions} onSave={save} />
                    )}
                    {sheet.view === "edit" && visible && (
                        <BudgetForm key="edit" budget={visible} choices={choices} suggestions={suggestions} onSave={save} />
                    )}
                    {sheet.view === "detail" && visible && (
                        <BudgetDetails budget={visible} previous={sheet.previous} daysLeft={daysLeft}
                            onEdit={() => setSheet({ view: "edit", budget: visible })}
                            onRemove={() => setSheet({ view: "confirm", budget: visible })} />
                    )}
                    {sheet.view === "confirm" && visible && (
                        <>
                            <DialogNav title="حذف سقف مصرف" closeLabel="بستن" />
                            <DialogBody className="space-y-4">
                                <DialogDescription className="text-[15px] leading-6">
                                    سقف مصرف «{visible.category.label}» حذف شود؟ هزینه‌های ثبت‌شدهٔ این دسته حفظ می‌شوند.
                                </DialogDescription>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button type="button" variant="secondary" onClick={() => setSheet({ view: "detail", budget: visible, previous: visible })}>
                                        انصراف
                                    </Button>
                                    <Button type="button" variant="destructive" onClick={() => remove(visible)}>حذف سقف مصرف</Button>
                                </div>
                            </DialogBody>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}
