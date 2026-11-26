"use client"

import { motion } from "motion/react"
import { RAMP } from "./theme"

type Step = { stage: string; count: number; rate: number }

/** Lead funnel drawn as tapered bars, each labelled with count and share of entries. */
export function Funnel({ steps, labels }: { steps: Step[]; labels: Record<string, { label: string }> }) {
  const max = Math.max(...steps.map((s) => s.count), 1)
  return (
    <ol className="space-y-2">
      {steps.map((step, index) => {
        const width = Math.max((step.count / max) * 100, 6)
        const shade = RAMP[Math.min(RAMP.length - 1, Math.round((index / Math.max(steps.length - 1, 1)) * (RAMP.length - 2)) + 1)]
        return (
          <li key={step.stage} className="grid grid-cols-[120px_1fr_70px] items-center gap-3 text-[13px]">
            <span className="truncate text-ink-soft">{labels[step.stage]?.label ?? step.stage}</span>
            <div className="relative h-7 rounded-lg bg-ink/[0.03]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${width}%` }}
                transition={{ delay: index * 0.07, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-y-0 left-0 rounded-lg"
                style={{ background: shade }}
              />
              <span className="absolute inset-y-0 left-2.5 flex items-center text-xs font-semibold text-ink tabular">{step.count}</span>
            </div>
            <span className="text-right text-xs font-semibold text-muted tabular">{step.rate}%</span>
          </li>
        )
      })}
    </ol>
  )
}
