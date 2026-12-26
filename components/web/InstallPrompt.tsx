"use client"

import { useEffect, useState } from "react"
import { CloudOff, Download, Share, SquarePlus, Zap } from "lucide-react"
import { happy } from "blobatar/expression"

import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { UserBlob } from "@/components/web/Avatars"
import { useBlobName } from "@/components/web/ProfileProvider"
import { Group, IconTile, Row } from "@/components/web/Group"
import { haptic } from "@/lib/utils"

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<unknown>
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

declare global {
    interface Window {
        // رویدادی که قبل از mount شدن React رسیده (در layout گرفته می‌شود)
        __installPrompt?: BeforeInstallPromptEvent | null
    }
}

function isStandalone() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    )
}

function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

type InstallMode = "native" | "ios" | "browser"

function installMode(): InstallMode {
    if (window.__installPrompt) return "native"
    return isIos() ? "ios" : "browser"
}

export function InstallPrompt({ onDone }: { onDone?: () => void }) {
    const blobName = useBlobName()
    const [open, setOpen] = useState(false)
    const [mode, setMode] = useState<InstallMode>("browser")
    const [showInstallRow, setShowInstallRow] = useState(false)
    const [isInstalling, setIsInstalling] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => {
            if (isStandalone()) {
                onDone?.()
            } else if (onDone) {
                setMode(installMode())
                setOpen(true)
            } else {
                setShowInstallRow(true)
            }
        }, 0)
        const onBrowserOffer = () => setMode(installMode())
        const onInstalled = () => {
            clearTimeout(timer)
            window.__installPrompt = null
            setOpen(false)
            setShowInstallRow(false)
            onDone?.()
        }

        window.addEventListener("beforeinstallprompt", onBrowserOffer)
        window.addEventListener("appinstalled", onInstalled)
        return () => {
            clearTimeout(timer)
            window.removeEventListener("beforeinstallprompt", onBrowserOffer)
            window.removeEventListener("appinstalled", onInstalled)
        }
    }, [onDone])

    const close = () => {
        setOpen(false)
        onDone?.()
    }

    const install = async () => {
        const promptEvent = window.__installPrompt
        if (!promptEvent) {
            setMode(installMode())
            return
        }
        haptic()
        window.__installPrompt = null
        setIsInstalling(true)
        try {
            await promptEvent.prompt()
            await promptEvent.userChoice
            close()
        } catch {
            setMode(installMode())
        } finally {
            setIsInstalling(false)
        }
    }

    return (
        <>
            {showInstallRow && (
                <Row
                    leading={<IconTile color="oklch(0.62 0.17 248)"><Download /></IconTile>}
                    title="نصب برنامه"
                    chevron
                    onClick={() => {
                        haptic()
                        setMode(installMode())
                        setOpen(true)
                    }}
                />
            )}
            <Dialog open={open} onOpenChange={(next) => { if (!next) close() }}>
                <DialogContent>
                    <DialogBody className="pt-6">
                        <div className="flex flex-col items-center text-center">
                            <UserBlob name={blobName} size={88} expression={happy} />
                            <DialogTitle className="mt-4 text-[22px] font-bold">کش لاگر رو نصب کن</DialogTitle>
                            <p className="mt-1 text-[15px] text-muted-foreground">مثل یک برنامهٔ واقعی، از صفحهٔ اصلی گوشی.</p>
                        </div>

                        <Group>
                            <Row
                                leading={<IconTile color="oklch(0.65 0.18 255)"><Zap /></IconTile>}
                                title="باز شدن سریع"
                                subtitle="بدون نوار آدرس، تمام‌صفحه"
                            />
                            <Row
                                leading={<IconTile color="oklch(0.7 0.16 65)"><CloudOff /></IconTile>}
                                title="کار بدون اینترنت"
                                subtitle="تراکنش‌ها روی همین دستگاه ذخیره می‌شن"
                            />
                        </Group>

                        {mode === "ios" ? (
                            <Group title="روش نصب در آیفون">
                                <Row
                                    leading={<span className="num grid size-[30px] place-items-center rounded-full bg-fill text-[13px] font-semibold">۱</span>}
                                    title={
                                        <span className="flex items-center gap-1.5">
                                            دکمهٔ اشتراک‌گذاری <Share className="size-[18px] text-primary" /> را بزن
                                        </span>
                                    }
                                />
                                <Row
                                    leading={<span className="num grid size-[30px] place-items-center rounded-full bg-fill text-[13px] font-semibold">۲</span>}
                                    title={
                                        <span className="flex items-center gap-1.5">
                                            <SquarePlus className="size-[18px]" /> «Add to Home Screen» را انتخاب کن
                                        </span>
                                    }
                                />
                                <Row
                                    leading={<span className="num grid size-[30px] place-items-center rounded-full bg-fill text-[13px] font-semibold">۳</span>}
                                    title="بالای صفحه «Add» را بزن"
                                />
                            </Group>
                        ) : mode === "native" ? (
                            <Button size="lg" className="w-full" onClick={install} disabled={isInstalling}>
                                نصب برنامه
                            </Button>
                        ) : (
                            <Group footer="اگر مرورگرت گزینهٔ نصب دارد، از منوی مرورگر نصب برنامه یا افزودن به صفحهٔ اصلی را انتخاب کن.">
                                <Row
                                    leading={<IconTile color="oklch(0.62 0.17 248)"><Download /></IconTile>}
                                    title="نصب از منوی مرورگر"
                                />
                            </Group>
                        )}

                        {onDone && mode !== "native" ? (
                            <Button size="lg" className="w-full" onClick={close}>ادامه به برنامه</Button>
                        ) : (
                            <Button variant="plain" size="nav" className="mx-auto flex font-medium" onClick={close}>
                                {mode === "native" ? "بعداً" : "متوجه شدم"}
                            </Button>
                        )}
                    </DialogBody>
                </DialogContent>
            </Dialog>
        </>
    )
}
