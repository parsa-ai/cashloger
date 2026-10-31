import { cn } from "@/lib/utils"

// پیچ گاوصندوق: صفحهٔ مدرج با دستگیرهٔ سه‌پره به رنگ صندوق. spin: یک بار چرخیدن هنگام باز شدن
export function SafeDial({ color, size = 64, spin }: { color: string; size?: number; spin?: boolean }) {
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
            <circle cx="32" cy="32" r="31" className="fill-fill" />
            {Array.from({ length: 24 }, (_, i) => (
                <line
                    key={i}
                    x1="32"
                    y1={i % 6 === 0 ? 3.5 : 4.5}
                    x2="32"
                    y2={i % 6 === 0 ? 9 : 7.5}
                    transform={`rotate(${i * 15} 32 32)`}
                    className={i === 0 ? "stroke-foreground" : "stroke-muted-foreground/45"}
                    strokeWidth={i % 6 === 0 ? 1.6 : 1}
                    strokeLinecap="round"
                />
            ))}
            <g className={cn(spin && "animate-dial-spin")} style={{ transformOrigin: "32px 32px" }}>
                <circle cx="32" cy="32" r="19" fill={color} />
                <circle cx="32" cy="32" r="19" fill="none" stroke="white" strokeOpacity="0.25" strokeWidth="1.5" />
                {[0, 120, 240].map((deg) => (
                    <g key={deg} transform={`rotate(${deg} 32 32)`}>
                        <line x1="32" y1="32" x2="32" y2="16" stroke="white" strokeWidth="3.2" strokeLinecap="round" />
                        <circle cx="32" cy="15" r="2.6" fill="white" />
                    </g>
                ))}
                <circle cx="32" cy="32" r="5" fill="white" />
                <circle cx="32" cy="32" r="2" fill={color} />
            </g>
        </svg>
    )
}

// درِ گاوصندوق: کارت تخت با قاب داخلی به رنگ صندوق، چهار پیچ در گوشه‌ها و دو لولا در لبهٔ شروع
export function SafeDoor({ color, className, children }: { color: string; className?: string; children: React.ReactNode }) {
    return (
        <div className="relative rounded-xl bg-card p-1.5">
            <span className="absolute top-[20%] start-0 h-[16%] w-[3px] rounded-full bg-fill-strong" />
            <span className="absolute bottom-[20%] start-0 h-[16%] w-[3px] rounded-full bg-fill-strong" />
            <div
                className={cn("relative rounded-lg border-[1.5px]", className)}
                style={{ borderColor: `color-mix(in oklch, ${color} 45%, transparent)` }}
            >
                {["top-1.5 start-1.5", "top-1.5 end-1.5", "bottom-1.5 start-1.5", "bottom-1.5 end-1.5"].map((pos) => (
                    <span key={pos} className={cn("absolute size-1 rounded-full bg-fill-strong", pos)} />
                ))}
                {children}
            </div>
        </div>
    )
}

// آیکون خطی گاوصندوق هم‌سبک lucide (۲۴×۲۴، خط هم‌وزن) برای نوار تب؛ Vault خود lucide پرتر از بقیهٔ آیکون‌ها دیده می‌شد
export function SafeIcon({ className, strokeWidth = 2 }: { className?: string; strokeWidth?: number }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className={className}
        >
            <rect x="3.5" y="3" width="17" height="15.5" rx="2" />
            <path d="M7.5 18.5V21M16.5 18.5V21" />
            <circle cx="12" cy="10.75" r="3.5" />
            <path d="M12 10.75V7.25" />
        </svg>
    )
}
