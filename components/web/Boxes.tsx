"use client"

import { SubmitEvent, useEffect, useMemo, useState } from "react"
import { Check, Minus, Pencil, Plus, Trash2, Vault } from "lucide-react"
import { happy } from "blobatar/expression"

import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogNav } from "@/components/ui/dialog"
import { CategoryAvatar } from "@/components/web/Avatars"
import { ColorPicker } from "@/components/web/ColorPicker"
import { EmptyState } from "@/components/web/EmptyState"
import { Group, IconTile, Row } from "@/components/web/Group"
import { MoneyInput } from "@/components/web/MoneyInput"
import { QuantityInput } from "@/components/web/QuantityInput"
import { SegmentedControl } from "@/components/web/SegmentedControl"
import {
    allocatedByBox,
    BASE_UNITS,
    BOX_PRESETS,
    BoxStats,
    familyUnits,
    formatIn,
    freeAmount,
    getUnit,
    roundQty,
    Unit,
} from "@/lib/boxes"
import { formatAmountWords, formatMoney } from "@/lib/money"
import { navigate } from "@/lib/nav"
import { suggestColor } from "@/lib/palette"
import { Box, BoxEntry } from "@/lib/types"
import { cn, haptic } from "@/lib/utils"
import { useBoxStats } from "@/store/selectors"
import { useLogStore } from "@/store/useChartStore"
import { toast } from "@/store/useToastStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"
import { useUiStore } from "@/store/useUiStore"

const FORM_ID = "box-form"
const EMPTY_STATS: BoxStats = { amount: 0, avgPrice: null, value: null }

type Preset = (typeof BOX_PRESETS)[number]["id"] | "custom"

// پیچ گاوصندوق: صفحهٔ مدرج با دستگیرهٔ سه‌پره به رنگ صندوق
function SafeDial({ color, size = 64, spin }: { color: string; size?: number; spin?: boolean }) {
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
            <circle cx="32" cy="32" r="31" className="fill-fill" />
            {Array.from({ length: 24 }, (_, i) => (
                <line
                    key={i}
                    x1="32"
                    y1={i % 6 === 0 ? 3.5 : 4.5}
                    x2="32"
                    y2={i % 6 === 0 ? 9 : 7.5}
                    transform={`rotate(${i * 15} 32 32)`}
                    className={i === 0 ? "stroke-foreground" : "stroke-muted-foreground/45"}
                    strokeWidth={i % 6 === 0 ? 1.6 : 1}
                    strokeLinecap="round"
                />
            ))}
            <g className={cn(spin && "animate-dial-spin")} style={{ transformOrigin: "32px 32px" }}>
                <circle cx="32" cy="32" r="19" fill={color} />
                <circle cx="32" cy="32" r="19" fill="none" stroke="white" strokeOpacity="0.25" strokeWidth="1.5" />
                {[0, 120, 240].map((deg) => (
                    <g key={deg} transform={`rotate(${deg} 32 32)`}>
                        <line x1="32" y1="32" x2="32" y2="16" stroke="white" strokeWidth="3.2" strokeLinecap="round" />
                        <circle cx="32" cy="15" r="2.6" fill="white" />
                    </g>
                ))}
                <circle cx="32" cy="32" r="5" fill="white" />
                <circle cx="32" cy="32" r="2" fill={color} />
            </g>
        </svg>
    )
}

// درِ گاوصندوق: قاب داخلی به رنگ صندوق با دو لولا در لبهٔ شروع
function SafeDoor({ color, className, children }: { color: string; className?: string; children: React.ReactNode }) {
    return (
        <div className="relative rounded-xl bg-card p-1.5">
            <span className="absolute top-[22%] start-0 h-[14%] w-[3px] rounded-full bg-fill-strong" />
            <span className="absolute bottom-[22%] start-0 h-[14%] w-[3px] rounded-full bg-fill-strong" />
            <div
                className={cn("rounded-lg border-[1.5px]", className)}
                style={{ borderColor: `color-mix(in oklch, ${color} 45%, transparent)` }}
            >
                {children}
            </div>
        </div>
    )
}

