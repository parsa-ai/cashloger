"use client"

import { cn, haptic } from "@/lib/utils"

// انتخاب یکی از چند گزینهٔ کوتاه (نوع صندوق، واحد، منبع پول) داخل Group
export function Chips<T extends string>({
    options,
    value,
    onChange,
    className,
}: {
    options: { value: T; label: React.ReactNode }[]
    value: T
    onChange: (value: T) => void
    className?: string
}) {
    return (
        <div className={cn("flex flex-wrap gap-2 px-4 py-3", className)}>
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    aria-pressed={o.value === value}
                    onClick={() => {
                        if (o.value === value) return
                        haptic()
                        onChange(o.value)
                    }}
                    className={cn(
                        "press h-8 rounded-full px-3 text-[14px]",
                        o.value === value ? "bg-tint font-medium text-primary" : "bg-fill text-foreground"
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    )
}
