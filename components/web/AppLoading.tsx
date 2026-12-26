import { Blobatar } from "@blobatar/react"

import { cn } from "@/lib/utils"
import styles from "./AppLoading.module.css"

const BLOBS = [
    { name: "Cashlog Tide", color: "#5fa1fa" },
    { name: "Cashlog Foam", color: "#a6d2ff" },
    { name: "Cashlog Drop", color: "#5fa1fa" },
]

const EYE_TRAITS = { "eye.rx": 0.95, "eye.scale": 0.9, "eye.ratio": 0.1 }

export function AppLoading({ className }: { className?: string }) {
    return (
        <div role="status" className={cn("flex flex-col items-center justify-center gap-2 text-[13px] text-muted-foreground", className)}>
            <div aria-hidden dir="ltr" className="flex h-24 items-center justify-center">
                {BLOBS.map(({ name, color }) => (
                    <Blobatar
                        key={name}
                        name={name}
                        alt=""
                        background={false}
                        palette={{ head: color, eye: "#132d63" }}
                        traits={EYE_TRAITS}
                        className={styles.blob}
                    />
                ))}
            </div>
            <span>در حال اماده سازی...</span>
        </div>
    )
}
