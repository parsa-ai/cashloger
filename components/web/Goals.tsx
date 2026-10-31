"use client"

import { SubmitEvent, useEffect, useMemo, useState } from "react"
import { Banknote, Check, Minus, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react"
import { happy } from "blobatar/expression"

import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogNav } from "@/components/ui/dialog"
import { CategoryAvatar } from "@/components/web/Avatars"
import { Chips } from "@/components/web/Chips"
import { ColorPicker } from "@/components/web/ColorPicker"
import { EmptyState } from "@/components/web/EmptyState"
import { Group, IconTile, Row } from "@/components/web/Group"
import { MoneyInput } from "@/components/web/MoneyInput"
import { NavLink } from "@/components/web/NavLink"
import { PersianCalendar } from "@/components/web/PersianCalendar"
import { QuantityInput } from "@/components/web/QuantityInput"
import { SafeDial } from "@/components/web/Safe"
import { SegmentedControl } from "@/components/web/SegmentedControl"
import { familyUnits, formatIn, freeAmount, getUnit, roundQty } from "@/lib/boxes"
import { formatDeadline, fromDateKey, goalProgress, toDateKey } from "@/lib/goals"
import { formatAmountWords, formatMoney } from "@/lib/money"
import { suggestColor } from "@/lib/palette"
import { Goal } from "@/lib/types"
import { cn, haptic } from "@/lib/utils"
import { useBoxStats, useGoalTotals } from "@/store/selectors"
import { useLogStore } from "@/store/useChartStore"
import { toast } from "@/store/useToastStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"
import { useUiStore } from "@/store/useUiStore"

const FORM_ID = "goal-form"
const CASH = "cash"

function ProgressBar({ ratio, color, className }: { ratio: number; color: string; className?: string }) {
    return (
        <span className={cn("block h-1 overflow-hidden rounded-full bg-fill", className)}>
            <span
                className="block h-full origin-right rounded-full"
                style={{ transform: `scaleX(${ratio})`, backgroundColor: color }}
            />
        </span>
    )
}

// واریز و برداشت‌های نقدی یک هدف، جدیدترین اول؛ حذف هر کدام با «برگرداندن»
function GoalHistory({ goalId }: { goalId: string }) {
    const unit = useMoneyUnit()
    const entries = useLogStore((s) => s.entries)
    const removeLog = useLogStore((s) => s.removeLog)
    const updateLog = useLogStore((s) => s.updateLog)

    const history = useMemo(
        () => entries.filter((e) => e.goal === goalId).sort((a, b) => b.date.getTime() - a.date.getTime()),
        [entries, goalId]
    )
    if (history.length === 0) return null

    return (
        <Group title="واریز و برداشت‌های نقدی">
            {history.map((entry) => {
                const deposit = entry.mode === "decrease"
                const Icon = deposit ? Plus : Minus
                return (
                    <Row
                        key={entry.id}
                        leading={
                            <span
                                className={cn(
                                    "grid size-8 shrink-0 place-items-center rounded-full",
                                    deposit ? "bg-success/12 text-success" : "bg-fill text-foreground"
                                )}
                            >
                                <Icon className="size-4" strokeWidth={2.4} />
                            </span>
                        }
                        title={deposit ? "واریز" : "برداشت"}
                        subtitle={entry.date.toLocaleDateString("fa-IR", { day: "numeric", month: "long", year: "numeric" })}
                        trailing={
                            <span className="flex items-center gap-1">
                                <span className={cn("num text-[15px] font-semibold", deposit && "text-success")}>
                                    {deposit ? "+" : "−"}
                                    {formatMoney(entry.visitors, unit)}
                                </span>
                                <button
                                    type="button"
                                    aria-label="حذف"
                                    onClick={() => {
                                        haptic()
                                        removeLog(entry.id)
                                        toast("حذف شد", "default", { label: "برگرداندن", onClick: () => updateLog(entry) })
                                    }}
                                    className="press -me-2 grid size-9 place-items-center text-muted-foreground"
                                >
                                    <Trash2 className="size-4" />
                                </button>
                            </span>
                        }
                    />
                )
            })}
        </Group>
    )
}

