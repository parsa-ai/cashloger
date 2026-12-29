// موتور همگام‌سازی آفلاین: هر تغییر اول روی دستگاه اعمال و در صف ذخیره می‌شود،
// بعد هر وقت اینترنت بود به ترتیب به دیتابیس فرستاده می‌شود.

import type { Session, SupabaseClient } from "@supabase/supabase-js"
import { normalizeColor } from "@/lib/palette"
import { Box, BoxEntry, Category, Goal, LogEntry, LogKind } from "@/lib/types"

export interface TransactionRow {
    id: string
    category_id: string | null
    goal_id: string | null
    box_entry_id?: string | null
    kind: LogKind
    amount: number
    description: string | null
    occurred_at: string
}

export type CategoryRow = Category

export type Op = { opId: string } & (
    | { type: "tx.upsert"; row: TransactionRow }
    | { type: "tx.delete"; id: string }
    | { type: "cat.upsert"; row: CategoryRow }
    | { type: "cat.delete"; id: string }
    | { type: "goal.upsert"; row: Goal }
    | { type: "goal.delete"; id: string }
    | { type: "box.upsert"; row: Box }
    | { type: "box.delete"; id: string }
    | { type: "boxtx.upsert"; row: BoxEntry }
    | { type: "boxtx.delete"; id: string }
)

export interface LocalData {
    entries: LogEntry[]
    categories: Category[]
    goals: Goal[]
    boxes: Box[]
    boxEntries: BoxEntry[]
}

export const TRANSACTION_COLUMNS = "id, category_id, goal_id, box_entry_id, kind, amount, description, occurred_at"
export const CATEGORY_COLUMNS = "id, kind, label, color, budget"
export const GOAL_COLUMNS = "id, label, target, saved, color, deadline, holdings"
export const BOX_COLUMNS = "id, label, unit, color"
export const BOX_ENTRY_COLUMNS = "id, box_id, kind, amount, price, occurred_at"

// numeric در Postgres به شکل رشته برمی‌گردد
export function normalizeGoal(g: Goal): Goal {
    return {
        ...g,
        target: Number(g.target),
        saved: Number(g.saved),
        color: normalizeColor(g.color),
        holdings: (Array.isArray(g.holdings) ? g.holdings : [])
            .map((h) => ({ box_id: h.box_id, amount: Number(h.amount) }))
            .filter((h) => h.box_id && h.amount > 0),
    }
}

export function normalizeBox(b: Box): Box {
    return { id: b.id, label: b.label, unit: b.unit, color: normalizeColor(b.color) }
}

export function normalizeBoxEntry(e: BoxEntry): BoxEntry {
    return {
        ...e,
        amount: Number(e.amount),
        price: e.price == null ? null : Number(e.price),
        // تاریخ سرور و محلی یک شکل باشند تا مقایسه و مرتب‌سازی درست کار کند
        occurred_at: new Date(e.occurred_at).toISOString(),
    }
}

export function rowToEntry(row: TransactionRow): LogEntry {
    return {
        id: row.id,
        key: row.category_id,
        goal: row.goal_id ?? null,
        boxEntry: row.box_entry_id ?? null,
        date: new Date(row.occurred_at),
        visitors: Number(row.amount),
        description: row.description || undefined,
        mode: row.kind === "income" ? "increase" : "decrease",
    }
}

export function entryToRow(entry: LogEntry): TransactionRow {
    return {
        id: entry.id,
        category_id: entry.goal || entry.boxEntry ? null : entry.key,
        goal_id: entry.goal ?? null,
        box_entry_id: entry.boxEntry ?? null,
        kind: entry.mode === "increase" ? "income" : "cost",
        amount: entry.visitors,
        description: entry.description || null,
        occurred_at: entry.date.toISOString(),
    }
}

function opTarget(op: Op) {
    const table = op.type.split(".")[0]
    const id = "row" in op ? op.row.id : op.id
    return `${table}:${id}`
}

// عملیات جدید جای upsert قبلیِ ارسال‌نشده روی همان ردیف را می‌گیرد.
// جایگزینی در همان جای صف انجام می‌شود تا ترتیب حفظ شود (مثلاً دسته‌بندی قبل از تراکنشی که از آن استفاده می‌کند ساخته شود).
// اولین عضو صف ممکن است همین الان در حال ارسال باشد، پس به آن دست نمی‌زنیم.
export function enqueue(queue: Op[], op: Op): Op[] {
    const target = opTarget(op)
    const index = queue.findIndex((o, i) => i > 0 && opTarget(o) === target && o.type.endsWith(".upsert"))
    if (index === -1) return [...queue, op]
    if (op.type.endsWith(".upsert")) return queue.map((o, i) => (i === index ? op : o))
    return [...queue.filter((o, i) => i === 0 || opTarget(o) !== target || !o.type.endsWith(".upsert")), op]
}

