"use client"

import type { ReactNode } from "react"

export type SeriesDef = { key: string; label: string; color: string }

type TooltipRow = { dataKey?: string | number; value?: number | string; color?: string; name?: string | number }

export function ChartTooltip({
  active,
  payload,
  label,
  format = (v) => String(v),
  labelFormat = (l) => String(l),
}: {
  active?: boolean
  payload?: TooltipRow[]
  label?: string | number
  format?: (value: number) => string
  labelFormat?: (label: string | number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-strong min-w-36 rounded-xl px-3 py-2.5 text-xs shadow-xl">
      {label !== undefined && <p className="mb-1.5 font-semibold text-ink">{labelFormat(label)}</p>}
      <ul className="space-y-1">
        {payload.map((row) => (
          <li key={String(row.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <span className="h-2 w-2 rounded-full" style={{ background: row.color }} />
              {row.name}
            </span>
            <span className="font-semibold text-ink tabular">{format(Number(row.value))}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Legend({ series }: { series: SeriesDef[] }) {
  if (series.length < 2) return null
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
          <span className="h-2.5 w-2.5 rounded-[4px]" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

export function ChartFrame({ height = 260, children }: { height?: number; children: ReactNode }) {
  return (
    <div style={{ height }} className="w-full">
      {children}
    </div>
  )
}
