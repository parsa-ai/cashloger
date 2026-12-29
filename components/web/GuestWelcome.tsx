"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { CloudUpload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { InstallPrompt } from "@/components/web/InstallPrompt"
import { IntroSlides } from "@/components/web/IntroSlides"
import { CategoryOnboarding } from "@/components/web/Onboarding"
import { GUEST_ID, GUEST_SIGN_IN_PARAM, hasSnapshot } from "@/lib/sync"
import { useLogStore } from "@/store/useChartStore"

type Step = "install" | "intro" | "categories" | "sign-in" | "done"
const WELCOME_STEP_KEY = "cashlog:welcome-step"
const LEGACY_INTRO_SEEN_KEY = "cashlog:intro-seen"
const INTRO_SEEN_COOKIE = "cashlog-intro-seen"

function hasIntroCookie() {
    try {
        return document.cookie.split(/;\s*/).includes(`${INTRO_SEEN_COOKIE}=1`)
    } catch {
        return false
    }
}

function rememberIntro() {
    // Safari can copy cookies to a new Home Screen app with its own local storage.
    try {
        document.cookie = `${INTRO_SEEN_COOKIE}=1; Max-Age=31536000; Path=/; SameSite=Lax`
    } catch { }
}

function saveStep(next: Exclude<Step, "install">) {
    try {
        localStorage.setItem(WELCOME_STEP_KEY, next)
    } catch { }
}

function saveIntroCompletion() {
    rememberIntro()
    saveStep("categories")
}

function hasLegacyIntroProgress() {
    try {
        // The previous flow recorded "install" after the slides.
        return localStorage.getItem(WELCOME_STEP_KEY) === "install" || localStorage.getItem(LEGACY_INTRO_SEEN_KEY) === "1"
    } catch {
        return false
    }
}

function readStep(): Step {
    try {
        const saved = localStorage.getItem(WELCOME_STEP_KEY)
        if (saved === "done" || saved === "form") return hasSnapshot(GUEST_ID) ? "done" : "categories"
        if (saved === "sign-in") return hasSnapshot(GUEST_ID) ? "sign-in" : "categories"
        if (saved === "categories") return "categories"
        if (saved === "intro") return hasIntroCookie() ? "categories" : "intro"
        if (hasLegacyIntroProgress()) return "install"
    } catch { }
    return hasIntroCookie() ? "categories" : "install"
}

function subscribe(onChange: () => void) {
    window.addEventListener("storage", onChange)
    return () => window.removeEventListener("storage", onChange)
}

export function GuestWelcome({ children }: { children: React.ReactNode }) {
    const savedStep = useSyncExternalStore<Step | null>(subscribe, readStep, () => null)
    const [step, setStep] = useState<Step | null>(null)
    const installFinished = useRef(false)

    const advance = useCallback((next: Exclude<Step, "install">) => {
        saveStep(next)
        setStep(next)
    }, [])
    const finishIntro = useCallback(() => {
        saveIntroCompletion()
        setStep("categories")
    }, [])
    const finishInstall = useCallback(() => {
        if (installFinished.current) return
        installFinished.current = true
        if (hasLegacyIntroProgress()) finishIntro()
        else advance("intro")
    }, [advance, finishIntro])
    const activeStep = step ?? savedStep

    useEffect(() => {
        if (savedStep === "categories" || savedStep === "sign-in" || savedStep === "done" ||
            (savedStep === "install" && hasLegacyIntroProgress())) {
            if (!hasIntroCookie()) rememberIntro()
        }
    }, [savedStep])

    switch (activeStep) {
        case "install": return <div className="min-h-app"><InstallPrompt onDone={finishInstall} /></div>
        case "intro": return <IntroSlides doneLabel="ادامه" onDone={finishIntro} onSignIn={saveIntroCompletion} />
        case "categories": return <CategoryOnboarding showSignIn onDone={() => advance("sign-in")} />
        case "sign-in":
        case "done": return (
            <>
                {children}
                {activeStep === "sign-in" && <GuestSignInPrompt onDone={() => advance("done")} />}
            </>
        )
        default: return <div className="min-h-app" />
    }
}

function GuestSignInPrompt({ onDone }: { onDone: () => void }) {
    const [storageFailed, setStorageFailed] = useState(false)

    const signIn = () => {
        const token = useLogStore.getState().prepareGuestSignIn()
        if (!token) {
            setStorageFailed(true)
            return
        }

        const destination = new URLSearchParams({ [GUEST_SIGN_IN_PARAM]: token })
        const query = new URLSearchParams({ redirectTo: `/?${destination}` })
        onDone()
        window.location.assign(`/login?${query}`)
    }

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onDone() }}  >
            <DialogContent hasDescription>
                <DialogBody className="pt-6 pb-0">
                    <div className="flex flex-col items-center text-center">
                        <span className="grid size-12 place-items-center rounded-xl bg-tint text-primary">
                            <CloudUpload aria-hidden className="size-6" />
                        </span>
                        <DialogTitle className="mt-3 text-[22px] font-bold">اطلاعاتت رو ذخیره کن</DialogTitle>
                        <DialogDescription className="mt-2 space-y-2 text-[15px] leading-6">
                            <span className="block">در حالت مهمان، دسته‌ها و تراکنش‌ها فقط توی همین مرورگر می‌مونن. با پاک شدن داده‌های مرورگر از دست می‌رن و روی دستگاه‌های دیگه در دسترس نیستن.</span>
                        </DialogDescription>
                    </div>
                    <div className="space-y-2">
                        {storageFailed && <p role="alert" className="text-[13px] text-destructive">ذخیرهٔ دسته‌ها روی دستگاه ممکن نشد. می‌تونی همین‌جا بدون ورود ادامه بدی.</p>}
                        <Button size="lg" className="w-full" onClick={signIn}>ورود یا ثبت‌نام</Button>
                        <Button size="lg" variant="plain" className="w-full text-muted-foreground" onClick={onDone}>ادامه بدون ورود</Button>
                    </div>
                </DialogBody>
            </DialogContent>
        </Dialog>
    )
}