// برای جلوگیری از رندر و انیمیشن دوباره وقتی داده‌های سرور با داده‌های فعلی فرقی ندارد
export function sameData(a: LocalData, b: LocalData) {
    if (
        a.entries.length !== b.entries.length ||
        a.categories.length !== b.categories.length ||
        a.goals.length !== b.goals.length ||
        a.boxes.length !== b.boxes.length ||
        a.boxEntries.length !== b.boxEntries.length
    )
        return false
    const entryKey = (e: LogEntry) =>
        `${e.id}|${e.key}|${e.goal ?? ""}|${e.boxEntry ?? ""}|${e.date.getTime()}|${e.visitors}|${e.description ?? ""}|${e.mode}`
    const categoryKey = (c: Category) => `${c.id}|${c.kind}|${c.label}|${c.color}|${c.budget ?? ""}`
    const holdingsKey = (g: Goal) => (g.holdings ?? []).map((h) => `${h.box_id}:${h.amount}`).join(",")
    const goalKey = (g: Goal) =>
        `${g.id}|${g.label}|${g.target}|${g.saved}|${g.color}|${g.deadline ?? ""}|${holdingsKey(g)}`
    const boxKey = (x: Box) => `${x.id}|${x.label}|${x.unit}|${x.color}`
    const boxEntryKey = (x: BoxEntry) => `${x.id}|${x.box_id}|${x.kind}|${x.amount}|${x.price ?? ""}|${x.occurred_at}`
    return (
        a.entries.every((e, i) => entryKey(e) === entryKey(b.entries[i])) &&
        a.categories.every((c, i) => categoryKey(c) === categoryKey(b.categories[i])) &&
        a.goals.every((g, i) => goalKey(g) === goalKey(b.goals[i])) &&
        a.boxes.every((x, i) => boxKey(x) === boxKey(b.boxes[i])) &&
        a.boxEntries.every((x, i) => boxEntryKey(x) === boxEntryKey(b.boxEntries[i]))
    )
}

// اعمال یک عملیات روی داده‌های محلی (برای تغییر خوش‌بینانه و بازپخش صف بعد از دریافت از سرور)
export function applyOp(data: LocalData, op: Op): LocalData {
    switch (op.type) {
        case "tx.upsert": {
            const entry = rowToEntry(op.row)
            const exists = data.entries.some((e) => e.id === entry.id)
            return {
                ...data,
                entries: exists
                    ? data.entries.map((e) => (e.id === entry.id ? entry : e))
                    : [...data.entries, entry],
            }
        }
        case "tx.delete":
            return { ...data, entries: data.entries.filter((e) => e.id !== op.id) }
        case "cat.upsert": {
            const exists = data.categories.some((c) => c.id === op.row.id)
            return {
                ...data,
                categories: exists
                    ? data.categories.map((c) => (c.id === op.row.id ? op.row : c))
                    : [...data.categories, op.row],
            }
        }
        case "cat.delete":
            return {
                ...data,
                categories: data.categories.filter((c) => c.id !== op.id),
                entries: data.entries.map((e) => (e.key === op.id ? { ...e, key: null } : e)),
            }
        case "goal.upsert": {
            // عملیات‌های صف قدیمی holdings نداشتند
            const row = { ...op.row, holdings: op.row.holdings ?? [] }
            const exists = data.goals.some((g) => g.id === row.id)
            return {
                ...data,
                goals: exists ? data.goals.map((g) => (g.id === row.id ? row : g)) : [...data.goals, row],
            }
        }
        // تراکنش‌های هدف هم با آن حذف می‌شوند و پولش به موجودی برمی‌گردد
        case "goal.delete":
            return {
                ...data,
                goals: data.goals.filter((g) => g.id !== op.id),
                entries: data.entries.filter((e) => e.goal !== op.id),
            }
        case "box.upsert": {
            const exists = data.boxes.some((b) => b.id === op.row.id)
            return {
                ...data,
                boxes: exists ? data.boxes.map((b) => (b.id === op.row.id ? op.row : b)) : [...data.boxes, op.row],
            }
        }
        // خرید و فروش‌ها و تراکنش‌هایشان هم حذف می‌شوند؛ سهمش در اهداف را store جداگانه (با goal.upsert) برمی‌دارد
        case "box.delete": {
            const removed = new Set(data.boxEntries.filter((e) => e.box_id === op.id).map((e) => e.id))
            return {
                ...data,
                boxes: data.boxes.filter((b) => b.id !== op.id),
                boxEntries: data.boxEntries.filter((e) => e.box_id !== op.id),
                entries: data.entries.filter((e) => !e.boxEntry || !removed.has(e.boxEntry)),
            }
        }
        case "boxtx.upsert": {
            const exists = data.boxEntries.some((e) => e.id === op.row.id)
            return {
                ...data,
                boxEntries: exists
                    ? data.boxEntries.map((e) => (e.id === op.row.id ? op.row : e))
                    : [...data.boxEntries, op.row],
            }
        }
        // تراکنشش هم حذف می‌شود (در دیتابیس با on delete cascade)
        case "boxtx.delete":
            return {
                ...data,
                boxEntries: data.boxEntries.filter((e) => e.id !== op.id),
                entries: data.entries.filter((e) => e.boxEntry !== op.id),
            }
    }
}

