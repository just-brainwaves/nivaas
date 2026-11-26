"use client"

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import { ChartTooltip } from "./parts"
import { ORDER } from "./theme"

type Slice = { label: string; value: number }

export function Donut({ data, center, centerLabel, format = (v) => String(v), height = 200 }: { data: Slice[]; center: string; centerLabel: string; format?: (v: number) => string; height?: number }) {
  const top = data.slice(0, 5)
  const rest = data.slice(5).reduce((sum, s) => sum + s.value, 0)
  const slices = rest ? [...top, { label: "Other", value: rest }] : top
  const total = slices.reduce((sum, s) => sum + s.value, 0) || 1

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer>
          <PieChart>
            <Tooltip content={<ChartTooltip format={format} />} />
            <Pie data={slices} dataKey="value" nameKey="label" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="#fff" strokeWidth={2} cornerRadius={4} animationDuration={1000}>
              {slices.map((slice, index) => (
                <Cell key={slice.label} fill={slice.label === "Other" ? "#c9c7d4" : ORDER[index]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-semibold tracking-tight tabular">{center}</p>
            <p className="text-[11px] text-muted">{centerLabel}</p>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {slices.map((slice, index) => (
          <li key={slice.label} className="flex items-center gap-2.5 text-[13px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ background: slice.label === "Other" ? "#c9c7d4" : ORDER[index] }} />
            <span className="flex-1 truncate text-ink-soft">{slice.label}</span>
            <span className="font-semibold tabular">{format(slice.value)}</span>
            <span className="w-10 text-right text-xs text-muted tabular">{Math.round((slice.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