function UnitChips({ units, value, onChange }: { units: Unit[]; value: string; onChange: (id: string) => void }) {
    return (
        <div className="flex flex-wrap gap-2 px-4 py-3">
            {units.map((u) => (
                <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                        haptic()
                        onChange(u.id)
                    }}
                    className={cn(
                        "press h-8 rounded-full px-3 text-[13px]",
                        u.id === value ? "bg-tint text-primary" : "bg-fill text-foreground"
                    )}
                >
                    {u.label}
                </button>
            ))}
        </div>
    )
}

// بهای خرید صندوق به واحد پول انتخابی، یا «بدون قیمت»
function StatsValue({ stats, className }: { stats: BoxStats; className?: string }) {
    const unit = useMoneyUnit()
    if (stats.value === null) return <span className={cn("text-muted-foreground", className)}>بدون قیمت</span>
    return (
        <span className={className}>
            <span className="num">{formatMoney(stats.value, unit)}</span> {unit.label}
        </span>
    )
}

const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("fa-IR", { day: "numeric", month: "long", year: "numeric" })

// خرید و فروش‌های یک صندوق، جدیدترین اول؛ حذف هر کدام با «برگرداندن»
function BoxHistory({ box, display }: { box: Box; display: Unit }) {
    const unit = useMoneyUnit()
    const entries = useLogStore((s) => s.boxEntries)
    const removeBoxEntry = useLogStore((s) => s.removeBoxEntry)
    const restoreBoxEntry = useLogStore((s) => s.restoreBoxEntry)

    const history = useMemo(
        () => entries.filter((e) => e.box_id === box.id).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
        [entries, box.id]
    )
    if (history.length === 0) return null

    const remove = (entry: BoxEntry) => {
        haptic()
        removeBoxEntry(entry.id)
        toast("حذف شد", "default", { label: "برگرداندن", onClick: () => restoreBoxEntry(entry) })
    }

    return (
        <Group title="خرید و فروش‌ها">
            {history.map((entry) => {
                const buy = entry.kind === "buy"
                const Icon = buy ? Plus : Minus
                return (
                    <Row
                        key={entry.id}
                        leading={
                            <span
                                className={cn(
                                    "grid size-8 shrink-0 place-items-center rounded-full",
                                    buy ? "bg-success/12 text-success" : "bg-fill text-foreground"
                                )}
                            >
                                <Icon className="size-4" strokeWidth={2.4} />
                            </span>
                        }
                        title={buy ? "خرید" : "فروش"}
                        subtitle={
                            <>
                                {formatDate(entry.occurred_at)}
                                {entry.price && (
                                    <>
                                        {" · "}هر {display.label}{" "}
                                        <span className="num">{formatMoney(entry.price * display.factor, unit)}</span>
                                    </>
                                )}
                            </>
                        }
                        trailing={
                            <span className="flex items-center gap-1">
                                <span className={cn("num text-[15px] font-semibold", buy && "text-success")}>
                                    {buy ? "+" : "−"}
                                    {formatIn(entry.amount, display)}
                                </span>
                                <button
                                    type="button"
                                    aria-label="حذف"
                                    onClick={() => remove(entry)}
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

function BoxDetail({ box, stats, onEdit }: { box: Box; stats: BoxStats; onEdit: () => void }) {
    const unit = useMoneyUnit()
    const goals = useLogStore((s) => s.goals)
    const addBoxEntry = useLogStore((s) => s.addBoxEntry)
    const removeBoxEntry = useLogStore((s) => s.removeBoxEntry)
    const openGoal = useUiStore((s) => s.openGoal)

    const display = getUnit(box.unit)
    const units = familyUnits(display)
    const [tradeUnitId, setTradeUnitId] = useState(display.id)
    const tradeUnit = getUnit(tradeUnitId)
    const [amount, setAmount] = useState<number | null>(null)
    const [price, setPrice] = useState<number | null>(null)

    const free = freeAmount(box.id, stats.amount, goals)
    const used = roundQty(stats.amount - free)
    const inGoals = goals
        .map((g) => ({ goal: g, amount: g.holdings.find((h) => h.box_id === box.id)?.amount ?? 0 }))
        .filter((x) => x.amount > 0)

    // مقدار و قیمت به واحد انتخابی وارد می‌شوند و به واحد پایه ذخیره
    const trade = (kind: "buy" | "sell") => {
        if (!amount) return
        const base = roundQty(amount * tradeUnit.factor)
        const value = kind === "buy" ? base : Math.min(base, free)
        if (value <= 0 || (kind === "buy" && !price)) return
        const id = addBoxEntry({ box_id: box.id, kind, amount: value, price: price ? price / tradeUnit.factor : null })
        setAmount(null)
        setPrice(null)
        haptic([10, 40, 10])
        toast(kind === "buy" ? "خرید ثبت شد" : "فروش ثبت شد", "success", {
            label: "برگرداندن",
            onClick: () => removeBoxEntry(id),
        })
    }

    return (
        <>
            <DialogNav
                title={box.label}
                action={
                    <Button type="button" variant="secondary" size="icon" aria-label="ویرایش صندوق" onClick={onEdit}>
                        <Pencil className="size-4" />
                    </Button>
                }
            />
            <DialogBody>
                <SafeDoor color={box.color} className="flex items-center gap-4 px-4 py-4">
                    <SafeDial color={box.color} size={84} spin />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[28px] leading-tight font-bold">
                            <span className="num">{formatIn(stats.amount, display)}</span>
                            <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{display.label}</span>
                        </p>
                        <p className="text-[13px] text-muted-foreground">
                            بهای خرید <StatsValue stats={stats} />
                        </p>
                        {stats.avgPrice && (
                            <p className="text-[13px] text-muted-foreground">
                                میانگین هر {display.label}{" "}
                                <span className="num">{formatMoney(stats.avgPrice * display.factor, unit)}</span>
                            </p>
                        )}
                        {used > 0 && (
                            <p className="text-[13px] text-muted-foreground">
                                <span className="num">{formatIn(used, display)}</span> در اهداف ·{" "}
                                <span className="num">{formatIn(free, display)}</span> آزاد
                            </p>
                        )}
                    </div>
                </SafeDoor>

                <div className="space-y-3">
                    <Group title="خرید یا فروش">
                        {units.length > 1 && (
                            <div className="border-b border-separator">
                                <UnitChips units={units} value={tradeUnitId} onChange={setTradeUnitId} />
                            </div>
                        )}
                        <QuantityInput
                            value={amount}
                            onChange={setAmount}
                            unit={tradeUnit.label}
                            placeholder="مقدار"
                            label="مقدار"
                            className="border-b border-separator"
                        />
                        <div className="flex items-center ps-4">
                            <span className="shrink-0 text-[15px] text-muted-foreground">هر {tradeUnit.label}</span>
                            <MoneyInput value={price} onChange={setPrice} placeholder="قیمت امروز" label="قیمت هر واحد" className="flex-1" />
                        </div>
                    </Group>
                    <p className="px-4 text-[13px] leading-5 text-muted-foreground">
                        {amount && price
                            ? `جمع ${formatAmountWords(Math.round(amount * price))}`
                            : "قیمت امروز را وارد کن؛ برای خرید لازم است و برای فروش اختیاری."}
                        {used > 0 && " سهم اهداف را نمی‌شود فروخت؛ اول از هدف کمش کن."}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                        <Button type="button" disabled={!amount || !price} onClick={() => trade("buy")}>
                            <Plus />
                            خرید
                        </Button>
                        <Button type="button" variant="secondary" disabled={!amount || free === 0} onClick={() => trade("sell")}>
                            <Minus />
                            فروش
                        </Button>
                    </div>
                </div>

                {inGoals.length > 0 && (
                    <Group title="در اهداف">
                        {inGoals.map(({ goal, amount }) => (
                            <Row
                                key={goal.id}
                                chevron
                                onClick={() => {
                                    haptic()
                                    navigate("/goals")
                                    openGoal(goal.id)
                                }}
                                leading={<CategoryAvatar label={goal.label} color={goal.color} size={32} />}
                                title={goal.label}
                                trailing={
                                    <span className="text-[15px] text-muted-foreground">
                                        <span className="num">{formatIn(amount, display)}</span> {display.label}
                                    </span>
                                }
                            />
                        ))}
                    </Group>
                )}

                <BoxHistory box={box} display={display} />
            </DialogBody>
        </>
    )
}

function BoxForm({ box, onDone }: { box?: Box; onDone: () => void }) {
    const boxes = useLogStore((s) => s.boxes)
    const goals = useLogStore((s) => s.goals)
    const addBox = useLogStore((s) => s.addBox)
    const updateBox = useLogStore((s) => s.updateBox)
    const removeBox = useLogStore((s) => s.removeBox)

    const unused = BOX_PRESETS.find((p) => !boxes.some((b) => b.label === p.label))
    const [preset, setPreset] = useState<Preset>(box ? "custom" : (unused?.id ?? "custom"))
    const [label, setLabel] = useState(box?.label ?? unused?.label ?? "")
    const [unitId, setUnitId] = useState<string>(box?.unit ?? unused?.unit ?? "piece")
    const [amount, setAmount] = useState<number | null>(null)
    const [price, setPrice] = useState<number | null>(null)
    const [color, setColor] = useState(() => box?.color ?? suggestColor(boxes.map((b) => b.color)))
    const [confirmDelete, setConfirmDelete] = useState(false)

    const unit = getUnit(unitId)
    const units = familyUnits(unit)
    const trimmed = label.trim()
    // خرید اولیه بدون قیمت ثبت نمی‌شود
    const valid = !!trimmed && (!amount || !!price)
    const used = box ? (allocatedByBox(goals).get(box.id) ?? 0) : 0

    const choosePreset = (id: Preset) => {
        setPreset(id)
        const p = BOX_PRESETS.find((x) => x.id === id)
        setLabel(p?.label ?? "")
        setUnitId(p?.unit ?? "piece")
    }

    const handleSubmit = (e: SubmitEvent) => {
        e.preventDefault()
        if (!valid) return
        if (box) updateBox(box.id, { label: trimmed, unit: unitId, color })
        else
            addBox(
                { label: trimmed, unit: unitId, color },
                amount ? { amount: roundQty(amount * unit.factor), price: price ? price / unit.factor : null } : undefined
            )
        haptic([10, 40, 10])
        toast(box ? "صندوق ویرایش شد" : "صندوق اضافه شد", "success")
        onDone()
    }

    const handleDelete = () => {
        if (!box) return
        if (!confirmDelete) {
            setConfirmDelete(true)
            haptic()
            return
        }
        removeBox(box.id)
        toast("صندوق حذف شد")
        onDone()
    }

    return (
        <>
            <DialogNav
                title={box ? "ویرایش صندوق" : "صندوق جدید"}
                action={
                    <Button type="submit" form={FORM_ID} size="icon" aria-label={box ? "ذخیره" : "افزودن"} disabled={!valid}>
                        <Check />
                    </Button>
                }
            />
            <DialogBody>
                <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-6">
                    {!box && (
                        <SegmentedControl
                            value={preset}
                            onChange={choosePreset}
                            options={[
                                ...BOX_PRESETS.map((p) => ({ value: p.id as Preset, label: p.label })),
                                { value: "custom" as Preset, label: "دلخواه" },
                            ]}
                        />
                    )}

                    <Group>
                        <div className="flex items-center gap-3 ps-3 pe-4">
                            <SafeDial color={color} size={36} />
                            <input
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder={preset === "custom" ? "مثلاً پوند، بیت‌کوین، تتر" : "نام صندوق"}
                                maxLength={40}
                                enterKeyHint="next"
                                className="h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70"
                            />
                        </div>
                    </Group>

                    {/* صندوق دلخواه: نوع واحد؛ بعد از ساخت فقط واحد نمایش در همان نوع عوض می‌شود */}
                    {!box && preset === "custom" && (
                        <Group title="نوع واحد">
                            <UnitChips
                                units={BASE_UNITS}
                                value={BASE_UNITS.find((u) => u.family === unit.family)?.id ?? ""}
                                onChange={setUnitId}
                            />
                        </Group>
                    )}

                    {units.length > 1 && (
                        <Group title="واحد نمایش" footer={box ? "فقط شکل نمایش عوض می‌شود؛ مقدارها تبدیل می‌شوند." : undefined}>
                            <UnitChips units={units} value={unitId} onChange={setUnitId} />
                        </Group>
                    )}

                    {!box && (
                        <Group
                            title="الان چقدر داری"
                            footer={
                                amount && !price
                                    ? "قیمت هر واحد را هم وارد کن."
                                    : "اختیاری؛ با قیمت همان روز به‌عنوان اولین خرید ثبت می‌شود. بعداً هم می‌توانی خرید و فروش کنی."
                            }
                        >
                            <QuantityInput
                                value={amount}
                                onChange={setAmount}
                                unit={unit.label}
                                placeholder="۰"
                                label="مقدار فعلی"
                                className="border-b border-separator"
                            />
                            <div className="flex items-center ps-4">
                                <span className="shrink-0 text-[15px] text-muted-foreground">هر {unit.label}</span>
                                <MoneyInput value={price} onChange={setPrice} placeholder="قیمت خرید" label="قیمت هر واحد" className="flex-1" />
                            </div>
                        </Group>
                    )}

                    <Group title="رنگ">
                        <ColorPicker value={color} onChange={setColor} />
                    </Group>

                    {box && (
                        <Group
                            footer={
                                confirmDelete
                                    ? used > 0
                                        ? "برای حذف دوباره بزن. خرید و فروش‌هایش و سهمش از اهداف هم برداشته می‌شود."
                                        : "برای حذف دوباره بزن. خرید و فروش‌هایش هم حذف می‌شوند."
                                    : undefined
                            }
                        >
                            <Row
                                onClick={handleDelete}
                                tone="destructive"
                                title={<span className="block text-center font-medium">{confirmDelete ? "مطمئنم، حذف شود" : "حذف صندوق"}</span>}
                            />
                        </Group>
                    )}
                </form>
            </DialogBody>
        </>
    )
}

// شیت صندوق: جزئیات (خرید/فروش) یا فرم ساخت و ویرایش
function BoxSheet() {
    const boxes = useLogStore((s) => s.boxes)
    const stats = useBoxStats()
    const open = useUiStore((s) => s.boxOpen)
    const boxId = useUiStore((s) => s.boxId)
    const editing = useUiStore((s) => s.boxEditing)
    const sheetKey = useUiStore((s) => s.boxKey)
    const setOpen = useUiStore((s) => s.setBoxOpen)
    const setEditing = useUiStore((s) => s.setBoxEditing)

    // با ترک صفحه بسته شود تا برگشتن به آن دوباره بازش نکند
    useEffect(() => () => setOpen(false), [setOpen])

    // نسخهٔ آخر صندوق باز شده تا اگر حذف شد، شیت هنگام بسته شدن همان را نشان دهد
    const [last, setLast] = useState<Box | undefined>()
    const found = boxId ? boxes.find((b) => b.id === boxId) : undefined
    if (found && found !== last) setLast(found)
    const selected = boxId ? (found ?? (last?.id === boxId ? last : undefined)) : undefined

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
                {editing || !selected ? (
                    <BoxForm key={sheetKey} box={selected} onDone={() => setOpen(false)} />
                ) : (
                    <BoxDetail
                        key={sheetKey}
                        box={selected}
                        stats={stats.get(selected.id) ?? EMPTY_STATS}
                        onEdit={() => setEditing(true)}
                    />
                )}
            </DialogContent>
        </Dialog>
    )
}

function useBoxesTotal() {
    const stats = useBoxStats()
    return useMemo(() => {
        let total = 0
        let unpriced = 0
        for (const s of stats.values()) {
            if (s.value === null) {
                if (s.amount > 0) unpriced++
            } else total += s.value
        }
        return { total, unpriced }
    }, [stats])
}

// کارت گاوصندوق در شبکهٔ صفحهٔ صندوق‌ها
function SafeCard({ box, stats, onOpen }: { box: Box; stats: BoxStats; onOpen: () => void }) {
    const display = getUnit(box.unit)
    return (
        <button type="button" onClick={onOpen} className="press-scale block w-full text-right">
            <SafeDoor color={box.color} className="flex flex-col items-center px-3 pt-3 pb-3">
                <span className="w-full truncate text-[15px] font-medium">{box.label}</span>
                <span className="my-3">
                    <SafeDial color={box.color} size={68} />
                </span>
                <span className="w-full truncate text-center text-[17px] font-semibold">
                    <span className="num">{formatIn(stats.amount, display)}</span>
                    <span className="ms-1 text-[13px] font-normal text-muted-foreground">{display.label}</span>
                </span>
                <StatsValue stats={stats} className="w-full truncate text-center text-[12px] text-muted-foreground" />
            </SafeDoor>
        </button>
    )
}

// صفحهٔ صندوق‌ها: دارایی‌هایی به واحد دیگر (طلا، دلار، …) و بهای خریدشان
export function BoxesView() {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const stats = useBoxStats()
    const openBox = useUiStore((s) => s.openBox)
    const { total, unpriced } = useBoxesTotal()

    const open = (id?: string) => {
        haptic()
        openBox(id)
    }

    return (
        <div className="space-y-6 pt-2">
            {boxes.length === 0 ? (
                <EmptyState
                    expression={happy}
                    title="هنوز صندوقی نداری"
                    description="طلا، دلار یا هر دارایی دیگری که داری را در گاوصندوقش نگه دار؛ هر خرید با قیمت همان روز ثبت می‌شود."
                />
            ) : (
                <section className="rounded-xl bg-card px-4 pt-4 pb-3">
                    <p className="text-[13px] text-muted-foreground">بهای خرید همه</p>
                    <p className="text-[34px] leading-tight font-bold">
                        <span className="num">{formatMoney(total, unit)}</span>
                        <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{unit.label}</span>
                    </p>
                    {unpriced > 0 && (
                        <p className="mt-1 text-[13px] text-muted-foreground">
                            <span className="num">{unpriced.toLocaleString("fa-IR")}</span> صندوق بدون قیمت حساب نشده
                        </p>
                    )}
                </section>
            )}

            <div className="grid grid-cols-2 gap-3">
                {boxes.map((box) => (
                    <SafeCard key={box.id} box={box} stats={stats.get(box.id) ?? EMPTY_STATS} onOpen={() => open(box.id)} />
                ))}
                <button
                    type="button"
                    onClick={() => open()}
                    className="press-scale flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-xl bg-fill text-primary"
                >
                    <span className="grid size-11 place-items-center rounded-full bg-tint">
                        <Plus className="size-6" />
                    </span>
                    <span className="text-[15px]">صندوق جدید</span>
                </button>
            </div>

            <BoxSheet />
        </div>
    )
}

// ردیف کوچک صندوق‌ها در صفحهٔ اصلی که صفحهٔ صندوق‌ها را باز می‌کند
export function BoxesLink() {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const { total } = useBoxesTotal()

    return (
        <Row
            href="/boxes"
            leading={
                <IconTile color="oklch(0.72 0.15 75)">
                    <Vault />
                </IconTile>
            }
            title="صندوق‌ها"
            subtitle={boxes.length === 0 ? "طلا، دلار و دارایی‌های دیگر" : boxes.map((b) => b.label).join("، ")}
            trailing={total > 0 && <span className="num text-[15px] text-muted-foreground">{formatMoney(total, unit)}</span>}
        />
    )
}
