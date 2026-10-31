"use client"

import { SubmitEvent, useEffect, useMemo, useState } from "react"
import { Check, Minus, Pencil, Plus, Trash2, Vault } from "lucide-react"
import { happy } from "blobatar/expression"

import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogNav } from "@/components/ui/dialog"
import { CategoryAvatar } from "@/components/web/Avatars"
import { Chips } from "@/components/web/Chips"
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

const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("fa-IR", { day: "numeric", month: "long", year: "numeric" })

// خرید و فروش‌های یک صندوق، جدیدترین اول؛ حذف هر کدام با «برگرداندن»
function BoxHistory({ box }: { box: Box }) {
    const unit = useMoneyUnit()
    const entries = useLogStore((s) => s.boxEntries)
    const removeBoxEntry = useLogStore((s) => s.removeBoxEntry)
    const restoreBoxEntry = useLogStore((s) => s.restoreBoxEntry)
    const display = getUnit(box.unit)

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
                        title={
                            <>
                                {buy ? "خرید" : "فروش"} <span className="num">{formatIn(entry.amount, display)}</span>{" "}
                                {display.label}
                            </>
                        }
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
                                {entry.price && (
                                    <span className={cn("num text-[15px] font-semibold", !buy && "text-success")}>
                                        {formatMoney(Math.round(entry.amount * entry.price), unit)}
                                    </span>
                                )}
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

// خرید یا فروش: یک انتخاب، یک فرم، یک دکمه. قیمت فقط برای خرید لازم است (بهای صندوق از خریدها می‌آید)
function BoxTrade({ box, stats }: { box: Box; stats: BoxStats }) {
    const goals = useLogStore((s) => s.goals)
    const addBoxEntry = useLogStore((s) => s.addBoxEntry)
    const removeBoxEntry = useLogStore((s) => s.removeBoxEntry)

    const display = getUnit(box.unit)
    const [kind, setKind] = useState<"buy" | "sell">("buy")
    const [unitId, setUnitId] = useState(display.id)
    const [amount, setAmount] = useState<number | null>(null)
    const [price, setPrice] = useState<number | null>(null)
    const tradeUnit = getUnit(unitId)

    const free = freeAmount(box.id, stats.amount, goals)
    const reserved = roundQty(stats.amount - free)
    const base = amount ? roundQty(amount * tradeUnit.factor) : 0
    const over = kind === "sell" && base > free
    const canSubmit = base > 0 && (kind === "buy" ? !!price : !over)

    const submit = () => {
        if (!canSubmit) return
        const id = addBoxEntry({
            box_id: box.id,
            kind,
            amount: base,
            price: kind === "buy" && price ? price / tradeUnit.factor : null,
        })
        setAmount(null)
        setPrice(null)
        haptic([10, 40, 10])
        toast(kind === "buy" ? "خرید ثبت شد" : "فروش ثبت شد", "success", {
            label: "برگرداندن",
            onClick: () => removeBoxEntry(id),
        })
    }

    const inUnit = (v: number) => `${formatIn(v, tradeUnit)} ${tradeUnit.label}`
    const footer =
        kind === "buy"
            ? amount && price
                ? `جمع ${formatAmountWords(Math.round(amount * price))}`
                : `قیمت امروزِ هر ${tradeUnit.label} را بنویس تا بهای صندوق درست حساب شود.`
            : free === 0
              ? reserved > 0
                  ? "همهٔ این صندوق برای اهداف کنار گذاشته شده؛ اول از هدف برش دار."
                  : "صندوق خالی است."
              : `قابل فروش ${inUnit(free)}${reserved > 0 ? ` · ${inUnit(reserved)} برای اهداف کنار گذاشته شده` : ""}`

    return (
        <div className="space-y-3">
            <SegmentedControl
                value={kind}
                onChange={setKind}
                options={[
                    { value: "buy", label: "خرید" },
                    { value: "sell", label: "فروش" },
                ]}
            />
            <Group footer={footer}>
                <QuantityInput
                    value={amount}
                    onChange={setAmount}
                    unit={tradeUnit.label}
                    units={familyUnits(display)}
                    onUnitChange={setUnitId}
                    placeholder="مقدار"
                    label="مقدار"
                    className={cn(kind === "buy" && "border-b border-separator")}
                />
                {kind === "buy" && (
                    <div className="flex items-center ps-4">
                        <span className="shrink-0 text-[15px] text-muted-foreground">هر {tradeUnit.label}</span>
                        <MoneyInput value={price} onChange={setPrice} placeholder="قیمت امروز" label="قیمت هر واحد" className="flex-1" />
                    </div>
                )}
            </Group>
            <Button type="button" className="w-full" disabled={!canSubmit} onClick={submit}>
                {kind === "buy" ? <Plus /> : <Minus />}
                {kind === "buy" ? "ثبت خرید" : "ثبت فروش"}
            </Button>
        </div>
    )
}

function BoxDetail({ box, stats, onEdit }: { box: Box; stats: BoxStats; onEdit: () => void }) {
    const unit = useMoneyUnit()
    const goals = useLogStore((s) => s.goals)
    const openGoal = useUiStore((s) => s.openGoal)
    const display = getUnit(box.unit)

    const inGoals = goals
        .map((g) => ({ goal: g, amount: g.holdings.find((h) => h.box_id === box.id)?.amount ?? 0 }))
        .filter((x) => x.amount > 0)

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
                <section className="rounded-xl bg-card p-4">
                    <div className="flex items-center gap-3">
                        <CategoryAvatar label={box.label} color={box.color} size={44} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[28px] leading-tight font-bold">
                                <span className="num">{formatIn(stats.amount, display)}</span>
                                <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{display.label}</span>
                            </p>
                            <p className="truncate text-[13px] text-muted-foreground">
                                {stats.value !== null ? (
                                    <>
                                        به قیمت خرید <span className="num">{formatMoney(stats.value, unit)}</span> {unit.label}
                                    </>
                                ) : stats.amount > 0 ? (
                                    "قیمت خرید ثبت نشده"
                                ) : (
                                    "هنوز خریدی ثبت نشده"
                                )}
                            </p>
                        </div>
                    </div>
                    {stats.avgPrice && stats.amount > 0 && (
                        <p className="mt-3 border-t border-separator pt-3 text-[13px] text-muted-foreground">
                            میانگین خرید هر {display.label}{" "}
                            <span className="num text-foreground">{formatMoney(stats.avgPrice * display.factor, unit)}</span>{" "}
                            {unit.label}
                        </p>
                    )}
                </section>

                <BoxTrade box={box} stats={stats} />

                {inGoals.length > 0 && (
                    <Group title="کنار گذاشته برای اهداف">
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

                <BoxHistory box={box} />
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
    const [preset, setPreset] = useState<Preset>(unused?.id ?? "custom")
    const [label, setLabel] = useState(box?.label ?? unused?.label ?? "")
    const [unitId, setUnitId] = useState<string>(box?.unit ?? unused?.unit ?? "piece")
    const [amount, setAmount] = useState<number | null>(null)
    const [price, setPrice] = useState<number | null>(null)
    const [color, setColor] = useState(() => box?.color ?? suggestColor(boxes.map((b) => b.color)))
    const [confirmDelete, setConfirmDelete] = useState(false)

    const unit = getUnit(unitId)
    // صندوق دلخواهِ جدید هر واحدی می‌تواند بگیرد؛ بقیه فقط بین واحدهای همان نوع (گرم/مثقال/سوت) جابه‌جا می‌شوند
    const unitOptions = !box && preset === "custom" ? BASE_UNITS : familyUnits(unit)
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
                        <Group title="چی نگه می‌داری؟">
                            <Chips
                                value={preset}
                                onChange={choosePreset}
                                options={[
                                    ...BOX_PRESETS.map((p) => ({ value: p.id as Preset, label: p.label })),
                                    { value: "custom" as Preset, label: "دیگر" },
                                ]}
                            />
                        </Group>
                    )}

                    <Group>
                        <div className="flex items-center gap-3 ps-3 pe-4">
                            <CategoryAvatar label={trimmed || "؟"} color={color} size={36} />
                            <input
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder={preset === "custom" && !box ? "مثلاً پوند، نقره، سهام" : "نام صندوق"}
                                maxLength={40}
                                enterKeyHint="next"
                                autoFocus={!box && preset === "custom"}
                                className="h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70"
                            />
                        </div>
                    </Group>

                    {unitOptions.length > 1 && (
                        <Group title="واحد" footer={box ? "فقط شکل نمایش عوض می‌شود؛ مقدارها خودشان تبدیل می‌شوند." : undefined}>
                            <Chips
                                value={unitOptions.some((u) => u.id === unitId) ? unitId : ""}
                                onChange={setUnitId}
                                options={unitOptions.map((u) => ({ value: u.id, label: u.label }))}
                            />
                        </Group>
                    )}

                    {!box && (
                        <Group
                            title="الان چقدر داری؟"
                            footer={
                                amount && !price
                                    ? `قیمتی که هر ${unit.label} را خریدی هم بنویس.`
                                    : amount && price
                                      ? `جمع ${formatAmountWords(Math.round(amount * price))}`
                                      : "اختیاری؛ به‌عنوان اولین خرید ثبت می‌شود."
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
        for (const s of stats.values()) if (s.value !== null) total += s.value
        return total
    }, [stats])
}

// صفحهٔ صندوق‌ها: دارایی‌هایی به واحد دیگر (طلا، دلار، …) و بهای خریدشان
export function BoxesView() {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const stats = useBoxStats()
    const openBox = useUiStore((s) => s.openBox)
    const total = useBoxesTotal()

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
                    description="طلا، دلار یا هر دارایی دیگری که داری را اینجا نگه دار و خرید و فروشش را ثبت کن."
                />
            ) : (
                <section className="rounded-xl bg-card px-4 pt-4 pb-3">
                    <p className="text-[13px] text-muted-foreground">ارزش صندوق‌ها به قیمت خرید</p>
                    <p className="text-[34px] leading-tight font-bold">
                        <span className="num">{formatMoney(total, unit)}</span>
                        <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{unit.label}</span>
                    </p>
                </section>
            )}

            <Group>
                {boxes.map((box) => {
                    const s = stats.get(box.id) ?? EMPTY_STATS
                    const display = getUnit(box.unit)
                    return (
                        <Row
                            key={box.id}
                            onClick={() => open(box.id)}
                            leading={<CategoryAvatar label={box.label} color={box.color} size={32} />}
                            title={box.label}
                            subtitle={
                                s.avgPrice && s.amount > 0 ? (
                                    <>
                                        میانگین هر {display.label}{" "}
                                        <span className="num">{formatMoney(s.avgPrice * display.factor, unit)}</span>
                                    </>
                                ) : s.amount > 0 ? (
                                    "بدون قیمت خرید"
                                ) : (
                                    "خالی"
                                )
                            }
                            trailing={
                                <span className="text-left leading-tight">
                                    <span className="block text-[15px] font-semibold">
                                        <span className="num">{formatIn(s.amount, display)}</span>{" "}
                                        <span className="text-[13px] font-normal text-muted-foreground">{display.label}</span>
                                    </span>
                                    {s.value !== null && s.amount > 0 && (
                                        <span className="num block text-[12px] text-muted-foreground">{formatMoney(s.value, unit)}</span>
                                    )}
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
                    title="صندوق جدید"
                    tone="primary"
                />
            </Group>

            <BoxSheet />
        </div>
    )
}

// ردیف کوچک صندوق‌ها در صفحهٔ اصلی که صفحهٔ صندوق‌ها را باز می‌کند
export function BoxesLink() {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const total = useBoxesTotal()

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
