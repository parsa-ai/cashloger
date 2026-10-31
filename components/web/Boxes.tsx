"use client"

import { SubmitEvent, useEffect, useMemo, useState } from "react"
import { Check, Coins, Minus, Pencil, Plus } from "lucide-react"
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
import { allocatedByBox, BOX_PRESETS, boxValue, formatQty, freeAmount, roundQty } from "@/lib/boxes"
import { formatAmountWords, formatMoney } from "@/lib/money"
import { navigate } from "@/lib/nav"
import { suggestColor } from "@/lib/palette"
import { Box } from "@/lib/types"
import { cn, haptic } from "@/lib/utils"
import { useLogStore } from "@/store/useChartStore"
import { toast } from "@/store/useToastStore"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"
import { useUiStore } from "@/store/useUiStore"

const FORM_ID = "box-form"

type Preset = (typeof BOX_PRESETS)[number]["id"] | "custom"

// ارزش یک صندوق به واحد پول انتخابی، یا «بدون قیمت»
function BoxValue({ box, className }: { box: Box; className?: string }) {
    const unit = useMoneyUnit()
    const value = boxValue(box)
    if (value === null) return <span className={cn("text-muted-foreground", className)}>بدون قیمت</span>
    return (
        <span className={className}>
            <span className="num">{formatMoney(value, unit)}</span> {unit.label}
        </span>
    )
}