// ترکیب پس‌انداز هدف: نقد و سهم هر صندوق (فقط وقتی هدف از صندوقی سهم دارد)
function GoalBreakdown({ goal, cash }: { goal: Goal; cash: number }) {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const stats = useBoxStats()

    const rows = goal.holdings.flatMap((h) => {
        const box = boxes.find((b) => b.id === h.box_id)
        return box ? [{ box, amount: h.amount }] : []
    })
    if (rows.length === 0) return null

    return (
        <Group title="ترکیب پس‌انداز" footer="صندوق‌ها به میانگین قیمت خریدشان حساب می‌شوند.">
            <Row
                leading={
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-fill text-foreground">
                        <Banknote className="size-4" />
                    </span>
                }
                title="نقد"
                trailing={<span className="num text-[15px] font-semibold">{formatMoney(cash, unit)}</span>}
            />
            {rows.map(({ box, amount }) => {
                const s = stats.get(box.id)
                const value = s?.avgPrice ? Math.round(Math.min(amount, s.amount) * s.avgPrice) : null
                const display = getUnit(box.unit)
                return (
                    <Row
                        key={box.id}
                        leading={<SafeDial color={box.color} size={32} />}
                        title={box.label}
                        subtitle={
                            <>
                                <span className="num">{formatIn(amount, display)}</span> {display.label}
                            </>
                        }
                        trailing={
                            value === null ? (
                                <span className="text-[13px] text-muted-foreground">بدون قیمت</span>
                            ) : (
                                <span className="num text-[15px] font-semibold">{formatMoney(value, unit)}</span>
                            )
                        }
                    />
                )
            })}
        </Group>
    )
}

