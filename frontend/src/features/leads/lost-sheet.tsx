"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import type { Lead } from "@/types/api"
import { useMoveLead } from "./use-move-lead"

export const LOST_REASONS = ["Budget mismatch", "Bought elsewhere", "Plan postponed", "Not reachable"]

export function LostSheet({ lead, onClose }: { lead: Lead | null; onClose: () => void }) {
  return (
    <Sheet open={!!lead} onClose={onClose} title="Why was this lead lost?" description="The reason stays on record. You can revive the lead anytime.">
      {lead && <LostForm lead={lead} onClose={onClose} />}
    </Sheet>
  )
}

function LostForm({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [reason, setReason] = useState("")
  const move = useMoveLead()
  return (
    <div>
      <Field label="Reason"><Input voice value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Budget mismatch" maxLength={120} /></Field>
      <div className="mt-3 flex flex-wrap gap-2">
        {LOST_REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full bg-ink/5 px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-ink/10">{r}</button>)}
      </div>
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={!reason.trim()} onClick={() => { void move(lead, "lost", reason.trim()); onClose() }}>Mark lost</Button>
      </SheetActions>
    </div>
  )
}
