"use client"

import { useState } from "react"
import { ChevronsUpDown } from "lucide-react"

import { QTY_DECIMALS, Unit } from "@/lib/boxes"
import { cleanNumber, formatInput } from "@/lib/money"
import { cn, haptic } from "@/lib/utils"

// مقدار خام برای ویرایش، بدون نماد علمی (۰٫۰۰۰۰۰۰۰۱ نه 1e-8)
const toText = (value: number | null) => (value ? value.toFixed(QTY_DECIMALS).replace(/\.?0+$/, "") : "")

// ردیف ورود مقدار صندوق داخل Group (گرم، دلار، بیت‌کوین، …) با اعشار و واحد در انتها.
// با units و onUnitChange، واحد یک دکمه است که با هر لمس واحد بعدیِ همان نوع را انتخاب می‌کند
export function QuantityInput({
    value,
    onChange,
    unit,
    units,
    onUnitChange,
    placeholder,
    label,
    autoFocus,
    className,
}: {
    value: number | null
    onChange: (value: number | null) => void
    unit: string
    units?: Unit[]
    onUnitChange?: (id: string) => void
    placeholder?: string
    label: string
    autoFocus?: boolean
    className?: string
}) {
    const [text, setText] = useState(() => toText(value))
    const [synced, setSynced] = useState(value)

    // اگر مقدار از بیرون عوض شد متن را از نو بساز (تایپ خود کاربر مثل «۱۲٫» دست نمی‌خورد)
    if (synced !== value) {
        setSynced(value)
        setText(toText(value))
    }

    return (
        <div className={cn("flex items-center gap-3 px-4", className)}>
            <input
                value={formatInput(text)}
                onChange={(e) => {
                    const next = cleanNumber(e.target.value, QTY_DECIMALS)
                    const amount = next ? Number(next) : 0
                    const nextValue = amount > 0 ? amount : null
                    setText(next)
                    setSynced(nextValue)
                    onChange(nextValue)
                }}
                placeholder={placeholder}
                inputMode="decimal"
                enterKeyHint="done"
                aria-label={label}
                autoFocus={autoFocus}
                className="num h-[52px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70"
            />
            {units && units.length > 1 && onUnitChange ? (
                <button
                    type="button"
                    aria-label="تغییر واحد"
                    onClick={() => {
                        haptic()
                        const i = units.findIndex((u) => u.label === unit)
                        onUnitChange(units[(i + 1) % units.length].id)
                    }}
                    className="press flex h-8 max-w-[45%] shrink-0 items-center gap-1 rounded-full bg-tint ps-3 pe-2 text-[14px] text-primary"
                >
                    <span className="truncate">{unit}</span>
                    <ChevronsUpDown className="size-3.5 shrink-0" />
                </button>
            ) : (
                unit && <span className="max-w-[40%] shrink-0 truncate text-[15px] text-muted-foreground">{unit}</span>
            )}
        </div>
    )
}