// واریز و برداشت هدف از یک جا: منبع نقد (از موجودی ماه) یا یکی از صندوق‌ها (کنار گذاشتن بخشی از آن)
function GoalMoney({ goal, cash, saved }: { goal: Goal; cash: number; saved: number }) {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const goals = useLogStore((s) => s.goals)
    const stats = useBoxStats()
    const addLog = useLogStore((s) => s.addLog)
    const removeLog = useLogStore((s) => s.removeLog)
    const setGoalHolding = useLogStore((s) => s.setGoalHolding)

    const [kind, setKind] = useState<"in" | "out">("in")
    const [source, setSource] = useState(CASH)
    const [amount, setAmount] = useState<number | null>(null)
    const [unitId, setUnitId] = useState<string | null>(null)

    const box = boxes.find((b) => b.id === source)
    const boxUnit = box ? getUnit(box.unit) : null
    const qtyUnits = boxUnit ? familyUnits(boxUnit) : []
    const qtyUnit = qtyUnits.find((u) => u.id === unitId) ?? boxUnit
    const boxStats = box ? stats.get(box.id) : undefined
    const held = box ? (goal.holdings.find((h) => h.box_id === box.id)?.amount ?? 0) : 0
    // آنچه از صندوق هنوز به هیچ هدفی نرفته
    const free = box ? freeAmount(box.id, boxStats?.amount ?? 0, goals) : 0

    const base = !amount ? 0 : qtyUnit ? roundQty(amount * qtyUnit.factor) : amount
    const limit = kind === "in" ? (box ? free : Infinity) : box ? held : cash
    const canSubmit = base > 0 && base <= limit

    const chooseSource = (id: string) => {
        setSource(id)
        setAmount(null)
        setUnitId(null)
    }

    const submit = () => {
        if (!canSubmit) return
        let undo: () => void
        let added = 0
        let message: string
        if (box && qtyUnit) {
            setGoalHolding(goal.id, box.id, roundQty(kind === "in" ? held + base : held - base))
            undo = () => setGoalHolding(goal.id, box.id, held)
            if (kind === "in" && boxStats?.avgPrice) added = Math.round(base * boxStats.avgPrice)
            const what = `${formatIn(base, qtyUnit)} ${qtyUnit.label} ${box.label}`
            message = kind === "in" ? `${what} برای این هدف کنار رفت` : `${what} به صندوق برگشت`
        } else {
            const id = addLog({
                key: null,
                goal: goal.id,
                visitors: base,
                date: new Date(),
                mode: kind === "in" ? "decrease" : "increase",
            })
            undo = () => removeLog(id)
            if (kind === "in") added = base
            message = kind === "in" ? "از موجودی به پس‌انداز رفت" : "به موجودی برگشت"
        }
        setAmount(null)

        const action = { label: "برگرداندن", onClick: undo }
        if (saved < goal.target && saved + added >= goal.target) {
            haptic([10, 40, 10, 40, 10])
            toast(`به هدف «${goal.label}» رسیدی`, "success", action)
        } else {
            haptic([10, 40, 10])
            toast(message, "success", action)
        }
    }

    const qty = (v: number) => (qtyUnit ? `${formatIn(v, qtyUnit)} ${qtyUnit.label}` : "")
    let footer: string
    if (!box) {
        footer =
            kind === "in"
                ? "از موجودی ماه کم می‌شود و در تراکنش‌ها دیده می‌شود."
                : base > cash
                  ? `نقد این هدف ${formatMoney(cash, unit)} ${unit.label} است.`
                  : "به موجودی ماه برمی‌گردد."
    } else if (kind === "in") {
        footer =
            free === 0
                ? `${box.label} آزادی در صندوق نمانده؛ اول از صفحهٔ صندوق‌ها بخر.`
                : `آزاد در صندوق ${qty(free)}. از صندوق کم نمی‌شود، فقط برای این هدف کنار گذاشته می‌شود.` +
                  (boxStats?.avgPrice ? "" : " این صندوق قیمت خرید ندارد و در پیشرفت حساب نمی‌شود.")
    } else {
        footer = held === 0 ? `از ${box.label} چیزی در این هدف نیست.` : `در این هدف ${qty(held)}؛ به صندوق آزاد برمی‌گردد.`
    }

    return (
        <div className="space-y-3">
            <SegmentedControl
                value={kind}
                onChange={setKind}
                options={[
                    { value: "in", label: "واریز" },
                    { value: "out", label: "برداشت" },
                ]}
            />
            <Group footer={footer}>
                {boxes.length > 0 && (
                    <Chips
                        value={source}
                        onChange={chooseSource}
                        options={[{ value: CASH, label: "نقد" }, ...boxes.map((b) => ({ value: b.id, label: b.label }))]}
                        className="border-b border-separator"
                    />
                )}
                {box && qtyUnit ? (
                    <QuantityInput
                        key={box.id}
                        value={amount}
                        onChange={setAmount}
                        unit={qtyUnit.label}
                        units={qtyUnits}
                        onUnitChange={setUnitId}
                        placeholder="مقدار"
                        label={`مقدار ${box.label}`}
                    />
                ) : (
                    <MoneyInput key={CASH} value={amount} onChange={setAmount} placeholder="مبلغ" label="مبلغ" />
                )}
            </Group>
            <Button type="button" className="w-full" disabled={!canSubmit} onClick={submit}>
                {kind === "in" ? <Plus /> : <Minus />}
                {kind === "in" ? "واریز به هدف" : "برداشت از هدف"}
            </Button>
            {boxes.length === 0 && (
                <p className="px-4 text-[13px] leading-5 text-muted-foreground">
                    طلا یا دلار داری؟{" "}
                    <NavLink href="/boxes" className="text-primary">
                        صندوقش را بساز
                    </NavLink>{" "}
                    تا اینجا هم حساب شود.
                </p>
            )}
        </div>
    )
}

