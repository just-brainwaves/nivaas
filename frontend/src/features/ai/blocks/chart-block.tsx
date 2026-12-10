"use client"

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ChartTooltip, Legend } from "@/components/charts/parts"
import { AXIS, GRID, ORDER } from "@/components/charts/theme"
import { inr, number } from "@/lib/format"
import type { Block, Unit } from "../types"
import { Panel } from "./panel"

type Chart = Extract<Block, { type: "chart" }>

export const fmt = (unit: Unit | undefined) => (v: number) =>
  unit === "money" ? inr(v) : unit === "percent" ? `${Math.round(v)}%` : unit === "sqft" ? `${number(v)} sq ft` : number(Math.round(v * 10) / 10)

const monthLabel = (l: string | number) => {
  const s = String(l)
  if (!/^\d{4}-\d{2}$/.test(s)) return s
  const [y, m] = s.split("-").map(Number)
  return new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "short", year: "2-digit" })
}

export function ChartBlock({ block }: { block: Chart }) {
  const format = fmt(block.unit)
  const series = (block.series?.length ? block.series : [{ key: "value", label: block.title }]).map((s, i) => ({ ...s, color: ORDER[i % ORDER.length] }))
  const data = block.data ?? []
  if (!data.length) return null
  const tooltip = <Tooltip cursor={{ fill: "rgb(91 76 240 / 0.06)" }} content={<ChartTooltip format={format} labelFormat={monthLabel} />} />
  const horizontal = block.kind === "bar" && series.length === 1 && data.length > 5

  let chart: React.ReactNode
  if (block.kind === "pie" || block.kind === "donut") {
    const total = data.reduce((s, d) => s + Number(d[series[0].key] ?? 0), 0) || 1
    chart = (
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="h-48 w-48 shrink-0">
          <ResponsiveContainer>
            <PieChart>
              {tooltip}
              <Pie data={data} dataKey={series[0].key} nameKey="label" innerRadius={block.kind === "donut" ? "62%" : 0} outerRadius="100%" paddingAngle={2} stroke="#fff" strokeWidth={2} cornerRadius={4}>
                {data.map((d, i) => <Cell key={String(d.label)} fill={ORDER[i % ORDER.length]} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="w-full space-y-1.5">
          {data.map((d, i) => (
            <li key={String(d.label)} className="flex items-center gap-2 text-[13px]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ background: ORDER[i % ORDER.length] }} />
              <span className="flex-1 truncate text-ink-soft">{d.label}</span>
              <span className="font-semibold tabular">{format(Number(d[series[0].key] ?? 0))}</span>
              <span className="w-10 text-right text-xs text-muted tabular">{Math.round((Number(d[series[0].key] ?? 0) / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    )
  } else if (block.kind === "funnel") {
    const top = Math.max(...data.map((d) => Number(d[series[0].key] ?? 0)), 1)
    chart = (
      <ul className="space-y-1.5">
        {data.map((d, i) => {
          const v = Number(d[series[0].key] ?? 0)
          return (
            <li key={String(d.label)} className="flex items-center gap-3">
              <span className="w-24 shrink-0 truncate text-xs text-ink-soft">{d.label}</span>
              <div className="relative h-7 flex-1">
                <div className="mx-auto h-full rounded-lg transition-all" style={{ width: `${Math.max(6, (v / top) * 100)}%`, background: `linear-gradient(90deg, ${ORDER[0]}, ${ORDER[1]})`, opacity: 1 - i * 0.08 }} />
              </div>
              <span className="w-14 text-right text-xs font-semibold tabular">{format(v)}</span>
            </li>
          )
        })}
      </ul>
    )
  } else if (horizontal) {
    chart = (
      <div style={{ height: Math.max(180, data.length * 34) }}>
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ left: 4, right: 16 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="label" width={110} {...AXIS} />
            {tooltip}
            <Bar dataKey={series[0].key} name={series[0].label} fill={series[0].color} radius={[0, 8, 8, 0]} barSize={18} animationDuration={800} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    )
  } else {
    const common = { data, margin: { top: 8, right: 8, left: -12, bottom: 0 } }
    const axes = (
      <>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="label" {...AXIS} tickFormatter={monthLabel} interval="preserveStartEnd" minTickGap={12} />
        <YAxis {...AXIS} tickFormatter={(v) => format(Number(v))} width={56} />
        {tooltip}
      </>
    )
    chart = (
      <div className="h-60">
        <ResponsiveContainer>
          {block.kind === "line" ? (
            <LineChart {...common}>{axes}{series.map((s) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.5} dot={false} type="monotone" />)}</LineChart>
          ) : block.kind === "area" ? (
            <AreaChart {...common}>
              <defs>{series.map((s) => <linearGradient key={s.key} id={`ai-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color} stopOpacity={0.28} /><stop offset="100%" stopColor={s.color} stopOpacity={0} /></linearGradient>)}</defs>
              {axes}{series.map((s) => <Area key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.5} fill={`url(#ai-${s.key})`} type="monotone" />)}
            </AreaChart>
          ) : (
            <BarChart {...common}>{axes}{series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={36} />)}</BarChart>
          )}
        </ResponsiveContainer>
      </div>
    )
  }

  return (
    <Panel title={block.title} aside={<Legend series={block.kind === "pie" || block.kind === "donut" ? [] : series} />}>
      {chart}
      {block.caption && <p className="mt-2 text-xs text-muted">{block.caption}</p>}
    </Panel>
  )
}
