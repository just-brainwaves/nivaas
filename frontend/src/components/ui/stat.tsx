"use client"

import { motion } from "motion/react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import type { ReactNode } from "react"
import { CountUp } from "@/components/motion/count-up"
import { cn } from "@/lib/cn"
import type { Tone } from "@/lib/labels"

const glow: Record<Tone, string> = {
  iris: "from-iris-200/70",
  coral: "from-coral-100",
  mint: "from-mint-100",
  sun: "from-sun-100",
  rose: "from-rose-100",
  sky: "from-sky-100",
  slate: "from-ink/5",
}

const chip: Record<Tone, string> = {
  iris: "bg-iris-500 text-white shadow-[0_8px_20px_-8px_var(--color-iris-500)]",
  coral: "bg-coral-500 text-white shadow-[0_8px_20px_-8px_var(--color-coral-500)]",
  mint: "bg-mint-500 text-white shadow-[0_8px_20px_-8px_var(--color-mint-500)]",
  sun: "bg-sun-500 text-white shadow-[0_8px_20px_-8px_var(--color-sun-500)]",
  rose: "bg-rose-500 text-white shadow-[0_8px_20px_-8px_var(--color-rose-500)]",
  sky: "bg-sky-500 text-white shadow-[0_8px_20px_-8px_var(--color-sky-500)]",
  slate: "bg-ink text-white",
}

type StatProps = {
  label: string
  value: number
  icon: ReactNode
  tone?: Tone
  format?: (n: number) => string
  delta?: number | null
  hint?: ReactNode
  onClick?: () => void
}

export function Stat({ label, value, icon, tone = "iris", format, delta, hint, onClick }: StatProps) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      onClick={onClick}
      className={cn("glass group relative h-full overflow-hidden rounded-[var(--radius-card)] p-4 md:p-5", onClick && "cursor-pointer")}
    >
      <div className={cn("pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-gradient-to-br to-transparent opacity-80 blur-2xl transition-opacity group-hover:opacity-100", glow[tone])} />
      <div className="relative flex items-start justify-between">
        <span className={cn("grid h-10 w-10 place-items-center rounded-2xl", chip[tone])}>{icon}</span>
        {delta !== undefined && delta !== null && (
          <span className={cn("flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold", delta >= 0 ? "bg-mint-50 text-mint-600" : "bg-rose-50 text-rose-600")}>
            {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(delta)}%
          </span>
        )}
      </div>
      <p className="relative mt-4 text-xs font-medium text-muted">{label}</p>
      <p className="relative mt-1 text-2xl font-semibold tracking-tight tabular md:text-[28px]">
        <CountUp value={value} format={format} />
      </p>
      {hint && <p className="relative mt-1 text-[11px] text-muted">{hint}</p>}
    </motion.div>
  )
}
