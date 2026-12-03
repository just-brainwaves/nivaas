"use client"

import { CircleX, Plus, Sparkles } from "lucide-react"
import { useState } from "react"
import { toneDots } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, ErrorState, Skeleton } from "@/components/ui/feedback"
import { Select } from "@/components/ui/field"
import { Chips, SearchBox } from "@/components/ui/filters"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { useCan } from "@/features/auth/store"
import { ContactSheet } from "@/features/contacts/contact-sheet"
import { useTeam } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { PHASES, phaseIndex } from "@/lib/journey"
import { SOURCES } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { useUrlState } from "@/lib/use-url-state"
import type { Lead } from "@/types/api"
import { LeadCard } from "./lead-card"
import { LeadSheet } from "./lead-sheet"
import { LostSheet } from "./lost-sheet"
import { PhasePath } from "./phase-path"
import { useMoveLead } from "./use-move-lead"

const LIMIT = 40

export function LeadsView() {
  const url = useUrlState()
  const canSeeAll = useCan("contacts.view_all")
  const canAdd = useCan("contacts.edit")
  const { active } = useTeam()
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [lostFor, setLostFor] = useState<Lead | null>(null)
  const [editing, setEditing] = useState<Lead | null>(null)
  const move = useMoveLead()

  const showLost = url.get("view") === "lost"
  const selected = Math.max(PHASES.findIndex((p) => p.key === url.get("step")), 0)
  const params = { q: url.get("q"), priority: url.get("priority"), source: url.get("source"), assigned_to_id: url.get("owner") }
  const { data, error, refetch } = useApi<Lead[]>(["leads"], "/leads", params)
  const lost = data?.filter((l) => l.stage === "lost") ?? []
  const columns = PHASES.map((p) => (data ?? []).filter((l) => p.stages.includes(l.stage)))

  function drop(index: number) {
    setOver(null)
    const lead = data?.find((l) => l.id === dragging)
    setDragging(null)
    if (!lead || phaseIndex(lead.stage) === index) return
    const phase = PHASES[index]
    void move(lead, phase.key === "new" && lead.assigned_to ? "assigned" : phase.stages[0])
  }

  const card = (lead: Lead) => <LeadCard key={lead.id} lead={lead} onDragStart={setDragging} onMove={move} onEdit={setEditing} onLost={setLostFor} />

  return (
    <>
      <PageHeader
        eyebrow="Pipeline"
        title="Customer"
        accent="journey"
        description="Five steps from first enquiry to converted. Use the button on a card to move it forward, or drag it on a wide screen."
        actions={
          <>
            <Segmented size="sm" value={showLost ? "lost" : "open"} onChange={(v) => url.set({ view: v === "lost" ? "lost" : null })} options={[{ value: "open", label: "Journey" }, { value: "lost", label: "Lost", count: lost.length }]} />
            {canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => url.set({ new: "1" })}>New lead</Button>}
          </>
        }
      />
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
        <div className="space-y-4"><Skeleton className="h-[76px]" /><Skeleton className="h-[440px]" /></div>
      ) : showLost ? (
        lost.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{lost.map(card)}</div>
        ) : (
          <Empty icon={<CircleX className="h-7 w-7" />} title="No lost leads" body="Leads you mark as lost are kept here so you can revive them." />
        )
      ) : (
        <>
          <PhasePath counts={columns.map((c) => c.length)} selected={selected} onSelect={(i) => url.set({ step: PHASES[i].key })} />
          <div className="mt-3 xl:grid xl:grid-cols-5 xl:gap-3">
            {PHASES.map((phase, i) => (
              <section
                key={phase.key}
                aria-label={phase.label}
                onDragOver={(e) => { e.preventDefault(); setOver(phase.key) }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
                onDrop={() => drop(i)}
                className={cn("glass min-w-0 flex-col rounded-[var(--radius-card)] p-2.5 transition xl:flex xl:max-h-[calc(100dvh-220px)] xl:min-h-80", i === selected ? "flex" : "hidden", over === phase.key && "ring-2 ring-iris-400")}
              >
                <p className="mb-2.5 flex items-center gap-2 px-1.5 pt-1 text-xs font-medium text-ink-soft">
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", toneDots[phase.tone])} /> {phase.todo}
                </p>
                <div className="grid flex-1 auto-rows-max grid-cols-1 gap-2 px-0.5 pb-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1 xl:overflow-y-auto">
                  {columns[i].slice(0, LIMIT).map(card)}
                  {!columns[i].length && <p className="col-span-full py-10 text-center text-xs text-muted"><Sparkles className="mx-auto mb-2 h-4 w-4" />Nobody at this step</p>}
                  {columns[i].length > LIMIT && <p className="col-span-full py-2 text-center text-[11px] text-muted">and {columns[i].length - LIMIT} more, refine the filters</p>}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <LeadSheet lead={editing} onClose={() => setEditing(null)} />
      <LostSheet lead={lostFor} onClose={() => setLostFor(null)} />
      <ContactSheet open={url.get("new") === "1"} role="buyer" onClose={() => url.set({ new: null })} />
    </>
  )
}
