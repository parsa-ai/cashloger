"use client"

import { useState } from "react"
import { ChevronLeft, FileSpreadsheet, PiggyBank, Tags, Vault, Wallet, type LucideIcon } from "lucide-react"

import { ExportSheet } from "@/components/web/ExportSheet"
import { Group, IconTile, Row } from "@/components/web/Group"
import { NavLink } from "@/components/web/NavLink"
import { useViewActive } from "@/components/web/ViewActive"
import { BUDGETS_PATH } from "@/lib/nav"
import { haptic } from "@/lib/utils"
import { useGoalTotals } from "@/store/selectors"
import { useLogStore } from "@/store/useChartStore"

function ToolCard({ href, icon: Icon, title, subtitle }: {
    href: string
    icon: LucideIcon
    title: string
    subtitle: string
}) {
    return (
        <NavLink
            href={href}
            onClick={() => haptic()}
            className="press-scale flex min-w-0 flex-col gap-5 rounded-xl bg-card p-4 text-start focus-visible:outline-2 focus-visible:outline-primary/60"
        >
            <span className="flex items-center justify-between gap-2">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-primary">
                    <Icon aria-hidden className="size-6" strokeWidth={1.8} />
                </span>
                <ChevronLeft aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </span>
            <span>
                <span className="block text-[16px] font-semibold">{title}</span>
                <span className="num mt-1 block text-[13px] leading-5 text-muted-foreground">{subtitle}</span>
            </span>
        </NavLink>
    )
}

function ExportRow() {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Row
                leading={<IconTile color="oklch(0.62 0.17 150)"><FileSpreadsheet aria-hidden /></IconTile>}
                title="خروجی اکسل"
                subtitle="دانلود گزارش تراکنش‌ها"
                onClick={() => {
                    haptic()
                    setOpen(true)
                }}
                chevron
            />
            <ExportSheet open={open} onOpenChange={setOpen} />
        </>
    )
}

export function ToolsView() {
    const active = useViewActive()
    const goals = useLogStore((s) => s.goals)
    const totals = useGoalTotals()
    const target = goals.reduce((sum, goal) => sum + goal.target, 0)
    const saved = goals.reduce((sum, goal) => sum + Math.min(totals.get(goal.id)?.total ?? 0, goal.target), 0)
    const goalSubtitle = target > 0
        ? `${goals.length.toLocaleString("fa-IR")} هدف · ${Math.floor((saved / target) * 100).toLocaleString("fa-IR")}٪ پیشرفت`
        : "تعیین هدف و پیگیری پیشرفت"

    return (
        <div className="space-y-6 pt-2">
            <section aria-label="دارایی و پس‌انداز" className="grid grid-cols-2 gap-3">
                <ToolCard href="/boxes" icon={Vault} title="صندوق‌ها" subtitle="طلا، ارز و دارایی‌ها" />
                <ToolCard href="/goals" icon={PiggyBank} title="اهداف پس‌انداز" subtitle={goalSubtitle} />
            </section>

            <Group>
                <Row
                    href={BUDGETS_PATH}
                    leading={<IconTile color="var(--primary)"><Wallet aria-hidden /></IconTile>}
                    title="بودجه ماهیانه"
                    subtitle="سقف ماهانه و خرج هر دسته"
                />
                <Row
                    href="/categories"
                    leading={<IconTile color="oklch(0.6 0.2 295)"><Tags aria-hidden /></IconTile>}
                    title="دسته‌بندی‌ها"
                    subtitle="مدیریت دسته‌های درآمد و هزینه"
                />
                {active && <ExportRow />}
            </Group>
        </div>
    )
}
