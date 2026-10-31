import { create } from "zustand"
import { LogEntry, LogKind } from "@/lib/types"

// وضعیت شیت ثبت/ویرایش تراکنش که از چند صفحه باز می‌شود
interface UiStore {
    sheetOpen: boolean
    // نوع پیش‌فرض تراکنش جدید (همان تبی که کاربر الان نگاه می‌کند)
    addKind: LogKind
    editing: LogEntry | null
    // دستهٔ از پیش انتخاب‌شده برای تراکنش جدید (از چیپ‌های صفحهٔ اصلی)
    addCategory: string | null
    // با هر بار باز شدن عوض می‌شود تا فرم از نو ساخته شود
    sheetKey: number

    setAddKind: (kind: LogKind) => void
    // نوع داده‌شده، نوع پیش‌فرض بعدی هم می‌شود
    openAdd: (kind?: LogKind, category?: string) => void
    openEdit: (entry: LogEntry) => void
    setSheetOpen: (open: boolean) => void

    // شیت هدف پس‌انداز (از صفحهٔ اهداف یا با لمس تراکنش هدف)؛ بدون شناسه یعنی هدف جدید
    goalOpen: boolean
    goalId: string | null
    goalEditing: boolean
    goalKey: number
    openGoal: (id?: string) => void
    setGoalOpen: (open: boolean) => void
    setGoalEditing: (editing: boolean) => void

    // شیت صندوق (طلا، دلار، …)؛ بدون شناسه یعنی صندوق جدید
    boxOpen: boolean
    boxId: string | null
    boxEditing: boolean
    boxKey: number
    openBox: (id?: string) => void
    setBoxOpen: (open: boolean) => void
    setBoxEditing: (editing: boolean) => void
}

export const useUiStore = create<UiStore>((set, get) => ({
    sheetOpen: false,
    addKind: "cost",
    editing: null,
    addCategory: null,
    sheetKey: 0,

    setAddKind: (addKind) => set({ addKind }),
    openAdd: (kind, category) =>
        set({
            sheetOpen: true,
            editing: null,
            addCategory: category ?? null,
            sheetKey: get().sheetKey + 1,
            addKind: kind ?? get().addKind,
        }),
    openEdit: (entry) => set({ sheetOpen: true, editing: entry, sheetKey: get().sheetKey + 1 }),
    // موقع بستن، editing می‌ماند تا محتوای شیت تا آخر انیمیشن خروج عوض نشود
    setSheetOpen: (sheetOpen) => set({ sheetOpen }),

    goalOpen: false,
    goalId: null,
    goalEditing: false,
    goalKey: 0,
    openGoal: (id) => set({ goalOpen: true, goalId: id ?? null, goalEditing: !id, goalKey: get().goalKey + 1 }),
    setGoalOpen: (goalOpen) => set({ goalOpen }),
    setGoalEditing: (goalEditing) => set({ goalEditing }),

    boxOpen: false,
    boxId: null,
    boxEditing: false,
    boxKey: 0,
    openBox: (id) => set({ boxOpen: true, boxId: id ?? null, boxEditing: !id, boxKey: get().boxKey + 1 }),
    setBoxOpen: (boxOpen) => set({ boxOpen }),
    setBoxEditing: (boxEditing) => set({ boxEditing }),
}))
