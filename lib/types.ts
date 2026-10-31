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
    // سهم صندوق‌ها (طلا، دلار، …) در این هدف، به واحد خود صندوق
    holdings: GoalHolding[];
}

export interface GoalHolding {
    box_id: string;
    amount: number;
}

// دارایی به واحدی غیر از تومان (گرم طلا، دلار، بیت‌کوین، …)
export interface Box {
    id: string;
    label: string;
    // واحد مقدار، مثل «گرم» یا «دلار»
    unit: string;
    // مقدار فعلی به همان واحد
    amount: number;
    // قیمت هر واحد به تومان؛ null یعنی قیمت ندارد و ارزشش حساب نمی‌شود
    price: number | null;
    color: string;
}

export interface ChartItem {
    id: string;
    category: string;
    visitors: number;
    fill: string;
}
