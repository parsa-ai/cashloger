import { create } from "zustand"

import { isSameDay, isSamePersianMonth } from "@/lib/utils"

interface DateStore {
    today: Date
    date: Date
    setDate: (date: Date) => void
    refreshToday: () => void
}

const today = new Date()

const useDateStore = create<DateStore>((set) => ({
    today,
    date: today,
    setDate: (date) => set({ date }),
    refreshToday: () => set((state) => {
        const now = new Date()
        if (isSameDay(state.today, now)) return state
        // انتخاب ماه جاری روز را دنبال می‌کند. ماه تاریخی انتخاب‌شده سر جایش می‌ماند.
        return { today: now, date: isSamePersianMonth(state.date, state.today) ? now : state.date }
    }),
}))

export default useDateStore
