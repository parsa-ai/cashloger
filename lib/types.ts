export type LogKind = "cost" | "income";

export interface LogEntry {
    id : string;
    // category id, null when its category was deleted
    key: string | null;
    date: Date;
    visitors: number;
    description?: string;
    mode: "increase" | "decrease";
    // واریز به هدف پس‌انداز (decrease) یا برداشت از آن (increase)؛ این‌ها دسته ندارند
    goal?: string | null;
    // خرید (decrease) یا فروش (increase) صندوق؛ شناسهٔ همان خرید/فروش در BoxEntry. این‌ها هم دسته ندارند
    boxEntry?: string | null;
}
export interface MonthlyLog {
    month: string;
    entries: LogEntry[];
}

export interface YearlyLog {
    year: string;
    months: MonthlyLog[];
}

export interface Category {
    id: string;
    kind: LogKind;
    label: string;
    color: string;
    // بودجهٔ ماهانه (فقط دسته‌های هزینه)؛ null یعنی بدون بودجه
    budget?: number | null;
}

export interface Goal {
    id: string;
    label: string;
    target: number;
    // مبلغی که پیش از ثبت هدف کنار گذاشته شده بود؛ بقیه از تراکنش‌های هدف جمع می‌شود
    saved: number;
    color: string;
    // تاریخ میلادی به شکل YYYY-MM-DD؛ null یعنی بدون موعد
    deadline: string | null;
    // سهم صندوق‌ها (طلا، دلار، …) در این هدف، به واحد پایهٔ صندوق
    holdings: GoalHolding[];
}

export interface GoalHolding {
    box_id: string;
    amount: number;
}

// دارایی به واحدی غیر از تومان (گرم طلا، دلار، بیت‌کوین، …)؛ مقدار و بها از خرید و فروش‌هایش می‌آید
export interface Box {
    id: string;
    label: string;
    // شناسهٔ واحد نمایش از UNITS در lib/boxes.ts (gram، mithqal، dollar، cent، …)
    unit: string;
    color: string;
}

// خرید یا فروش یک صندوق با قیمت همان روز
export interface BoxEntry {
    id: string;
    box_id: string;
    kind: "buy" | "sell";
    // به واحد پایهٔ خانوادهٔ واحد (گرم، دلار، …)
    amount: number;
    // قیمت هر واحد پایه به تومان در آن روز؛ برای فروش اختیاری
    price: number | null;
    // ISO
    occurred_at: string;
}

export interface ChartItem {
    id: string;
    category: string;
    visitors: number;
    fill: string;
}
