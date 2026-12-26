import { createClient, createSessionClient } from "@/lib/supabase/client";
import { suggestColor } from "@/lib/palette";
import {
  applyOp,
  clearSnapshot,
  createGuestSignInToken,
  enqueue,
  entryToRow,
  fetchRemote,
  finishGuestImport,
  getGuestImportState,
  GUEST_ID,
  loadSnapshot,
  LocalData,
  Op,
  runOp,
  sameData,
  saveSnapshot,
  startGuestImport,
  uploadGuestData,
  accountSession,
} from "@/lib/sync";
import { formatIn, getUnit, roundQty } from "@/lib/boxes";
import { Box, BoxEntry, Category, Goal, LogEntry, LogKind, YearlyLog } from "@/lib/types";
import { getPersianYearMonth } from "@/lib/utils";
import { toast, useToastStore } from "@/store/useToastStore";
import { useUiStore } from "@/store/useUiStore";
import { create } from "zustand";

interface LogStore {
  userId: string | null;
  entries: LogEntry[];
  logs: YearlyLog[];
  categories: Category[];
  goals: Goal[];
  boxes: Box[];
  boxEntries: BoxEntry[];
  queue: Op[];

  isLoading: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  guestImport: "available" | "pending" | "failed" | null;

  init: (userId: string, online: boolean) => void;
  sync: () => Promise<void>;
  setOnline: (online: boolean) => void;
  prepareGuestSignIn: () => string | null;
  importGuest: () => void;
  // signOut: داده‌های محلی این کاربر هم پاک شود
  reset: (clearLocal?: boolean) => void;

  // شناسهٔ تراکنش جدید را برمی‌گرداند (برای «برگرداندن»)
  addLog: (entry: Omit<LogEntry, "id">) => string;
  updateLog: (entry: LogEntry) => void;
  removeLog: (id: string) => void;

  addCategory: (kind: LogKind, label: string, color?: string, budget?: number | null) => void;
  updateCategory: (id: string, changes: Partial<Pick<Category, "label" | "color" | "budget">>) => void;
  removeCategory: (id: string) => void;

  addGoal: (goal: Omit<Goal, "id" | "color" | "holdings"> & { color?: string }) => void;
  updateGoal: (id: string, changes: Partial<Omit<Goal, "id">>) => void;
  removeGoal: (id: string) => void;
  // مقدار این صندوق در هدف را تنظیم می‌کند؛ صفر یعنی برداشتن آن از هدف
  setGoalHolding: (goalId: string, boxId: string, amount: number) => void;

  // شناسهٔ صندوق جدید را برمی‌گرداند
  // با مقدار اولیه، یک خرید هم ثبت می‌شود
  addBox: (
    box: Omit<Box, "id" | "color"> & { color?: string },
    initial?: { amount: number; price: number | null }
  ) => string;
  updateBox: (id: string, changes: Partial<Pick<Box, "label" | "unit" | "color">>) => void;
  // خرید یا فروش؛ شناسه را برمی‌گرداند (برای «برگرداندن»)
  addBoxEntry: (entry: Omit<BoxEntry, "id" | "occurred_at"> & { occurred_at?: string }) => string;
  // برای «برگرداندن» حذف
  restoreBoxEntry: (entry: BoxEntry) => void;
  removeBoxEntry: (id: string) => void;
  // سهمش در اهداف هم برداشته می‌شود
  removeBox: (id: string) => void;
}

// گروه‌بندی تراکنش‌ها بر اساس سال و ماه شمسی
function groupByMonth(entries: LogEntry[]): YearlyLog[] {
  const logs: YearlyLog[] = [];
  const sorted = [...entries].sort((a, b) => a.date.getTime() - b.date.getTime());

  for (const entry of sorted) {
    const { year, month } = getPersianYearMonth(entry.date);
    let yearData = logs.find((y) => y.year === year);
    if (!yearData) {
      yearData = { year, months: [] };
      logs.push(yearData);
    }
    let monthData = yearData.months.find((m) => m.month === month);
    if (!monthData) {
      monthData = { month, entries: [] };
      yearData.months.push(monthData);
    }
    monthData.entries.push(entry);
  }
  return logs;
}

function assertUniqueLabel(categories: Category[], kind: LogKind, label: string, exceptId?: string) {
  if (categories.some((c) => c.kind === kind && c.label === label && c.id !== exceptId)) {
    throw new Error("این دسته‌بندی از قبل وجود دارد");
  }
}