interface RemoteError {
    message: string
    code?: string
}

export function isNetworkError(error: RemoteError | null, status?: number) {
    if (!error) return false
    if (typeof navigator !== "undefined" && !navigator.onLine) return true
    if (status === 0) return true
    return /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(error.message)
}

export type OpResult =
    | { ok: true }
    // نرسید یا الان قبول نشد (اینترنت، خطای موقت سرور، نشست)؛ در صف می‌ماند و بعداً دوباره فرستاده می‌شود
    | { ok: false; retry: true; network: boolean }
    // سرور خود داده را رد کرد؛ فرستادن دوباره فایده ندارد
    | { ok: false; retry: false; message: string }

// خطای سرور، محدودیت تعداد درخواست یا توکن منقضی؛ مشکل از داده نیست
function isTemporary(error: RemoteError, status: number) {
    return status >= 500 || status === 401 || status === 408 || status === 429 || /^PGRST30/.test(error.code ?? "")
}

function toResult(error: RemoteError | null, status: number): OpResult {
    if (!error) return { ok: true }
    if (isNetworkError(error, status)) return { ok: false, retry: true, network: true }
    if (isTemporary(error, status)) return { ok: false, retry: true, network: false }
    return { ok: false, retry: false, message: error.message }
}

export async function accountSession(supabase: SupabaseClient, userId: string): Promise<Session | null> {
    try {
        const { data } = await supabase.auth.getSession()
        return data.session?.user.id === userId ? data.session : null
    } catch {
        return null
    }
}

async function send(supabase: SupabaseClient, userId: string, op: Op, importing = false): Promise<{ error: RemoteError | null; status: number }> {
    switch (op.type) {
        case "tx.upsert": {
            const { error, status } = await supabase.from("transactions").upsert({ ...op.row, user_id: userId }, { onConflict: "id" })
            if (importing) return { error, status }
            // اگر دسته‌اش در این فاصله (مثلاً از دستگاه دیگر) حذف شده بود، بدون دسته ذخیره کن
            if (error && op.row.category_id && (error.code === "42501" || error.code === "23503")) {
                return supabase.from("transactions").upsert({ ...op.row, category_id: null, user_id: userId }, { onConflict: "id" })
            }
            // خرید/فروشش در این فاصله حذف شده؛ تراکنشش هم نباید بماند
            if (error && op.row.box_entry_id && error.code === "23503") return { error: null, status }
            return { error, status }
        }
        case "tx.delete":
            return supabase.from("transactions").delete().eq("user_id", userId).eq("id", op.id)
        case "cat.upsert":
            return supabase.from("categories").upsert({ ...op.row, user_id: userId }, { onConflict: "id" })
        case "cat.delete":
            return supabase.from("categories").delete().eq("user_id", userId).eq("id", op.id)
        case "goal.upsert":
            return supabase.from("goals").upsert({ ...op.row, user_id: userId }, { onConflict: "id" })
        case "goal.delete":
            return supabase.from("goals").delete().eq("user_id", userId).eq("id", op.id)
        case "box.upsert":
            return supabase.from("boxes").upsert({ ...op.row, user_id: userId }, { onConflict: "id" })
        case "box.delete":
            return supabase.from("boxes").delete().eq("user_id", userId).eq("id", op.id)
        case "boxtx.upsert":
            return supabase.from("box_entries").upsert({ ...op.row, user_id: userId }, { onConflict: "id" })
        case "boxtx.delete":
            return supabase.from("box_entries").delete().eq("user_id", userId).eq("id", op.id)
    }
}

