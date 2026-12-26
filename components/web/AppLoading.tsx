import { Banknote } from "lucide-react"
import type { CSSProperties } from "react"

import { UserBlob } from "@/components/web/Avatars"
import { cn } from "@/lib/utils"
import styles from "./AppLoading.module.css"

const BANKNOTE_ANGLES = [0, 120, 240]

export function AppLoading({ className }: { className?: string }) {
    return (
        <div role="status" className={cn("flex flex-col items-center justify-center gap-2 text-[13px] text-muted-foreground", className)}>
            <div aria-hidden dir="ltr" className="relative isolate grid h-32 w-[148px] place-items-center">
                <div className={cn("relative", styles.blob)}>
                    <UserBlob name="کش لاگر" size={72} animate={false} />
                    {/* <span className={styles.smile} /> */}
                </div>
                {BANKNOTE_ANGLES.map((angle) => (
                    <Banknote
                        key={angle}
                        strokeWidth={1.8}
                        className={cn("absolute top-1/2 left-1/2 size-9 text-[#356049] [&>rect]:fill-[#d2efca]", styles.banknote)}
                        style={{ "--angle": `${angle}deg` } as CSSProperties}
                    />
                ))}
            </div>
            <span>در حال بارگذاری…</span>
        </div>
    )
}
