"use client"

import { useQueryClient } from "@tanstack/react-query"
import { RotateCcw } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { toneDots } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { Field, Input, Select } from "@/components/ui/field"
import { Chips, SearchBox } from "@/components/ui/filters"
import { PageHeader } from "@/components/ui/page-header"
import { Sheet } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { send } from "@/lib/offline/outbox"
import { LEAD_STAGES, SOURCES } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { useUrlState } from "@/lib/use-url-state"
import type { Lead } from "@/types/api"
import { LeadCard } from "./lead-card"

const BOARD = ["new", "assigned", "contacted", "qualified", "shared", "visit", "negotiation", "converted", "lost"]

export function LeadsView() {
  const url = useUrlState()
  const client = useQueryClient()
  const canSeeAll = useCan("contacts.view_all")
  const { active } = useTeam()
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [lostFor, setLostFor] = useState<number | null>(null)
  const [reason, setReason] = useState("")

  const params = { q: url.get("q"), priority: url.get("priority"), source: url.get("source"), assigned_to_id: url.get("owner") }
  const key = ["leads", params]
  const { data, error, refetch } = useApi<Lead[]>(["leads"], "/leads", params)

  async function moveTo(id: number, stage: string, lostReason?: string) {
    const previous = client.getQueryData<Lead[]>(key)
    client.setQueryData<Lead[]>(key, (leads) => leads?.map((l) => (l.id === id ? { ...l, stage } : l)))
    try {
      const result = await send("PATCH", `/leads/${id}`, { stage, ...(lostReason ? { lost_reason: lostReason } : {}) }, { label: "Lead stage", invalidate: ["leads", "dashboard"] })
      toast.success(result.queued ? "Moved offline, will sync" : `Moved to ${LEAD_STAGES[stage].label}`)
      client.invalidateQueries({ queryKey: ["dashboard"] })
    } catch (err) {
      client.setQueryData(key, previous)
      toast.error((err as Error).message)
    }
  }

  function drop(stage: string) {
    setOver(null)
    if (dragging === null) return
    const lead = data?.find((l) => l.id === dragging)
    setDragging(null)
    if (!lead || lead.stage === stage) return
    if (stage === "lost") { setLostFor(lead.id); return }
    moveTo(lead.id, stage)
  }

  async function revive(id: number) {
    await send("POST", `/leads/${id}/revive`, {}, { invalidate: ["leads"] })
    toast.success("Lead revived")
    refetch()
  }

  return (
    <>
      <PageHeader eyebrow="Pipeline" title="Lead" accent="board" description="Drag a card to move it forward. Lost leads keep their full history and can be revived anytime." />
      <div className="glass mb-5 flex flex-col gap-3 rounded-[var(--radius-card)] p-3 md:p-4 lg:flex-row lg:items-center">
        <SearchBox value={params.q} onChange={(q) => url.set({ q })} placeholder="Search leads" className="lg:w-72" />
        <Chips value={params.priority} onChange={(priority) => url.set({ priority })} options={[{ value: "hot", label: "Hot" }, { value: "warm", label: "Warm" }, { value: "cold", label: "Cold" }]} allLabel="Every priority" />
        <div className="grid grid-cols-2 gap-2 lg:ml-auto lg:w-[400px]">
          <Select value={params.source} onChange={(e) => url.set({ source: e.target.value })} aria-label="Source">
            <option value="">Every source</option>
            {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          {canSeeAll && (
            <Select value={params.assigned_to_id} onChange={(e) => url.set({ owner: e.target.value })} aria-label="Owner">
              <option value="">Whole team</option>
              {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          )}
        </div>
      </div>

      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <div className="flex gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[480px] w-72 shrink-0" />)}</div>
      ) : (
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 md:snap-none md:-mx-8 md:px-8">
          {BOARD.map((stage) => {
            const items = data.filter((l) => l.stage === stage)
            const meta = LEAD_STAGES[stage]
            return (
              <section
                key={stage}
                onDragOver={(e) => { e.preventDefault(); setOver(stage) }}
                onDragLeave={() => setOver((s) => (s === stage ? null : s))}
                onDrop={() => drop(stage)}
                className={cn("glass flex max-h-[calc(100dvh-280px)] min-h-72 w-[calc(100vw-56px)] shrink-0 snap-start sm:w-[272px] flex-col rounded-[var(--radius-card)] p-2.5 transition", over === stage && "ring-2 ring-iris-300")}
              >
                <header className="mb-2.5 flex items-center gap-2 px-1.5 pt-1">
                  <span className={cn("h-2 w-2 rounded-full", toneDots[meta.tone])} />
                  <h3 className="text-[13px] font-semibold">{meta.label}</h3>
                  <span className="ml-auto rounded-full bg-ink/5 px-2 py-0.5 text-[11px] font-semibold tabular">{items.length}</span>
                </header>
                <div className="flex-1 space-y-2 overflow-y-auto px-0.5 pb-1">
                  {items.slice(0, 60).map((lead) => (
                    <div key={lead.id} className="relative">
                      <LeadCard lead={lead} onDragStart={setDragging} />
                      {stage === "lost" && (
                        <button onClick={() => revive(lead.id)} className="absolute top-2.5 right-2.5 rounded-lg bg-iris-50 p-1 text-iris-600 hover:bg-iris-100" title="Revive"><RotateCcw className="h-3.5 w-3.5" /></button>
                      )}
                    </div>
                  ))}
                  {items.length > 60 && <p className="py-2 text-center text-[11px] text-muted">and {items.length - 60} more, refine the filters</p>}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <Sheet open={lostFor !== null} onClose={() => setLostFor(null)} title="Why was this lead lost?" description="The reason stays on record and feeds lost lead analysis."
        footer={<><Button variant="ghost" onClick={() => setLostFor(null)}>Cancel</Button><Button variant="danger" disabled={!reason} onClick={() => { if (lostFor) moveTo(lostFor, "lost", reason); setLostFor(null); setReason("") }}>Mark lost</Button></>}>
        <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Budget mismatch" /></Field>
        <div className="mt-3 flex flex-wrap gap-2">
          {["Budget mismatch", "Bought elsewhere", "Plan postponed", "Not reachable"].map((r) => <button key={r} onClick={() => setReason(r)} className="rounded-full bg-ink/5 px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-ink/10">{r}</button>)}
        </div>
      </Sheet>
    </>
  )
}
