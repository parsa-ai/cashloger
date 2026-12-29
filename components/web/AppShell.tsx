"use client"

import { useEffect } from "react"

import { BUDGETS_PATH, TABS } from "@/lib/nav"
import { useMoneyUnitStore } from "@/store/useMoneyUnitStore"

// صفحاتی که برای کار آفلاین از قبل کش می‌شوند
const OFFLINE_PAGES = [...TABS, "/categories", "/goals", "/boxes", BUDGETS_PATH]

// فایل‌هایی که با import() تنبل بار می‌شوند در HTML صفحه نیستند و سرویس‌ورکر از قبل کششان نمی‌کند؛
// یک بار (وقتی صفحه زیر کنترل سرویس‌ورکر است) دانلودشان می‌کنیم تا آفلاین هم در دسترس باشند (مثلاً خروجی اکسل)
function warmLazyChunks() {
  const load = () => {
    const run = () => import("exceljs").catch(() => {})
    if ("requestIdleCallback" in window) requestIdleCallback(run)
    else setTimeout(run, 2000)
  }
  if (navigator.serviceWorker.controller) load()
  else navigator.serviceWorker.addEventListener("controllerchange", load, { once: true })
}

function AppShell({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  // واحد پول ذخیره‌شده بعد از mount خوانده می‌شود
  useEffect(() => {
    useMoneyUnitStore.persist.rehydrate()
    // برنامه بالا آمد؛ صفحهٔ شروع (AppSplash) اگر نمایش داده شده بود کنار می‌رود
    document.documentElement.setAttribute("data-ready", "")
  }, [])

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    // در حالت توسعه سرویس‌ورکر باعث کش شدن فایل‌های قدیمی می‌شود؛ اگر از یک اجرای production
    // روی همین آدرس جا مانده، پاکش می‌کنیم وگرنه صفحه و JS قدیمی را به جای کد تازه نشان می‌دهد
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()))
      if ("caches" in window) caches.keys().then((names) => names.forEach((n) => caches.delete(n)))
      return
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(async () => {
        const registration = await navigator.serviceWorker.ready
        registration.active?.postMessage({ type: "WARM_PAGES", urls: signedIn ? [...OFFLINE_PAGES, "/user"] : OFFLINE_PAGES })
        if (!signedIn) registration.active?.postMessage({ type: "CLEAR_ACCOUNT_PAGE" })
        warmLazyChunks()
      })
      .catch((error) => {
        console.error("Service Worker registration failed:", error)
      })
  }, [signedIn])

  return <>{children}</>
}

export default AppShell