export async function runOp(supabase: SupabaseClient, userId: string, op: Op): Promise<OpResult> {
    try {
        const { error, status } = await send(supabase, userId, op)
        if (!error) return { ok: true }
        if (op.type === "cat.upsert" && error.code === "23505") {
            return { ok: false, retry: false, message: `دسته‌بندی «${op.row.label}» از قبل وجود دارد` }
        }
        return toResult(error, status)
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        return toResult({ message }, 0)
    }
}

// PostgREST caps the number of rows in a response. Read every page before
// replacing the local snapshot; an error on any page leaves it intact.
async function fetchRows(supabase: SupabaseClient, userId: string, table: string, columns: string, orderBy: string[]) {
    const data: unknown[] = []
    for (;;) {
        let query = supabase.from(table).select(columns).eq("user_id", userId)
        for (const column of orderBy) query = query.order(column)
        const { data: page, error, status } = await query.order("id").range(data.length, data.length + 499)
        if (error || !page) return { data: null, error, status }
        if (page.length === 0) return { data, error: null, status }
        data.push(...page)
    }
}

export async function fetchRemote(
    supabase: SupabaseClient,
    userId: string
): Promise<{ ok: true; data: LocalData } | { ok: false; network: boolean; message: string }> {
    try {
        const [categoriesRes, transactionsRes, goalsRes, boxesRes, boxEntriesRes] = await Promise.all([
            fetchRows(supabase, userId, "categories", CATEGORY_COLUMNS, ["created_at"]),
            fetchRows(supabase, userId, "transactions", TRANSACTION_COLUMNS, ["occurred_at"]),
            fetchRows(supabase, userId, "goals", GOAL_COLUMNS, ["created_at"]),
            fetchRows(supabase, userId, "boxes", BOX_COLUMNS, ["created_at"]),
            fetchRows(supabase, userId, "box_entries", BOX_ENTRY_COLUMNS, ["occurred_at", "created_at"]),
        ])
        const failed = [categoriesRes, transactionsRes, goalsRes, boxesRes, boxEntriesRes].find((r) => r.error)
        if (failed?.error) {
            return { ok: false, network: isNetworkError(failed.error, failed.status), message: failed.error.message }
        }
        return {
            ok: true,
            data: {
                categories: (categoriesRes.data as Category[]).map((c) => ({
                    ...c,
                    color: normalizeColor(c.color),
                    budget: c.budget == null ? null : Number(c.budget),
                })),
                entries: (transactionsRes.data as TransactionRow[]).map(rowToEntry),
                goals: (goalsRes.data as Goal[]).map(normalizeGoal),
                boxes: (boxesRes.data as Box[]).map(normalizeBox),
                boxEntries: (boxEntriesRes.data as BoxEntry[]).map(normalizeBoxEntry),
            },
        }
    } catch (err) {
        return { ok: false, network: true, message: err instanceof Error ? err.message : String(err) }
    }
}

// ذخیرهٔ محلی برای هر کاربر جداگانه
const storageKey = (userId: string) => `cashlog:v1:${userId}`
export const GUEST_ID = "guest"
export const GUEST_SIGN_IN_PARAM = "guestTransfer"
const GUEST_IMPORT_KEY = "cashlog:guest-import-account"
const GUEST_SIGN_IN_KEY = "cashlog:guest-sign-in"

export function hasSnapshot(userId: string) {
    return localStorage.getItem(storageKey(userId)) !== null
}

interface Snapshot {
    entries: (Omit<LogEntry, "date"> & { date: string })[]
    categories: Category[]
    // ذخیره‌های قدیمی هدف نداشتند
    goals?: Goal[]
    boxes?: Box[]
    boxEntries?: BoxEntry[]
    queue: (Op | { type: "balance.upsert" | "balance.delete" })[]
    lastSyncedAt: number | null
}

export function loadSnapshot(userId: string) {
    try {
        const raw = localStorage.getItem(storageKey(userId))
        if (!raw) return null
        const snapshot = JSON.parse(raw) as Snapshot
        return {
            version: raw,
            entries: snapshot.entries.map((e) => ({ ...e, goal: e.goal ?? null, boxEntry: e.boxEntry ?? null, date: new Date(e.date) })),
            categories: snapshot.categories,
            goals: (snapshot.goals ?? []).map((g) => ({ ...g, holdings: g.holdings ?? [] })),
            boxes: (snapshot.boxes ?? []).map(normalizeBox),
            boxEntries: snapshot.boxEntries ?? [],
            // تغییرات موجودی اولیه و صندوق‌های قدیمی با قیمت ثابت دیگر همگام نمی‌شوند.
            queue: snapshot.queue.filter((op): op is Op => {
                if (op.type === "balance.upsert" || op.type === "balance.delete") return false
                return op.type !== "box.upsert" || !("amount" in op.row)
            }),
            lastSyncedAt: snapshot.lastSyncedAt,
        }
    } catch {
        return null
    }
}