const emptyState = {
  userId: null,
  entries: [],
  logs: [],
  categories: [],
  goals: [],
  boxes: [],
  boxEntries: [],
  queue: [],
  isLoading: false,
  isSyncing: false,
  lastSyncedAt: null,
  guestImport: null,
};

export const useLogStore = create<LogStore>()((set, get) => {
  const supabase = createClient();
  let generation = 0;
  let guestStorageWarned = false;

  const setData = (data: LocalData) =>
    set({
      entries: data.entries,
      categories: data.categories,
      goals: data.goals,
      boxes: data.boxes,
      boxEntries: data.boxEntries,
      logs: groupByMonth(data.entries),
    });

  const persist = () => {
    const { userId, entries, categories, goals, boxes, boxEntries, queue, lastSyncedAt } = get();
    if (!userId) return false;
    const saved = saveSnapshot(userId, { entries, categories, goals, boxes, boxEntries, queue, lastSyncedAt });
    if (userId === GUEST_ID) {
      if (!saved && !guestStorageWarned) toast("ذخیره روی دستگاه ممکن نیست. با بستن برنامه اطلاعات از دست می‌ره.", "error");
      guestStorageWarned = !saved;
    }
    return saved;
  };

  // تغییر محلی + صف برای ارسال به سرور
  const commit = (op: Op) => {
    const { userId, entries, categories, goals, boxes, boxEntries, queue } = get();
    if (!userId) return;
    setData(applyOp({ entries, categories, goals, boxes, boxEntries }, op));
    if (userId === GUEST_ID) {
      persist();
      return;
    }
    set({ queue: enqueue(queue, op) });
    persist();
    if (get().isOnline) void get().sync();
  };

  const newOpId = () => crypto.randomUUID();

  // پیام «دوباره وارد شو» فقط یک بار، نه با هر تلاش دوباره
  let sessionWarned = false;

  // خرید/فروش صندوق و تراکنشش (خرید = هزینه، فروش = درآمد به مبلغ مقدار × قیمت). اول خود خرید/فروش
  // فرستاده می‌شود چون تراکنش به آن اشاره می‌کند
  const commitBoxEntry = (entry: BoxEntry) => {
    commit({ opId: newOpId(), type: "boxtx.upsert", row: entry });
    const value = entry.price ? Math.round(entry.amount * entry.price) : 0;
    if (value <= 0) return;
    const box = get().boxes.find((b) => b.id === entry.box_id);
    const unit = getUnit(box?.unit ?? "piece");
    commit({
      opId: newOpId(),
      type: "tx.upsert",
      row: entryToRow({
        id: crypto.randomUUID(),
        key: null,
        goal: null,
        boxEntry: entry.id,
        visitors: value,
        date: new Date(entry.occurred_at),
        description: `${formatIn(entry.amount, unit)} ${unit.label}`,
        mode: entry.kind === "buy" ? "decrease" : "increase",
      }),
    });
  };

  return {
    ...emptyState,
    // سرور همیشه «آنلاین» رندر می‌کند؛ وضعیت واقعی بعد از mount در DataLoader خوانده می‌شود تا hydration یکی باشد
    isOnline: true,
    // تا init اجرا نشده اسکلت نشان داده شود (همان چیزی که سرور رندر می‌کند)، نه حالت خالی
    isLoading: true,

    init: (userId, online) => {
      if (get().userId === userId) {
        get().setOnline(online);
        return;
      }

      generation++;
      sessionWarned = false;
      guestStorageWarned = false;
      useToastStore.setState({ toasts: [] });
      useUiStore.setState(useUiStore.getInitialState());
      const snapshot = loadSnapshot(userId);
      const isGuest = userId === GUEST_ID;
      const entries = snapshot?.entries ?? [];
      set({
        ...emptyState,
        userId,
        entries,
        logs: groupByMonth(entries),
        categories: snapshot?.categories ?? [],
        goals: snapshot?.goals ?? [],
        boxes: snapshot?.boxes ?? [],
        boxEntries: snapshot?.boxEntries ?? [],
        queue: snapshot?.queue ?? [],
        lastSyncedAt: snapshot?.lastSyncedAt ?? null,
        isOnline: online,
        isLoading: !isGuest && online && !snapshot,
        guestImport: getGuestImportState(userId),
      });
      if (!isGuest && online) void get().sync();
    },

    sync: async () => {
      const { userId, isSyncing } = get();
      if (!userId || userId === GUEST_ID || isSyncing || !navigator.onLine) return;
      const syncGeneration = generation;
      const isCurrent = () => generation === syncGeneration && get().userId === userId;
      set({ isSyncing: true });

      try {
        // بدون نشست، نوشتن رد می‌شود و خواندن لیست خالی برمی‌گرداند که داده‌های محلی را پاک می‌کند؛
        // صف دست‌نخورده می‌ماند تا کاربر دوباره وارد شود
        const session = await accountSession(supabase, userId);
        if (!isCurrent()) return;
        if (!session) {
          if (get().queue.length > 0 && !sessionWarned) {
            sessionWarned = true;
            toast("برای ارسال تغییرات، دوباره وارد حسابت شو", "error");
          }
          return;
        }
        sessionWarned = false;
        const accountClient = createSessionClient(session);

        // ۱) ارسال صف به ترتیب
        while (get().queue.length > 0) {
          const op = get().queue[0];
          const result = await runOp(accountClient, userId, op);
          if (!isCurrent()) return;

          // در صف می‌ماند؛ DataLoader بعداً دوباره تلاش می‌کند
          if (!result.ok && result.retry) {
            if (result.network) set({ isOnline: false });
            return;
          }
          if (!result.ok) {
            toast(result.message, "error");
          }
          set({ queue: get().queue.filter((o) => o.opId !== op.opId) });
          persist();
        }

        // ۲) دریافت آخرین نسخه از سرور و بازپخش تغییراتی که در این فاصله در صف آمده‌اند
        const remote = await fetchRemote(accountClient, userId);
        if (!isCurrent()) return;

        if (!remote.ok) {
          if (remote.network) set({ isOnline: false });
          else toast(remote.message, "error");
          return;
        }

        let data = remote.data;
        if (get().guestImport === "pending") {
          const guest = loadSnapshot(GUEST_ID);
          if (!guest || getGuestImportState(userId) !== "pending") {
            set({ guestImport: null });
          } else {
            const result = await uploadGuestData(accountClient, userId, guest, data, () =>
              isCurrent() && getGuestImportState(userId) === "pending"
            );
            if (!isCurrent()) return;
            if (result?.ok) {
              data = result.data;
              if (finishGuestImport(userId, guest.version)) toast("اطلاعات مهمان به حسابت منتقل شد", "success");
              set({ guestImport: getGuestImportState(userId) });
            } else if (result && !result.retry) {
              set({ guestImport: "failed" });
              toast("انتقال اطلاعات کامل نشد. دوباره تلاش کن.", "error");
            }
          }
        }

        const next = get().queue.reduce(applyOp, data);
        const { entries, categories, goals, boxes, boxEntries } = get();
        if (!sameData(next, { entries, categories, goals, boxes, boxEntries })) setData(next);
        set({ isOnline: navigator.onLine, lastSyncedAt: Date.now() });
        persist();
      } finally {
        if (isCurrent()) set({ isSyncing: false, isLoading: false });
      }

      // اگر حین ارسال، تغییر جدیدی در صف آمد دوباره بفرست
      if (isCurrent() && get().queue.length > 0 && get().isOnline) void get().sync();
    },

    setOnline: (online) => {
      set({ isOnline: online });
      if (online) void get().sync();
    },

    prepareGuestSignIn: () => get().userId === GUEST_ID && persist() ? createGuestSignInToken() : null,

    importGuest: () => {
      const { userId } = get();
      if (!userId || !startGuestImport(userId)) return;
      set({ guestImport: "pending" });
      void get().sync();
    },

    reset: (clearLocal = false) => {
      const userId = get().userId;
      if (clearLocal && userId && userId !== GUEST_ID) clearSnapshot(userId);
      generation++;
      sessionWarned = false;
      useToastStore.setState({ toasts: [] });
      useUiStore.setState(useUiStore.getInitialState());
      set({ ...emptyState });
    },

    addLog: (entry) => {
      const id = crypto.randomUUID();
      commit({ opId: newOpId(), type: "tx.upsert", row: entryToRow({ ...entry, id }) });
      return id;
    },

    updateLog: (entry) => {
      commit({ opId: newOpId(), type: "tx.upsert", row: entryToRow(entry) });
    },

    removeLog: (id) => {
      commit({ opId: newOpId(), type: "tx.delete", id });
    },

    addCategory: (kind, label, color, budget) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const { categories } = get();
      assertUniqueLabel(categories, kind, trimmed);

      commit({
        opId: newOpId(),
        type: "cat.upsert",
        row: {
          id: crypto.randomUUID(),
          kind,
          label: trimmed,
          color: color ?? suggestColor(categories.filter((c) => c.kind === kind).map((c) => c.color)),
          budget: kind === "cost" ? budget || null : null,
        },
      });
    },

    updateCategory: (id, changes) => {
      const { categories } = get();
      const current = categories.find((c) => c.id === id);
      if (!current) return;

      const label = changes.label?.trim() || current.label;
      assertUniqueLabel(categories, current.kind, label, id);

      const budget = current.kind === "cost" ? (changes.budget !== undefined ? changes.budget : current.budget) || null : null;
      commit({ opId: newOpId(), type: "cat.upsert", row: { ...current, ...changes, label, budget } });
    },

    removeCategory: (id) => {
      commit({ opId: newOpId(), type: "cat.delete", id });
    },

    addGoal: ({ color, ...goal }) => {
      const label = goal.label.trim();
      if (!label) return;
      commit({
        opId: newOpId(),
        type: "goal.upsert",
        row: {
          ...goal,
          id: crypto.randomUUID(),
          label,
          holdings: [],
          saved: Math.max(0, goal.saved),
          color: color ?? suggestColor(get().goals.map((g) => g.color)),
        },
      });
    },

    updateGoal: (id, changes) => {
      const current = get().goals.find((g) => g.id === id);
      if (!current) return;
      const label = changes.label?.trim() || current.label;
      const saved = Math.max(0, changes.saved ?? current.saved);
      commit({ opId: newOpId(), type: "goal.upsert", row: { ...current, ...changes, label, saved } });
    },

    removeGoal: (id) => {
      commit({ opId: newOpId(), type: "goal.delete", id });
    },

    setGoalHolding: (goalId, boxId, amount) => {
      const current = get().goals.find((g) => g.id === goalId);
      if (!current) return;
      const value = roundQty(Math.max(0, amount));
      const exists = current.holdings.some((h) => h.box_id === boxId);
      const holdings =
        value <= 0
          ? current.holdings.filter((h) => h.box_id !== boxId)
          : exists
            ? current.holdings.map((h) => (h.box_id === boxId ? { ...h, amount: value } : h))
            : [...current.holdings, { box_id: boxId, amount: value }];
      commit({ opId: newOpId(), type: "goal.upsert", row: { ...current, holdings } });
    },

    addBox: ({ color, ...box }, initial) => {
      const id = crypto.randomUUID();
      commit({
        opId: newOpId(),
        type: "box.upsert",
        row: {
          id,
          label: box.label.trim(),
          unit: box.unit,
          color: color ?? suggestColor(get().boxes.map((b) => b.color)),
        },
      });
      if (initial && initial.amount > 0) {
        get().addBoxEntry({ box_id: id, kind: "buy", amount: initial.amount, price: initial.price });
      }
      return id;
    },

    updateBox: (id, changes) => {
      const current = get().boxes.find((b) => b.id === id);
      if (!current) return;
      const label = changes.label?.trim() || current.label;
      commit({ opId: newOpId(), type: "box.upsert", row: { ...current, ...changes, label } });
    },

    addBoxEntry: (entry) => {
      const id = crypto.randomUUID();
      commitBoxEntry({
        ...entry,
        id,
        amount: roundQty(entry.amount),
        price: entry.price || null,
        occurred_at: entry.occurred_at ?? new Date().toISOString(),
      });
      return id;
    },

    restoreBoxEntry: (entry) => {
      commitBoxEntry(entry);
    },

    removeBoxEntry: (id) => {
      commit({ opId: newOpId(), type: "boxtx.delete", id });
    },

    removeBox: (id) => {
      // اول سهمش از اهداف برداشته شود تا هدفی به صندوق حذف‌شده اشاره نکند
      for (const goal of get().goals) {
        if (goal.holdings.some((h) => h.box_id === id)) get().setGoalHolding(goal.id, id, 0);
      }
      commit({ opId: newOpId(), type: "box.delete", id });
    },
  };
});

export const usePendingCount = () => useLogStore((s) => s.queue.length);
