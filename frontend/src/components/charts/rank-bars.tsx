"use client"

import { motion } from "motion/react"
import { SERIES } from "./theme"

type Row = { label: string; value: number; sub?: string }

/** Ranked horizontal bars with labels on the left and values on the right. */
export function RankBars({ rows, color = SERIES.iris, format = (v) => String(v), limit = 8 }: { rows: Row[]; color?: string; format?: (v: number) => string; limit?: number }) {
  const shown = rows.slice(0, limit)
  const max = Math.max(...shown.map((r) => r.value), 1)
  return (
    <ul className="space-y-3">
      {shown.map((row, index) => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate font-medium text-ink">{row.label}</span>
            <span className="shrink-0 font-semibold tabular">
              {format(row.value)}
              {row.sub && <span className="ml-1.5 text-xs font-normal text-muted">{row.sub}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-ink/[0.05]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(row.value / max) * 100}%` }}
              transition={{ delay: index * 0.05, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, ${color}aa, ${color})` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