export function saveSnapshot(
    userId: string,
    data: {
        entries: LogEntry[]
        categories: Category[]
        goals: Goal[]
        boxes: Box[]
        boxEntries: BoxEntry[]
        queue: Op[]
        lastSyncedAt: number | null
    }
) {
    try {
        const snapshot: Snapshot = {
            entries: data.entries.map((e) => ({ ...e, date: e.date.toISOString() })),
            categories: data.categories,
            goals: data.goals,
            boxes: data.boxes,
            boxEntries: data.boxEntries,
            queue: data.queue,
            lastSyncedAt: data.lastSyncedAt,
        }
        localStorage.setItem(storageKey(userId), JSON.stringify(snapshot))
        return true
    } catch {
        // فضای ذخیره‌سازی در دسترس نیست؛ داده‌ها فقط در حافظه می‌مانند
        return false
    }
}

export function clearSnapshot(userId: string) {
    try {
        localStorage.removeItem(storageKey(userId))
    } catch {
        // نادیده بگیر
    }
}

export function getGuestImportState(userId: string) {
    try {
        if (userId === GUEST_ID || !hasSnapshot(GUEST_ID)) return null
        const owner = localStorage.getItem(GUEST_IMPORT_KEY)
        if (owner === userId) return "pending"
        if (!owner) return "available"
    } catch { }
    return null
}

export function createGuestSignInToken() {
    try {
        if (!hasSnapshot(GUEST_ID)) return null
        const token = crypto.randomUUID()
        localStorage.setItem(GUEST_SIGN_IN_KEY, token)
        return token
    } catch {
        return null
    }
}

export function consumeGuestSignIn(token: string) {
    try {
        if (localStorage.getItem(GUEST_SIGN_IN_KEY) !== token) return false
        localStorage.removeItem(GUEST_SIGN_IN_KEY)
        return true
    } catch {
        return false
    }
}

export function startGuestImport(userId: string) {
    try {
        if (!getGuestImportState(userId)) return false
        localStorage.setItem(GUEST_IMPORT_KEY, userId)
        return true
    } catch {
        return false
    }
}

export function finishGuestImport(userId: string, version: string) {
    try {
        if (localStorage.getItem(GUEST_IMPORT_KEY) !== userId) return false
        if (localStorage.getItem(storageKey(GUEST_ID)) !== version) return false
        localStorage.removeItem(storageKey(GUEST_ID))
        localStorage.removeItem(GUEST_IMPORT_KEY)
        return true
    } catch {
        return false
    }
}

export async function uploadGuestData(
    supabase: SupabaseClient,
    userId: string,
    guest: LocalData,
    account: LocalData,
    isCurrent: () => boolean,
): Promise<{ ok: true; data: LocalData } | Extract<OpResult, { ok: false }> | null> {
    const categoryIds = new Map<string, string>()
    const operations: Op[] = []

    for (const category of guest.categories) {
        const existing = account.categories.find((c) => c.kind === category.kind && c.label === category.label)
        categoryIds.set(category.id, existing?.id ?? category.id)
        if (!existing || existing.id === category.id) {
            operations.push({ opId: category.id, type: "cat.upsert", row: category })
        }
    }

    for (const box of guest.boxes) operations.push({ opId: box.id, type: "box.upsert", row: box })
    for (const goal of guest.goals) operations.push({ opId: goal.id, type: "goal.upsert", row: goal })
    for (const entry of guest.boxEntries) operations.push({ opId: entry.id, type: "boxtx.upsert", row: entry })
    for (const entry of guest.entries) {
        const row = entryToRow(entry)
        row.category_id = row.category_id ? categoryIds.get(row.category_id) ?? null : null
        operations.push({ opId: row.id, type: "tx.upsert", row })
    }

    // Keep source IDs for retrying an interrupted upload without creating duplicate rows.
    for (const op of operations) {
        if (!isCurrent()) return null
        try {
            const { error, status } = await send(supabase, userId, op, true)
            const result = toResult(error, status)
            if (!result.ok) return result
        } catch (error) {
            const result = toResult({ message: error instanceof Error ? error.message : String(error) }, 0)
            if (!result.ok) return result
        }
    }

    return { ok: true, data: operations.reduce(applyOp, account) }
}