function BoxDetail({ box, onEdit }: { box: Box; onEdit: () => void }) {
    const unit = useMoneyUnit()
    const goals = useLogStore((s) => s.goals)
    const updateBox = useLogStore((s) => s.updateBox)
    const openGoal = useUiStore((s) => s.openGoal)
    const [amount, setAmount] = useState<number | null>(null)

    const free = freeAmount(box, goals)
    const used = roundQty(box.amount - free)
    const inGoals = goals
        .map((g) => ({ goal: g, amount: g.holdings.find((h) => h.box_id === box.id)?.amount ?? 0 }))
        .filter((x) => x.amount > 0)

    // افزودن یا برداشتن از مقدار صندوق؛ برداشت فقط از مقدار آزاد (نه سهم اهداف)
    const change = (sign: 1 | -1) => {
        if (!amount) return
        const value = sign === 1 ? amount : Math.min(amount, free)
        if (value <= 0) return
        const previous = box.amount
        updateBox(box.id, { amount: roundQty(previous + sign * value) })
        setAmount(null)
        haptic([10, 40, 10])
        toast(sign === 1 ? "به صندوق اضافه شد" : "از صندوق برداشته شد", "success", {
            label: "برگرداندن",
            onClick: () => updateBox(box.id, { amount: previous }),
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
                <section className="rounded-xl bg-card p-4">
                    <div className="flex items-center gap-3">
                        <CategoryAvatar label={box.label} color={box.color} size={44} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[28px] leading-tight font-bold">
                                <span className="num">{formatQty(box.amount)}</span>
                                <span className="ms-1.5 text-[15px] font-medium text-muted-foreground">{box.unit}</span>
                            </p>
                            <BoxValue box={box} className="text-[13px] text-muted-foreground" />
                        </div>
                    </div>
                    <p className="mt-3 text-[13px] text-muted-foreground">
                        {box.price ? (
                            <>
                                هر {box.unit} <span className="num">{formatMoney(box.price, unit)}</span> {unit.label}
                            </>
                        ) : (
                            "قیمت هر واحد را وارد کن تا ارزشش حساب شود و در اهداف به حساب بیاید."
                        )}
                        {used > 0 && (
                            <>
                                {" · "}
                                <span className="num">{formatQty(used)}</span> در اهداف،{" "}
                                <span className="num">{formatQty(free)}</span> آزاد
                            </>
                        )}
                    </p>
                </section>

                <div className="space-y-3">
                    <Group title="افزودن یا برداشتن" footer={used > 0 ? "سهم اهداف را نمی‌شود برداشت؛ اول از هدف کمش کن." : undefined}>
                        <QuantityInput value={amount} onChange={setAmount} unit={box.unit} placeholder="مقدار" label="مقدار" />
                    </Group>
                    <div className="grid grid-cols-2 gap-3">
                        <Button type="button" disabled={!amount} onClick={() => change(1)}>
                            <Plus />
                            افزودن
                        </Button>
                        <Button type="button" variant="secondary" disabled={!amount || free === 0} onClick={() => change(-1)}>
                            <Minus />
                            برداشتن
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
                                        <span className="num">{formatQty(amount)}</span> {box.unit}
                                    </span>
                                }
                            />
                        ))}
                    </Group>
                )}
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
    const [unitName, setUnitName] = useState(box?.unit ?? unused?.unit ?? "")
    const [amount, setAmount] = useState<number | null>(null)
    const [price, setPrice] = useState<number | null>(box?.price ?? null)
    const [color, setColor] = useState(() => box?.color ?? suggestColor(boxes.map((b) => b.color)))
    const [confirmDelete, setConfirmDelete] = useState(false)

    const trimmed = label.trim()
    const trimmedUnit = unitName.trim()
    const valid = !!trimmed && !!trimmedUnit
    const used = box ? (allocatedByBox(goals).get(box.id) ?? 0) : 0

    const choosePreset = (id: Preset) => {
        setPreset(id)
        const p = BOX_PRESETS.find((x) => x.id === id)
        setLabel(p?.label ?? "")
        setUnitName(p?.unit ?? "")
    }

    const handleSubmit = (e: SubmitEvent) => {
        e.preventDefault()
        if (!valid) return
        if (box) updateBox(box.id, { label: trimmed, unit: trimmedUnit, price, color })
        else addBox({ label: trimmed, unit: trimmedUnit, amount: amount ?? 0, price, color })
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

                    <Group
                        footer={
                            preset === "custom" ? "مثلاً پوند با واحد «پوند»، بیت‌کوین، تتر، سکه یا طلا با واحد «مثقال»." : undefined
                        }
                    >
                        <div className="flex items-center gap-3 border-b border-separator ps-3 pe-4">
                            <CategoryAvatar label={trimmed || "؟"} color={color} size={36} />
                            <input
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder="نام صندوق"
                                maxLength={40}
                                enterKeyHint="next"
                                className="h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70"
                            />
                        </div>
                        <label className="flex items-center gap-3 px-4">
                            <span className="shrink-0 text-[15px]">واحد</span>
                            <input
                                value={unitName}
                                onChange={(e) => setUnitName(e.target.value)}
                                placeholder="گرم، دلار، عدد…"
                                maxLength={20}
                                enterKeyHint="next"
                                className="h-11 min-w-0 flex-1 bg-transparent text-left text-[15px] outline-none placeholder:text-muted-foreground/70"
                            />
                        </label>
                    </Group>

                    {!box && (
                        <Group title="الان چقدر داری" footer="اختیاری؛ بعداً هم می‌توانی اضافه یا کم کنی.">
                            <QuantityInput value={amount} onChange={setAmount} unit={trimmedUnit} placeholder="۰" label="مقدار فعلی" />
                        </Group>
                    )}

                    <Group
                        title={`قیمت هر ${trimmedUnit || "واحد"}`}
                        footer={
                            price
                                ? formatAmountWords(price)
                                : "اختیاری؛ با قیمت، ارزش صندوق حساب می‌شود و می‌توانی از آن برای اهداف استفاده کنی."
                        }
                    >
                        <MoneyInput value={price} onChange={setPrice} placeholder="۰" label="قیمت هر واحد" />
                    </Group>

                    <Group title="رنگ">
                        <ColorPicker value={color} onChange={setColor} />
                    </Group>

                    {box && (
                        <Group
                            footer={
                                confirmDelete
                                    ? used > 0
                                        ? "برای حذف دوباره بزن. سهمش از اهدافی که از آن استفاده می‌کنند هم برداشته می‌شود."
                                        : "برای حذف دوباره بزن."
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

// شیت صندوق: جزئیات (افزودن/برداشتن) یا فرم ساخت و ویرایش
function BoxSheet() {
    const boxes = useLogStore((s) => s.boxes)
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
                    <BoxDetail key={sheetKey} box={selected} onEdit={() => setEditing(true)} />
                )}
            </DialogContent>
        </Dialog>
    )
}

function useBoxesTotal() {
    const boxes = useLogStore((s) => s.boxes)
    return useMemo(() => {
        let total = 0
        let unpriced = 0
        for (const box of boxes) {
            const value = boxValue(box)
            if (value === null) unpriced++
            else total += value
        }
        return { total, unpriced }
    }, [boxes])
}

// صفحهٔ صندوق‌ها: دارایی‌هایی به واحد دیگر (طلا، دلار، …) و ارزششان
export function BoxesView() {
    const unit = useMoneyUnit()
    const boxes = useLogStore((s) => s.boxes)
    const goals = useLogStore((s) => s.goals)
    const openBox = useUiStore((s) => s.openBox)
    const { total, unpriced } = useBoxesTotal()
    const used = useMemo(() => allocatedByBox(goals), [goals])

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
                    description="طلا، دلار یا هر دارایی دیگری که داری را اینجا نگه دار، ارزشش را ببین و برای اهدافت از آن استفاده کن."
                />
            ) : (
                <section className="rounded-xl bg-card px-4 pt-4 pb-3">
                    <p className="text-[13px] text-muted-foreground">ارزش کل</p>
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

            <Group>
                {boxes.map((box) => {
                    const inGoals = used.get(box.id) ?? 0
                    return (
                        <Row
                            key={box.id}
                            onClick={() => open(box.id)}
                            leading={<CategoryAvatar label={box.label} color={box.color} size={32} />}
                            title={box.label}
                            subtitle={
                                <>
                                    <span className="num">{formatQty(box.amount)}</span> {box.unit}
                                    {inGoals > 0 && (
                                        <>
                                            {" · "}
                                            <span className="num">{formatQty(inGoals)}</span> در اهداف
                                        </>
                                    )}
                                </>
                            }
                            trailing={<BoxValue box={box} className="text-[15px] font-semibold" />}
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
    const { total } = useBoxesTotal()

    return (
        <Row
            href="/boxes"
            leading={
                <IconTile color="oklch(0.72 0.15 75)">
                    <Coins />
                </IconTile>
            }
            title="صندوق‌ها"
            subtitle={
                boxes.length === 0
                    ? "طلا، دلار و دارایی‌های دیگر"
                    : boxes.map((b) => b.label).join("، ")
            }
            trailing={boxes.length > 0 && total > 0 && <span className="num text-[15px] text-muted-foreground">{formatMoney(total, unit)}</span>}
        />
    )
}
