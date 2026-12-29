"use client"

import { useId, type MouseEventHandler } from "react"

import { Button } from "@/components/ui/button"
import { DialogBody, DialogDescription, DialogNav } from "@/components/ui/dialog"
import { AnimatedNumber, useAnimatedValue } from "@/components/web/AnimatedNumber"
import { CategoryAvatar } from "@/components/web/Avatars"
import { formatBudgetPercent, getBudgetStatus, type ConfiguredBudget } from "@/lib/budgets"
import { cn } from "@/lib/utils"
import { useMoneyUnit } from "@/store/useMoneyUnitStore"

const DURATION = 360
const PROGRESS_DURATION = 760
const easeProgress = (t: number) => t * t * (3 - 2 * t)
const fillColors = { ok: "bg-success", warning: "bg-orange-500", danger: "bg-destructive" }
const rowFillColors = { ok: "bg-success/20", warning: "bg-orange-500/20", danger: "bg-destructive/20" }

export function useBudgetProgress(usedRatio: number, previous = 0) {
    const ratio = useAnimatedValue(usedRatio, PROGRESS_DURATION, previous, easeProgress)
    const fill = useAnimatedValue(Math.min(usedRatio, 1), PROGRESS_DURATION, Math.min(previous, 1), easeProgress)
    return { ratio, fill }
}

export function BudgetBar({ usedRatio, fill }: { usedRatio: number; fill: number }) {
    return (
        <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-fill-strong">
            <span className={cn("block h-full origin-right rounded-full", fillColors[getBudgetStatus(usedRatio).tone])}
                style={{ transform: `scaleX(${fill})` }} />
        </span>
    )
}

function BudgetAmount({ label, value, from = 0 }: { label: string; value: number; from?: number }) {
    const unit = useMoneyUnit()

    return (
        <span className="block min-w-0 space-y-1">
            <span className="block text-[12px] text-muted-foreground">{label}</span>
            <span className="block text-[14px] font-semibold wrap-break-word">
                <AnimatedNumber value={value} from={from} duration={DURATION} /> {unit.label}
            </span>
        </span>
    )
}

function Remaining({ budget, previous }: { budget: ConfiguredBudget; previous?: ConfiguredBudget }) {
    const remaining = budget.limit - budget.spent
    return <BudgetAmount label={remaining < 0 ? "مازاد مصرف" : "باقی‌مانده"} value={Math.abs(remaining)}
        from={previous && Math.abs(previous.limit - previous.spent)} />
}

export function BudgetCard({ budget, onClick }: { budget: ConfiguredBudget; onClick: MouseEventHandler<HTMLButtonElement> }) {
    const { category, limit, spent, usedRatio } = budget
    const unit = useMoneyUnit()
    const status = getBudgetStatus(usedRatio)
    const { ratio, fill } = useBudgetProgress(usedRatio)
    const remaining = limit - spent
    const summaryId = useId()

    return (
        <button type="button" aria-haspopup="dialog" aria-label={`جزئیات سقف ${category.label}`}
            aria-describedby={`${summaryId}-remaining ${summaryId}-limit`}
            onClick={onClick} className="relative isolate flex w-full items-center gap-3 border-b border-separator ps-4 text-start motion-safe:transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary/70">
            {/* رنگ از وضعیت نهایی می‌آید تا حین پرشدن ردیف عوض نشود. */}
            <span aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 origin-right", rowFillColors[status.tone])}
                style={{ transform: `scaleX(${fill})` }} />
            <CategoryAvatar label={category.label} color={category.color} size={36} />
            <span className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pe-4">
                <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word text-[15px] font-medium">{category.label}</span>
                    <span id={`${summaryId}-remaining`} className="block text-[12px] leading-5 text-foreground/80">
                        <AnimatedNumber value={Math.abs(remaining)} from={0} duration={DURATION} /> {unit.label} {remaining < 0 ? "بیشتر از سقف" : "مانده"}
                    </span>
                </span>
                <span id={`${summaryId}-limit`} className="max-w-[46%] text-left">
                    <span className="sr-only">{status.text}، درصد مصرف </span>
                    <span className="num block text-[15px] font-semibold">{formatBudgetPercent(ratio)}</span>
                    <span className="block wrap-break-word text-[12px] leading-5 text-foreground/80">
                        از <AnimatedNumber value={limit} from={0} duration={DURATION} /> {unit.label}
                    </span>
                </span>
            </span>
        </button>
    )
}

export function BudgetDetails({ budget, previous, daysLeft, onEdit, onRemove }: {
    budget: ConfiguredBudget
    previous?: ConfiguredBudget
    daysLeft: number | null
    onEdit: () => void
    onRemove: () => void
}) {
    const { category, limit, spent, usedRatio } = budget
    const status = getBudgetStatus(usedRatio)
    const { ratio, fill } = useBudgetProgress(usedRatio, previous?.usedRatio)
    const mask = `conic-gradient(black ${fill * 100}%, transparent 0)`

    return (
        <>
            <DialogNav title={`سقف مصرف ${category.label}`} closeLabel="بستن" center={
                <div aria-hidden className="flex max-w-[55dvw] items-center gap-2">
                    <CategoryAvatar label={category.label} color={category.color} size={30} />
                    <span className="truncate text-[17px] font-semibold">{category.label}</span>
                </div>
            } />
            <DialogBody className="space-y-5">
                <div className="flex flex-col items-center gap-2.5">
                    <div className="relative grid size-40 place-items-center rounded-full bg-fill-strong sm:size-44">
                        <div aria-hidden className={cn("absolute inset-0 rounded-full", fillColors[status.tone])}
                            style={{ maskImage: mask, WebkitMaskImage: mask }} />
                        <div className="absolute inset-2 grid place-content-center rounded-full bg-background text-center">
                            <span className="num text-[32px] leading-tight font-bold">
                                <span className="sr-only">درصد مصرف </span>
                                {formatBudgetPercent(ratio)}
                            </span>
                        </div>
                    </div>
                    <DialogDescription>{status.text}</DialogDescription>
                </div>
                <div className="grid grid-cols-2 gap-4 rounded-xl bg-card p-4">
                    <BudgetAmount label="سقف ماهانه" value={limit} from={previous?.limit} />
                    <BudgetAmount label="مصرف‌شده" value={spent} from={previous?.spent} />
                    <Remaining budget={budget} previous={previous} />
                    <div>
                        <div className="text-[12px] text-muted-foreground">{daysLeft === null ? "وضعیت ماه" : "تا پایان ماه"}</div>
                        <p className="num mt-1 text-[14px] font-semibold">
                            {daysLeft === null ? "پایان‌یافته" : daysLeft === 0 ? "آخرین روز ماه" : `${daysLeft.toLocaleString("fa-IR")} روز`}
                        </p>
                    </div>
                </div>
            </DialogBody>
            <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-separator px-4 pt-3 pb-2">
                <Button type="button" variant="tinted" onClick={onEdit}>ویرایش سقف</Button>
                <Button type="button" variant="destructive-tinted" onClick={onRemove}>حذف سقف</Button>
            </div>
        </>
    )
}