function GoalDetail({
    goal,
    cash,
    saved,
    onEdit,
}: {
    goal: Goal
    // پس‌انداز نقدی (واریزها)؛ saved = نقد + ارزش سهم صندوق‌ها
    cash: number
    saved: number
    onEdit: () => void
}) {
    const unit = useMoneyUnit()
    const { remaining, ratio, done, perMonth, overdue } = goalProgress(goal, saved)

    return (
        <>
            <DialogNav
                title={goal.label}
                action={
                    <Button type="button" variant="secondary" size="icon" aria-label="ویرایش هدف" onClick={onEdit}>
                        <Pencil className="size-4" />
                    </Button>
                }
            />
            <DialogBody>
                <section className="rounded-xl bg-card p-4">
                    <div className="flex items-center gap-3">
                        <CategoryAvatar label={goal.label} color={goal.color} size={44} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[28px] leading-tight font-bold">
                                <span className="num">{formatMoney(saved, unit)}</span>
                                <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{unit.label}</span>
                            </p>
                            <p className="text-[13px] text-muted-foreground">
                                از <span className="num">{formatMoney(goal.target, unit)}</span>
                            </p>
                        </div>
                        <span className={cn("num text-[15px] font-semibold", done && "text-success")}>
                            {Math.floor(ratio * 100).toLocaleString("fa-IR")}٪
                        </span>
                    </div>
                    <ProgressBar ratio={ratio} color={done ? "var(--success)" : goal.color} className="mt-4 h-1.5" />
                    <p className="mt-3 text-[13px] text-muted-foreground">
                        {done ? (
                            <span className="text-success">به هدف رسیدی</span>
                        ) : (
                            <>
                                <span className="num">{formatMoney(remaining, unit)}</span> {unit.label} مانده
                                {perMonth !== null && (
                                    <>
                                        {" · "}ماهی <span className="num">{formatMoney(perMonth, unit)}</span> تا{" "}
                                        {formatDeadline(goal.deadline!)}
                                    </>
                                )}
                                {overdue && " · موعدش گذشته"}
                            </>
                        )}
                    </p>
                </section>

                <GoalMoney goal={goal} cash={cash} saved={saved} />

                <GoalBreakdown goal={goal} cash={cash} />

                <GoalHistory goalId={goal.id} />
            </DialogBody>
        </>
    )
}

function GoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
    const goals = useLogStore((s) => s.goals)
    const addGoal = useLogStore((s) => s.addGoal)
    const updateGoal = useLogStore((s) => s.updateGoal)
    const removeGoal = useLogStore((s) => s.removeGoal)

    const [label, setLabel] = useState(goal?.label ?? "")
    const [target, setTarget] = useState<number | null>(goal?.target ?? null)
    const [saved, setSaved] = useState<number | null>(null)
    const [deadline, setDeadline] = useState<string | null>(goal?.deadline ?? null)
    const [color, setColor] = useState(() => goal?.color ?? suggestColor(goals.map((g) => g.color)))
    const [calendarOpen, setCalendarOpen] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)

    const trimmed = label.trim()
    const valid = !!trimmed && !!target

    const handleSubmit = (e: SubmitEvent) => {
        e.preventDefault()
        if (!valid) return
        if (goal) updateGoal(goal.id, { label: trimmed, target, deadline, color })
        else addGoal({ label: trimmed, target, saved: saved ?? 0, deadline, color })
        haptic([10, 40, 10])
        toast(goal ? "هدف ویرایش شد" : "هدف اضافه شد", "success")
        onDone()
    }

    const handleDelete = () => {
        if (!goal) return
        if (!confirmDelete) {
            setConfirmDelete(true)
            haptic()
            return
        }
        removeGoal(goal.id)
        toast("هدف حذف شد")
        onDone()
    }

    return (
        <>
            <DialogNav
                title={goal ? "ویرایش هدف" : "هدف پس‌انداز جدید"}
                action={
                    <Button type="submit" form={FORM_ID} size="icon" aria-label={goal ? "ذخیره" : "افزودن"} disabled={!valid}>
                        <Check />
                    </Button>
                }
            />
            <DialogBody>
                <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-6">
                    <Group>
                        <div className="flex items-center gap-3 ps-3 pe-4">
                            <CategoryAvatar label={trimmed || "؟"} color={color} size={36} />
                            <input
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder="برای چی پس‌انداز می‌کنی؟"
                                maxLength={40}
                                enterKeyHint="next"
                                className="h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70"
                            />
                        </div>
                    </Group>

                    <Group title="مبلغ هدف" footer={target ? formatAmountWords(target) : undefined}>
                        <MoneyInput value={target} onChange={setTarget} placeholder="۰" label="مبلغ هدف" />
                    </Group>

                    {!goal && (
                        <Group
                            title="تا الان کنار گذاشته‌ام"
                            footer="اختیاری؛ پولی که از قبل جدا کرده‌ای و از موجودی کم نمی‌شود. طلا و دلار را بعداً از خود هدف اضافه کن."
                        >
                            <MoneyInput value={saved} onChange={setSaved} placeholder="۰" label="پس‌انداز فعلی" />
                        </Group>
                    )}

                    <Group footer={deadline ? undefined : "با موعد، می‌بینی ماهی چقدر باید کنار بگذاری."}>
                        <Row
                            onClick={() => {
                                haptic()
                                setCalendarOpen((o) => !o)
                            }}
                            title="موعد"
                            trailing={
                                <span className={cn("text-[15px]", deadline ? "text-primary" : "text-muted-foreground")}>
                                    {deadline ? formatDeadline(deadline) : "ندارد"}
                                </span>
                            }
                        />
                        {calendarOpen && (
                            <div className="border-t border-separator">
                                <PersianCalendar
                                    future
                                    value={deadline ? fromDateKey(deadline) : new Date()}
                                    onChange={(d) => {
                                        setDeadline(toDateKey(d))
                                        setCalendarOpen(false)
                                    }}
                                />
                            </div>
                        )}
                        {deadline && (
                            <Row
                                onClick={() => {
                                    haptic()
                                    setDeadline(null)
                                    setCalendarOpen(false)
                                }}
                                title="حذف"
                                tone="destructive"
                            />
                        )}
                    </Group>

                    <Group title="رنگ">
                        <ColorPicker value={color} onChange={setColor} />
                    </Group>

                    {goal && (
                        <Group
                            footer={
                                confirmDelete
                                    ? "برای حذف دوباره بزن. واریز و برداشت‌هایش هم حذف می‌شوند و پولش به موجودی برمی‌گردد؛ سهم صندوق‌ها هم آزاد می‌شود."
                                    : undefined
                            }
                        >
                            <Row
                                onClick={handleDelete}
                                tone="destructive"
                                title={<span className="block text-center font-medium">{confirmDelete ? "مطمئنم، حذف شود" : "حذف هدف"}</span>}
                            />
                        </Group>
                    )}
                </form>
            </DialogBody>
        </>
    )
}

// شیت هدف: جزئیات (واریز/برداشت) یا فرم ساخت و ویرایش
function GoalSheet() {
    const goals = useLogStore((s) => s.goals)
    const totals = useGoalTotals()
    const open = useUiStore((s) => s.goalOpen)
    const goalId = useUiStore((s) => s.goalId)
    const editing = useUiStore((s) => s.goalEditing)
    const sheetKey = useUiStore((s) => s.goalKey)
    const setOpen = useUiStore((s) => s.setGoalOpen)
    const setEditing = useUiStore((s) => s.setGoalEditing)

    // با ترک صفحهٔ اهداف بسته شود تا برگشتن به آن دوباره بازش نکند
    useEffect(() => () => setOpen(false), [setOpen])

    // نسخهٔ آخر هدف باز شده تا اگر حذف شد، شیت هنگام بسته شدن همان را نشان دهد
    const [last, setLast] = useState<Goal | undefined>()
    const found = goalId ? goals.find((g) => g.id === goalId) : undefined
    if (found && found !== last) setLast(found)
    const selected = goalId ? found ?? (last?.id === goalId ? last : undefined) : undefined

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
                {editing || !selected ? (
                    <GoalForm key={sheetKey} goal={selected} onDone={() => setOpen(false)} />
                ) : (
                    <GoalDetail
                        key={sheetKey}
                        goal={selected}
                        cash={totals.get(selected.id)?.cash ?? selected.saved}
                        saved={totals.get(selected.id)?.total ?? selected.saved}
                        onEdit={() => setEditing(true)}
                    />
                )}
            </DialogContent>
        </Dialog>
    )
}

