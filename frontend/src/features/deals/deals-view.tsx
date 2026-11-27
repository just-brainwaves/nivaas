"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { Handshake, Plus } from "lucide-react"
import { useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { toneDots } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { useApi } from "@/lib/api/hooks"
import { DEAL_STAGES } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { inr, shortDay } from "@/lib/format"
import type { Deal } from "@/types/api"
import { DealSheet } from "./deal-sheet"

const OPEN = ["interested", "shared", "visited", "negotiation", "token", "booked"]

function DealTile({ deal: d, index }: { deal: Deal; index: number }) {
  const money = "expected" in d.money ? d.money : null
  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 10) * 0.03 }}>
      <Link href={`/deals/${d.id}`} className="block rounded-2xl bg-white/85 p-3.5 shadow-[var(--shadow-soft)] ring-1 ring-line/60 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-muted">{d.code}</span>
          <Avatar name={d.user.name} color={d.user.accent} size={22} />
        </div>
        <p className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug">{d.property.title}</p>
        <p className="mt-1 truncate text-xs text-muted">{d.buyer.name}</p>
        <div className="mt-2.5 flex items-end justify-between">
          <p className="text-sm font-semibold tabular">{inr(d.final_amount ?? d.asking_price)}</p>
          {money && <p className="text-[11px] font-semibold text-mint-600">{inr(money.expected)} fee</p>}
        </div>
      </Link>
    </motion.div>
  )
}

export function DealsView() {
  const [view, setView] = useState<"open" | "closed" | "lost">("open")
  const [adding, setAdding] = useState(false)
  const stages = view === "open" ? OPEN : [view]
  const { data, error, refetch } = useApi<Deal[]>(["deals"], "/deals", { stage: stages.join(",") })

  const total = (data ?? []).reduce((sum, d) => sum + (d.final_amount ?? d.asking_price), 0)

  return (
    <>
      <PageHeader
        eyebrow="Pipeline"
        title="Deal"
        accent="pipeline"
        description={data ? `${data.length} deals worth ${inr(total)} in this view.` : "From first interest to closing, every negotiation in one board."}
        actions={
          <>
            <Segmented size="sm" value={view} onChange={setView} options={[{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }, { value: "lost", label: "Lost" }]} />
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>New deal</Button>
          </>
        }
      />
      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-96" />)}</div>
      ) : view === "open" ? (
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-4 md:snap-none md:gap-4 md:-mx-8 md:px-8">
          {OPEN.map((stage) => {
            const items = data.filter((d) => d.stage === stage)
            const meta = DEAL_STAGES[stage]
            return (
              <section key={stage} className="glass flex max-h-[calc(100dvh-240px)] min-h-72 w-[calc(100vw-56px)] shrink-0 snap-start sm:w-[290px] flex-col rounded-[var(--radius-card)] p-3">
                <header className="mb-3 flex items-center gap-2 px-1">
                  <span className={cn("h-2 w-2 rounded-full", toneDots[meta.tone])} />
                  <h3 className="text-[13px] font-semibold">{meta.label}</h3>
                  <span className="ml-auto rounded-full bg-ink/5 px-2 py-0.5 text-[11px] font-semibold tabular">{items.length}</span>
                </header>
                <div className="flex-1 space-y-2.5 overflow-y-auto px-0.5 pb-1">
                  {items.length ? items.map((d, i) => <DealTile key={d.id} deal={d} index={i} />) : <p className="px-1 py-6 text-center text-xs text-muted">Nothing here</p>}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="glass overflow-hidden rounded-[var(--radius-card)]">
          <table className="w-full text-sm">
            <thead className="bg-white/60 text-left text-xs text-muted">
              <tr><th className="px-4 py-3 font-semibold">Deal</th><th className="hidden px-4 py-3 font-semibold md:table-cell">Buyer</th><th className="px-4 py-3 font-semibold">Value</th><th className="hidden px-4 py-3 font-semibold lg:table-cell">Owner</th><th className="px-4 py-3 font-semibold">{view === "closed" ? "Closed" : "Reason"}</th></tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {data.map((d) => (
                <tr key={d.id} className="transition hover:bg-white/70">
                  <td className="px-4 py-3"><Link href={`/deals/${d.id}`} className="font-semibold hover:text-iris-600">{d.property.title}</Link><p className="font-mono text-[10px] text-muted">{d.code}</p></td>
                  <td className="hidden px-4 py-3 md:table-cell">{d.buyer.name}</td>
                  <td className="px-4 py-3 font-semibold tabular">{inr(d.final_amount ?? d.asking_price)}</td>
                  <td className="hidden px-4 py-3 lg:table-cell">{d.user.name}</td>
                  <td className="px-4 py-3 text-muted">{view === "closed" ? shortDay(d.closed_at) : d.lost_reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.length && <div className="py-14 text-center text-sm text-muted"><Handshake className="mx-auto mb-2 h-6 w-6" />No deals here yet</div>}
        </div>
      )}
      <DealSheet open={adding} onClose={() => setAdding(false)} />
    </>
  )
}
