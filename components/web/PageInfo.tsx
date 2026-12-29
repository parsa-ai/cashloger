"use client"

import { useRef } from "react"
import { Info } from "lucide-react"

import { Dialog, DialogBody, DialogContent, DialogDescription, DialogNav, DialogTrigger } from "@/components/ui/dialog"
import { ACCOUNT_PATH, BUDGETS_PATH, TOOLS_PATH } from "@/lib/nav"
import { haptic } from "@/lib/utils"

interface PageGuide {
    title: string
    description: string
    tips: readonly string[]
}

export const PAGE_GUIDES: Readonly<Record<string, PageGuide>> = {
    "/": {
        title: "خلاصه",
        description: "اینجا موجودی نقدی و خلاصهٔ دخل‌وخرج ماه رو می‌بینی.",
        tips: [
            "با فلش‌های بالای صفحه، ماه گزارش رو عوض کن.",
            "برای ثبت سریع، روی یکی از دسته‌ها بزن. برای دیدن ریز دسته‌ها، نمودار رو باز کن.",
            "از «بودجه ماهیانه» در نمای هزینه‌ها، مصرف هر دسته رو در ماه انتخاب‌شده ببین.",
        ],
    },
    "/logs": {
        title: "تراکنش‌ها",
        description: "تراکنش‌های ماهی که انتخاب کردی اینجا نمایش داده می‌شن.",
        tips: [
            "برای پیدا کردن یک تراکنش، اسم دسته، توضیح یا مبلغش رو جستجو کن.",
            "هزینه‌ها یا درآمدها رو جدا ببین و فهرست رو بر اساس روز یا دسته گروه‌بندی کن.",
            "روی یک تراکنش بزن تا جزئیاتش باز بشه. با دکمهٔ اکسل هم می‌تونی گزارش رو دانلود کنی.",
        ],
    },
    [TOOLS_PATH]: {
        title: "امکانات",
        description: "ابزارهای مدیریت دارایی، پس‌انداز و داده‌ها از این صفحه در دسترس‌اند.",
        tips: [
            "برای نگهداری طلا، ارز یا دارایی‌های دیگه، صندوق‌ها رو باز کن.",
            "برای تعیین مبلغ هدف و پیگیری پیشرفت، به اهداف پس‌انداز برو.",
            "دسته‌ها و بودجه‌ها رو مدیریت کن یا از تراکنش‌ها خروجی اکسل بگیر.",
        ],
    },
    [BUDGETS_PATH]: {
        title: "بودجه ماهیانه",
        description: "برای هر دستهٔ هزینه یک سقف ماهانه بذار و خرج ماه انتخاب‌شده رو ببین.",
        tips: [
            "از «افزودن سقف جدید» دسته و مبلغ سقف ماهانه رو انتخاب کن.",
            "برای دیدن جزئیات، ویرایش یا حذف سقف، روی کارت دسته بزن.",
            "در شروع هر ماه، مصرف از روی هزینه‌های همان ماه حساب می‌شه و سقف دسته ثابت می‌مونه.",
        ],
    },
    "/boxes": {
        title: "صندوق‌ها",
        description: "هر صندوق مقدار و سابقهٔ خرید و فروش یک دارایی، مثل طلا یا ارز، رو نگه می‌داره.",
        tips: [
            "با «صندوق جدید»، دارایی و واحد اندازه‌گیریش رو انتخاب کن.",
            "صندوق رو باز کن تا خرید یا فروش ثبت کنی و سابقه‌ش رو ببینی.",
            "ارزش صندوق‌ها بر اساس قیمت خرید حساب می‌شه.",
        ],
    },
    "/goals": {
        title: "اهداف پس‌انداز",
        description: "برای چیزی که می‌خوای براش پول کنار بذاری هدف بساز و پیشرفتش رو دنبال کن.",
        tips: [
            "با «هدف جدید»، اسم و مبلغ هدف رو مشخص کن. می‌تونی موعد هم بذاری.",
            "هدف رو باز کن تا پول نقد واریز کنی یا بخشی از دارایی یک صندوق رو بهش اختصاص بدی.",
            "از همین‌جا می‌تونی از پس‌اندازت برداشت کنی یا دارایی کنارگذاشته‌شده رو به صندوق برگردونی.",
        ],
    },
    "/categories": {
        title: "دسته‌بندی‌ها",
        description: "دسته‌ها مشخص می‌کنن تراکنش‌هات چطور در فهرست و گزارش‌ها گروه‌بندی بشن.",
        tips: [
            "برای مدیریت دسته‌ها، بین هزینه و درآمد جابه‌جا شو.",
            "با «دسته‌بندی جدید» یک دسته بساز یا روی دسته‌ای که داری بزن تا نام و رنگش رو عوض کنی.",
            "برای دسته‌های هزینه می‌تونی بودجهٔ ماهانه بذاری و مصرفش رو در خلاصه ببینی.",
        ],
    },
    [ACCOUNT_PATH]: {
        title: "پروفایل",
        description: "از اینجا می‌تونی حساب، تنظیمات و داده‌هات رو مدیریت کنی.",
        tips: [
            "ظاهر برنامه، واحد پول و ساعت یادآوری‌ها رو تنظیم کن.",
            "در بخش داده‌ها، وضعیت همگام‌سازی رو ببین یا از تراکنش‌ها خروجی اکسل بگیر.",
            "برای تغییر نام کاربری یا رمز عبور، از تنظیمات حساب استفاده کن.",
        ],
    },
}

export function PageInfoButton({ guide }: { guide: PageGuide }) {
    const contentRef = useRef<HTMLDivElement>(null)
    const title = `راهنمای ${guide.title}`

    return (
        <Dialog>
            <DialogTrigger asChild>
                <button
                    type="button"
                    aria-label={title}
                    onClick={() => haptic()}
                    className="press mx-auto flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-3 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                    <Info aria-hidden className="size-[15px]" />
                    راهنمای صفحه
                </button>
            </DialogTrigger>
            <DialogContent
                ref={contentRef}
                hasDescription
                onOpenAutoFocus={(event) => {
                    event.preventDefault()
                    contentRef.current?.focus({ preventScroll: true })
                }}
            >
                <DialogNav title={title} />
                <DialogBody className="space-y-4 px-5 pb-6 text-[15px] leading-7">
                    <DialogDescription className="text-[15px] leading-7">{guide.description}</DialogDescription>
                    <ul className="list-disc space-y-2 ps-5 marker:text-primary">
                        {guide.tips.map((tip) => <li key={tip}>{tip}</li>)}
                    </ul>
                </DialogBody>
            </DialogContent>
        </Dialog>
    )
}