// صفحهٔ اهداف پس‌انداز: جمع پس‌انداز، پیشرفت هر هدف، لمس برای واریز/برداشت یا ویرایش
export function GoalsView() {
    const unit = useMoneyUnit()
    const goals = useLogStore((s) => s.goals)
    const totals = useGoalTotals()
    const openGoal = useUiStore((s) => s.openGoal)

    const total = goals.reduce((sum, g) => sum + (totals.get(g.id)?.total ?? 0), 0)

    const open = (id?: string) => {
        haptic()
        openGoal(id)
    }

    return (
        <div className="space-y-6 pt-2">
            {goals.length === 0 ? (
                <EmptyState
                    expression={happy}
                    title="هنوز هدفی نداری"
                    description="برای چیزی که می‌خواهی بخری هدف بگذار؛ با پول نقد یا طلا و دلارِ صندوق‌ها پرش کن و پیشرفتش را ببین."
                />
            ) : (
                <section className="rounded-xl bg-card px-4 pt-4 pb-3">
                    <p className="text-[13px] text-muted-foreground">جمع پس‌انداز</p>
                    <p className="text-[34px] leading-tight font-bold">
                        <span className="num">{formatMoney(total, unit)}</span>
                        <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{unit.label}</span>
                    </p>
                </section>
            )}

            <Group>
                {goals.map((goal) => {
                    const saved = totals.get(goal.id)?.total ?? 0
                    const { ratio, done } = goalProgress(goal, saved)
                    return (
                        <Row
                            key={goal.id}
                            onClick={() => open(goal.id)}
                            leading={<CategoryAvatar label={goal.label} color={goal.color} size={32} />}
                            title={goal.label}
                            subtitle={
                                <span className="flex items-center gap-2">
                                    <ProgressBar ratio={ratio} color={done ? "var(--success)" : goal.color} className="flex-1" />
                                    <span className={cn("num w-10 text-left", done && "text-success")}>
                                        {Math.floor(ratio * 100).toLocaleString("fa-IR")}٪
                                    </span>
                                </span>
                            }
                            trailing={
                                <span className="text-left leading-tight">
                                    <span className="num block text-[15px] font-semibold">{formatMoney(saved, unit)}</span>
                                    <span className="block text-[12px] text-muted-foreground">
                                        از <span className="num">{formatMoney(goal.target, unit)}</span>
                                    </span>
                                </span>
                            }
                        />
                    )
                })}
                <Row
                    onClick={() => open()}
                    leading={
                        <span className="grid size-8 place-items-center rounded-full bg-tint text-primary">
                            <Plus className="size-5" />
                        </span>
                    }
                    title="هدف جدید"
                    tone="primary"
                />
            </Group>

            <GoalSheet />
        </div>
    )
}

// ردیف کوچک اهداف در صفحهٔ اصلی که صفحهٔ اهداف را باز می‌کند
export function GoalsLink() {
    const unit = useMoneyUnit()
    const goals = useLogStore((s) => s.goals)
    const totals = useGoalTotals()

    const saved = goals.reduce((sum, g) => sum + Math.min(totals.get(g.id)?.total ?? 0, g.target), 0)
    const target = goals.reduce((sum, g) => sum + g.target, 0)
    const total = goals.reduce((sum, g) => sum + (totals.get(g.id)?.total ?? 0), 0)

    return (
        <Row
            href="/goals"
            leading={
                <IconTile color="oklch(0.65 0.16 25)">
                    <PiggyBank />
                </IconTile>
            }
            title="اهداف پس‌انداز"
            subtitle={
                goals.length === 0
                    ? "برای خریدهای بزرگ هدف بگذار"
                    : `${goals.length.toLocaleString("fa-IR")} هدف · ${Math.floor((saved / target) * 100).toLocaleString("fa-IR")}٪`
            }
            trailing={goals.length > 0 && <span className="num text-[15px] text-muted-foreground">{formatMoney(total, unit)}</span>}
        />
    )
}
