import type { ReactNode } from "react"
import { cn } from "@/lib/cn"
import type { Tone } from "@/lib/labels"

export const toneClasses: Record<Tone, string> = {
  iris: "bg-iris-50 text-iris-600 ring-iris-100",
  coral: "bg-coral-50 text-coral-600 ring-coral-100",
  mint: "bg-mint-50 text-mint-600 ring-mint-100",
  sun: "bg-sun-50 text-sun-600 ring-sun-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  sky: "bg-sky-50 text-sky-500 ring-sky-100",
  slate: "bg-ink/5 text-ink-soft ring-ink/10",
}

export const toneDots: Record<Tone, string> = {
  iris: "bg-iris-500",
  coral: "bg-coral-500",
  mint: "bg-mint-500",
  sun: "bg-sun-500",
  rose: "bg-rose-500",
  sky: "bg-sky-500",
  slate: "bg-muted",
}

export function Badge({ tone = "slate", dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap", toneClasses[tone], className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", toneDots[tone])} />}
      {children}
    </span>
  )
}

export function MetaBadge({ map, value }: { map: Record<string, { label: string; tone: Tone }>; value: string }) {
  const meta = map[value] ?? { label: value.replaceAll("_", " "), tone: "slate" as Tone }
  return <Badge tone={meta.tone} dot>{meta.label}</Badge>
}
