export const TOOLS_PATH = "/tools"
export const BUDGETS_PATH = "/budgets"

// تب‌های اصلی برنامه به ترتیب (در راست‌به‌چپ از راست به چپ)؛ تنظیمات از بلاب بالای صفحه باز می‌شود
export const TABS = ["/", "/logs", TOOLS_PATH] as const

// ترتیب همهٔ صفحه‌ها برای جهت انیمیشن جابه‌جایی
const ORDER: Record<string, number> = {
    "/": 0,
    "/logs": 1,
    [TOOLS_PATH]: 2,
    "/boxes": 3,
    "/user": 4,
    "/categories": 5,
    "/goals": 6,
    [BUDGETS_PATH]: 7,
}

export function routeIndex(pathname: string) {
    return ORDER[pathname] ?? -1
}

export function tabIndex(pathname: string) {
    return TABS.indexOf(pathname as (typeof TABS)[number])
}

export function isAppView(pathname: string) {
    return Object.hasOwn(ORDER, pathname)
}

export const ACCOUNT_PATH = "/user"
export const PASSWORD_RESET_PATH = `${ACCOUNT_PATH}?reset=1`

export function safeReturnPath(path: string | null) {
    if (!path?.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/"

    try {
        const base = "https://cashlog.invalid"
        const url = new URL(path, base)
        if (url.origin === base && !url.pathname.startsWith("//")) return url.pathname + url.search + url.hash
    } catch { }
    return "/"
}

// جابه‌جایی بین صفحه‌های برنامه بدون رفت‌وبرگشت به سرور: همهٔ صفحه‌ها سمت کاربر رندر می‌شوند
// و داده‌ها در حافظهٔ دستگاه‌اند، پس جابه‌جایی فوری است و آفلاین هم کار می‌کند.
// Next.js تغییر history را می‌شنود و usePathname را به‌روز می‌کند.
export function navigate(href: string, { replace = false } = {}) {
    if (typeof window === "undefined" || window.location.pathname === href) return
    if (replace) window.history.replaceState(null, "", href)
    else window.history.pushState(null, "", href)
}
