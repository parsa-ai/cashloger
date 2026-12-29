"use client"

import { useState } from "react"
import Link from "next/link"
import { Check, Loader2 } from "lucide-react"
import { happy } from "blobatar/expression"

import { Button } from "@/components/ui/button"
import { UserBlob } from "@/components/web/Avatars"
import { ReminderPicker, applyReminders, pushStatusHint } from "@/components/web/Reminders"
import { useBlobName } from "@/components/web/ProfileProvider"
import { BASE_CATEGORIES, BaseCategory, MIN_ONBOARDING_CATEGORIES } from "@/lib/categories"
import { pushStatus } from "@/lib/push"
import { DEFAULT_REMINDERS } from "@/lib/reminders"
import { LogKind } from "@/lib/types"
import { cn, haptic } from "@/lib/utils"
import { useLogStore } from "@/store/useChartStore"
import { toast } from "@/store/useToastStore"

const keyOf = (c: BaseCategory) => `${c.kind}:${c.label}`

// کاربر تازه‌وارد (بدون هیچ دسته و تراکنشی) دسته‌هایش را انتخاب می‌کند، بعد ساعت یادآوری را؛
export function Onboarding() {
    const needed = useLogStore(
        (s) =>
            !!s.userId &&
            !s.isLoading &&
            !s.guestImport &&
            s.lastSyncedAt !== null &&
            s.categories.length === 0 &&
            s.entries.length === 0 &&
            s.queue.length === 0
    )
    const [step, setStep] = useState<"categories" | "reminders" | "done">("categories")

    // بعد از ساختن دسته‌ها «needed» دیگر برقرار نیست؛ مرحلهٔ یادآوری مستقل از آن می‌ماند
    if (step === "reminders") return <ReminderStep onDone={() => setStep("done")} />
    if (!needed || step === "done") return null
    return <CategoryOnboarding onDone={() => setStep("reminders")} />
}

function ReminderStep({ onDone }: { onDone: () => void }) {
    const blobName = useBlobName()
    const userId = useLogStore((s) => s.userId)
    const [times, setTimes] = useState(DEFAULT_REMINDERS)
    const [isSaving, setIsSaving] = useState(false)
    const [hint] = useState(() => pushStatusHint(pushStatus()))

    const finish = async () => {
        if (!userId || times.length === 0) return
        setIsSaving(true)
        try {
            const status = await applyReminders(userId, times)
            haptic([10, 40, 10])
            toast(status === "granted" ? "یادآوری روشن شد" : "ساعت‌ها ذخیره شد", "success")
            onDone()
        } catch {
            toast("ذخیره نشد؛ بعداً از صفحهٔ حساب روشنش کن", "error")
            onDone()
        }
    }

    return (
        <div className="fixed inset-0 z-[55] flex animate-page-in flex-col bg-background">
            <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-[calc(env(safe-area-inset-top)+32px)] pb-6">
                <div className="mx-auto max-w-md space-y-8">
                    <header className="flex flex-col items-center text-center">
                        <UserBlob name={blobName} size={80} expression={happy} />
                        <h1 className="mt-4 text-[24px] font-bold">کی یادت بندازیم؟</h1>
                        <p className="mt-1.5 text-[15px] leading-6 text-muted-foreground">
                            هر روز این ساعت‌ها یه اعلان می‌فرستیم که خرج و دخلت یادت نره.
                            <br />
                            از صفحهٔ حساب هم می‌تونی عوضشون کنی.
                        </p>
                    </header>
                    <ReminderPicker value={times} onChange={setTimes} />
                    {hint && <p className="px-1 text-[13px] leading-5 text-muted-foreground">{hint}</p>}
                </div>
            </div>

            <div className="space-y-1 border-t border-separator bg-background px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
                <div className="mx-auto max-w-md space-y-1">
                    <Button size="lg" className="w-full" disabled={isSaving || times.length === 0} onClick={finish}>
                        {isSaving ? <Loader2 className="animate-spin" /> : times.length ? "یادم بنداز" : "یه ساعت انتخاب کن"}
                    </Button>
                    <Button variant="plain" className="w-full text-muted-foreground" disabled={isSaving} onClick={onDone}>
                        فعلاً نه
                    </Button>
                </div>
            </div>
        </div>
    )
}

