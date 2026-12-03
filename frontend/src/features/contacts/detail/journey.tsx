"use client"

import { motion } from "motion/react"
import { ArrowRight, Check, CircleX, RotateCcw } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { EditButton } from "@/components/ui/edit-button"
import { LeadSheet } from "@/features/leads/lead-sheet"
import { LostSheet } from "@/features/leads/lost-sheet"
import { useMoveLead } from "@/features/leads/use-move-lead"
import { useApi } from "@/lib/api/hooks"
import { PHASES, nextStep, phaseIndex } from "@/lib/journey"
import { LEAD_STAGES } from "@/lib/labels"
import { cn } from "@/lib/cn"
import type { Lead } from "@/types/api"

/** Where this customer stands in the sales process, and the one thing to do next. */
export function Journey({ contactId }: { contactId: number }) {
  const { data } = useApi<Lead[]>(["leads", "contact"], "/leads", { contact_id: contactId })
  const move = useMoveLead()
  const [editing, setEditing] = useState<Lead | null>(null)
  const [losing, setLosing] = useState<Lead | null>(null)
  const lead = data?.find((l) => !["converted", "lost"].includes(l.stage)) ?? data?.[0]
  if (!lead) return null

  const current = phaseIndex(lead.stage)
  const lost = lead.stage === "lost"
  const next = nextStep(lead.stage)

  return (
    <section className="glass rounded-[var(--radius-card)] p-5" aria-label="Customer journey">
      <div className="mb-5 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">Customer journey</h2>
          <p className="text-xs text-muted">{LEAD_STAGES[lead.stage]?.label}{lost ? `: ${lead.lost_reason}` : current >= 0 && ` · ${PHASES[current].todo}`}</p>
        </div>
        <EditButton label="Edit lead" onClick={() => setEditing(lead)} />
      </div>
      <ol className="flex">
        {PHASES.map((p, i) => {
          const done = i < current || lead.stage === "converted"
          const Icon = done ? Check : p.icon
          return (
            <li key={p.key} aria-current={i === current ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
              {i > 0 && (
                <span className="absolute top-5 right-1/2 h-0.5 w-full bg-line">
                  <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: i <= current ? 1 : 0 }} transition={{ delay: i * 0.08 }} className="block h-full origin-left bg-iris-500" />
                </span>
              )}
              <span className={cn("relative z-10 grid h-10 w-10 place-items-center rounded-full ring-4 ring-white", done ? "bg-mint-500 text-white" : i === current ? "bg-iris-500 text-white shadow-[var(--shadow-glow)]" : "bg-[#f1f0f4] text-muted")}>
                <Icon className="h-4 w-4" />
              </span>
              <span className={cn("w-full truncate text-[11px] font-semibold sm:text-xs", i === current ? "text-ink" : "text-muted")}>{p.label}</span>
            </li>
          )
        })}
      </ol>
      {lead.stage !== "converted" && (
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line/70 pt-4">
          {lost ? (
            <Button size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => move(lead, "contacted")}>Revive lead</Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" icon={<CircleX className="h-3.5 w-3.5" />} onClick={() => setLosing(lead)}>Mark lost</Button>
              {next && <Button size="sm" onClick={() => move(lead, next.stage)}>{next.label} <ArrowRight className="h-3.5 w-3.5" /></Button>}
            </>
          )}
        </div>
      )}
      <LeadSheet lead={editing} onClose={() => setEditing(null)} />
      <LostSheet lead={losing} onClose={() => setLosing(null)} />
    </section>
  )
}
