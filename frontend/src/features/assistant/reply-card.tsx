"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { ArrowUpRight, Check, Database, Volume2, X } from "lucide-react"
import { VaastuMark } from "@/components/brand/vaastu-mark"
import { useState } from "react"
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts"
import { ChartTooltip, Legend } from "@/components/charts/parts"
import { AXIS, SERIES } from "@/components/charts/theme"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/field"
import { inr } from "@/lib/format"
import type { AssistantRecord, ChatEntry } from "./types"

type Assistant = Extract<ChatEntry, { role: "assistant" }>

function value(r: AssistantRecord) {
  if (r.value === undefined) return null
  if (r.money || r.value >= 100000) return inr(r.value)
  return `${Math.round(r.value * 10) / 10}${r.unit ? ` ${r.unit}` : ""}`
}

/** Keeps area names readable when six bars share a phone width. */
const short = (label: string) => (label.length > 8 ? `${label.slice(0, 7)}…` : label)

function MiniChart({ chart }: { chart: NonNullable<Assistant["chart"]> }) {
  if (chart.type === "compare") {
    return (
      <div className="mt-3 space-y-2">
        <Legend series={[{ key: "previous", label: "Last month", color: SERIES.orange }, { key: "current", label: "This month", color: SERIES.iris }]} />
        <div className="h-36">
          <ResponsiveContainer>
            <BarChart data={chart.data} barGap={2}>
              <XAxis dataKey="label" {...AXIS} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(91,76,240,0.06)" }} />
              <Bar dataKey="previous" name="Last month" fill={SERIES.orange} radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="current" name="This month" fill={SERIES.iris} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    )
  }
  return (
    <div className="mt-3 h-36">
      <ResponsiveContainer>
        <BarChart data={chart.data}>
          <XAxis dataKey="label" {...AXIS} interval={0} tick={{ ...AXIS.tick, fontSize: 10 }} tickFormatter={short} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(91,76,240,0.06)" }} />
          <Bar dataKey="value" name="Count" fill={SERIES.iris} radius={[4, 4, 0, 0]} maxBarSize={30} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ReplyCard({ entry, onReplay, onConfirm, onCancel }: { entry: Assistant; onReplay: () => void; onConfirm: (body?: string) => Promise<void>; onCancel: () => void }) {
  const [draft, setDraft] = useState(entry.draft ?? "")
  const [busy, setBusy] = useState(false)
  const pending = entry.action && !entry.resolved

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
      <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#fdf8ef] p-1 shadow-[var(--shadow-glow)] ring-1 ring-sun-100" title="Vaastu AI">
        <VaastuMark className="h-full w-full" />
      </span>
      <div className="glass min-w-0 max-w-2xl flex-1 rounded-3xl rounded-tl-lg p-4">
        <p className="text-[15px] leading-relaxed text-ink" lang={entry.lang}>{entry.reply}</p>

        {entry.chart && entry.chart.data.length > 0 && <MiniChart chart={entry.chart} />}

        {entry.records.length > 0 && (
          <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {entry.records.map((r, i) => {
              const body = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{r.title}</span>
                    {r.subtitle && <span className="block truncate text-[11px] text-muted">{r.subtitle}</span>}
                  </span>
                  {value(r) && <span className="shrink-0 text-[13px] font-semibold tabular text-iris-600">{value(r)}</span>}
                  {r.link && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted" />}
                </>
              )
              return (
                <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.04 }}>
                  {r.link ? (
                    <Link href={r.link} className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 ring-1 ring-line/60 transition hover:bg-white">{body}</Link>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 ring-1 ring-line/60">{body}</div>
                  )}
                </motion.li>
              )
            })}
          </ul>
        )}

        {entry.action && (
          <div className="mt-3 rounded-2xl bg-iris-50/80 p-3 ring-1 ring-iris-100">
            <p className="text-xs font-semibold text-iris-700">Waiting for your confirmation</p>
            <p className="mt-0.5 text-sm font-medium text-ink">{entry.action.summary}</p>
            {entry.draft !== null && pending && <Textarea className="mt-2 min-h-32 bg-white text-[13px]" value={draft} onChange={(e) => setDraft(e.target.value)} />}
            {pending ? (
              <div className="mt-3 flex gap-2">
                <Button size="sm" icon={<Check className="h-3.5 w-3.5" />} loading={busy} onClick={async () => { setBusy(true); await onConfirm(entry.draft !== null ? draft : undefined); setBusy(false) }}>Confirm</Button>
                <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5" />} onClick={onCancel}>Cancel</Button>
              </div>
            ) : (
              <p className="mt-2 text-xs font-semibold text-muted">{entry.resolved === "confirmed" ? "Done" : entry.resolved === "earlier" ? "Handled in an earlier session" : "Cancelled"}</p>
            )}
          </div>
        )}

        <div className="mt-3 flex items-center gap-3 border-t border-line/60 pt-2.5">
          {entry.source && <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] text-muted"><Database className="h-3 w-3 shrink-0" /><span className="truncate">{entry.source}</span></p>}
          <button onClick={onReplay} className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted hover:bg-ink/5 hover:text-ink"><Volume2 className="h-3.5 w-3.5" /> Replay</button>
        </div>
      </div>
    </motion.div>
  )
}
