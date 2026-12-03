"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { ArrowRight, BellRing, CircleX, Phone, RotateCcw } from "lucide-react"
import { Avatar } from "@/components/ui/avatar"
import { MetaBadge, toneDots } from "@/components/ui/badge"
import { EditButton } from "@/components/ui/edit-button"
import { PATH, PHASES, nextStep, phaseIndex } from "@/lib/journey"
import { LEAD_STAGES, PRIORITY, SOURCES, label } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { ago, when } from "@/lib/format"
import type { Lead } from "@/types/api"

type Props = { lead: Lead; onDragStart: (id: number) => void; onMove: (lead: Lead, stage: string) => void; onEdit: (lead: Lead) => void; onLost: (lead: Lead) => void }

export function LeadCard({ lead, onDragStart, onMove, onEdit, onLost }: Props) {
  const lost = lead.stage === "lost"
  const open = !lost && lead.stage !== "converted"
  const overdue = open && lead.next_followup_at && new Date(lead.next_followup_at) < new Date()
  const step = PATH.indexOf(lead.stage)
  const tone = PHASES[phaseIndex(lead.stage)]?.tone ?? "rose"
  const next = nextStep(lead.stage)

  return (
    <motion.article
      layout="position"
      draggable
      onDragStart={() => onDragStart(lead.id)}
      className="rounded-2xl bg-white/95 p-3 shadow-[var(--shadow-soft)] ring-1 ring-line/60 transition-shadow hover:shadow-[var(--shadow-lift)] xl:cursor-grab xl:active:cursor-grabbing"
    >
      <div className="flex items-start gap-2.5">
        <Avatar name={lead.contact.name} size={34} />
        <div className="min-w-0 flex-1">
          <Link href={`/contacts/${lead.contact.id}`} draggable={false} className="block truncate text-[13px] font-semibold hover:text-iris-600">{lead.contact.name}</Link>
          <p className="truncate text-[11px] text-muted">{label(SOURCES, lead.source)} · {ago(lead.updated_at)}</p>
        </div>
        <EditButton label={`Edit lead ${lead.contact.name}`} onClick={() => onEdit(lead)} className="-mt-1 -mr-1" />
      </div>

      {!lost && (
        <div className="mt-2.5 flex gap-0.5" role="img" aria-label={`Step ${step + 1} of ${PATH.length}`}>
          {PATH.map((s, i) => <span key={s} className={cn("h-1 flex-1 rounded-full", i <= step ? toneDots[tone] : "bg-ink/[0.07]")} />)}
        </div>
      )}
      <p className="mt-1.5 truncate text-[11px] font-semibold text-ink-soft">{LEAD_STAGES[lead.stage]?.label}{lost && lead.lost_reason && `: ${lead.lost_reason}`}</p>

      <div className="mt-2 flex items-center gap-2">
        <MetaBadge map={PRIORITY} value={lead.priority} />
        {lead.assigned_to && <Avatar name={lead.assigned_to.name} color={lead.assigned_to.accent} size={22} />}
        <span className="ml-auto flex">
          <a href={`tel:${lead.contact.phone}`} draggable={false} aria-label={`Call ${lead.contact.name}`} title="Call" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-mint-50 hover:text-mint-600"><Phone className="h-3.5 w-3.5" /></a>
          {open && <button type="button" onClick={() => onLost(lead)} aria-label={`Mark ${lead.contact.name} lost`} title="Mark lost" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-rose-50 hover:text-rose-600"><CircleX className="h-3.5 w-3.5" /></button>}
        </span>
      </div>
      {open && lead.next_followup_at && (
        <p className={cn("mt-1 flex items-center gap-1 text-[11px] font-medium", overdue ? "text-rose-600" : "text-muted")}>
          <BellRing className="h-3 w-3" /> {overdue ? "Overdue · " : ""}{when(lead.next_followup_at)}
        </p>
      )}
      {(next || lost) && (
        <button
          type="button"
          onClick={() => onMove(lead, lost ? "contacted" : next.stage)}
          className="mt-2.5 flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-iris-50 px-2 text-xs font-semibold text-iris-600 transition hover:bg-iris-100"
        >
          {lost ? <><RotateCcw className="h-3.5 w-3.5" /> Revive lead</> : <>{next.label} <ArrowRight className="h-3.5 w-3.5 shrink-0" /></>}
        </button>
      )}
    </motion.article>
  )
}