export function CategoryOnboarding({ onDone, showSignIn = false }: { onDone: () => void; showSignIn?: boolean }) {
    const blobName = useBlobName()
    const addCategory = useLogStore((s) => s.addCategory)
    const [selected, setSelected] = useState<Set<string>>(new Set())

    const selectedCategories = BASE_CATEGORIES.filter((c) => selected.has(keyOf(c)))
    const missing = (kind: LogKind) => Math.max(
        0,
        MIN_ONBOARDING_CATEGORIES[kind] - selectedCategories.filter((c) => c.kind === kind).length
    )
    const remaining = { cost: missing("cost"), income: missing("income") }
    const ready = remaining.cost === 0 && remaining.income === 0
    const fa = (count: number) => count.toLocaleString("fa-IR")
    const remainingLabel = [
        remaining.cost > 0 && `${fa(remaining.cost)} دستهٔ هزینه`,
        remaining.income > 0 && `${fa(remaining.income)} دستهٔ درآمد`,
    ].filter(Boolean).join(" و ")

    const toggle = (c: BaseCategory) => {
        haptic()
        const next = new Set(selected)
        if (next.has(keyOf(c))) next.delete(keyOf(c))
        else next.add(keyOf(c))
        setSelected(next)
    }

    const finish = () => {
        if (!ready) return
        for (const c of selectedCategories) {
            try {
                addCategory(c.kind, c.label, c.color)
            } catch {
                // تکراری؛ نادیده بگیر
            }
        }
        haptic([10, 40, 10])
        toast("دسته‌ها آماده‌اند", "success")
        onDone()
    }

    return (
        <div className="fixed inset-0 z-[55] flex animate-page-in flex-col bg-background">
            {showSignIn && (
                <div className="mx-auto flex w-full max-w-md justify-end px-2 pt-[calc(env(safe-area-inset-top)+8px)]">
                    <Button asChild variant="plain" className="text-muted-foreground">
                        <Link href="/login" prefetch={false}>حساب دارم، ورود</Link>
                    </Button>
                </div>
            )}
            <div className={cn(
                "no-scrollbar flex-1 overflow-y-auto px-4 pb-6",
                showSignIn ? "pt-3" : "pt-[calc(env(safe-area-inset-top)+32px)]"
            )}>
                <div className="mx-auto max-w-md space-y-8">
                    <header className="flex flex-col items-center text-center">
                        <UserBlob name={blobName} size={80} expression={happy} />
                        <h1 className="mt-4 text-[24px] font-bold">خوش اومدی!</h1>
                        <p className="mt-1.5 text-[15px] leading-6 text-muted-foreground">
                            دسته‌هایی که به کارت میاد رو انتخاب کن.
                            <br />
                            بعداً می‌تونی از بخش «دسته‌بندی‌ها» در تنظیمات یا تب «امکانات» دستهٔ شخصی اضافه کنی.
                        </p>
                    </header>

                    {(["cost", "income"] as const).map((kind) => (
                        <section key={kind}>
                            <div className="mb-2.5 flex items-center justify-between gap-2 px-1 text-[13px] text-muted-foreground">
                                <h2 className="font-medium">{kind === "cost" ? "هزینه‌ها" : "درآمدها"}</h2>
                                <p role="status" className="num flex items-center gap-1">
                                    {remaining[kind] > 0 ? `حداقل ${fa(remaining[kind])} مورد دیگه انتخاب کن.` : (
                                        <>
                                            <Check aria-hidden className="size-4 shrink-0 text-success" strokeWidth={2.5} />
                                            <span className="sr-only">حداقل انتخاب‌ها کامل شد. </span>
                                            می‌تونی بیشتر هم انتخاب کنی.
                                        </>
                                    )}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {BASE_CATEGORIES
                                    .filter((c) => c.kind === kind)
                                    .map((c) => {
                                        const on = selected.has(keyOf(c))
                                        return (
                                            <button
                                                key={c.label}
                                                type="button"
                                                aria-pressed={on}
                                                onClick={() => toggle(c)}
                                                className={cn(
                                                    "press flex h-10 items-center gap-2 rounded-full ps-3 pe-4 text-[15px] transition-colors duration-200",
                                                    on ? "bg-tint font-semibold text-primary" : "bg-card"
                                                )}
                                            >
                                                <span
                                                    className="grid size-5 place-items-center rounded-full text-white"
                                                    style={{ backgroundColor: c.color }}
                                                >
                                                    {on && <Check className="size-3 animate-pop" strokeWidth={3.5} />}
                                                </span>
                                                {c.label}
                                            </button>
                                        )
                                    })}
                            </div>
                        </section>
                    ))}
                </div>
            </div>

            <div className="border-t border-separator bg-background px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
                <div className="mx-auto max-w-md">
                    <Button size="lg" className="w-full" disabled={!ready} onClick={finish}>
                        {ready ? "شروع" : `${remainingLabel} دیگه انتخاب کن`}
                    </Button>
                </div>
            </div>
        </div>
    )
}
