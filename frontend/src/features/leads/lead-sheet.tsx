"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select } from "@/components/ui/field"
import { Grid } from "@/components/ui/form-section"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useApi, useWrite } from "@/lib/api/hooks"
import { PHASES } from "@/lib/journey"
import { LEAD_STAGES, SOURCES } from "@/lib/labels"
import type { Lead, Requirement } from "@/types/api"

export function LeadSheet({ lead, onClose }: { lead: Lead | null; onClose: () => void }) {
  return (
    <Sheet open={!!lead} onClose={onClose} title={lead ? `Edit lead: ${lead.contact.name}` : ""} description="Name and phone live on the customer's profile.">
      {lead && <LeadForm lead={lead} onClose={onClose} />}
    </Sheet>
  )
}

function LeadForm({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const canAssign = useCan("leads.assign")
  const { active } = useTeam()
  const requirements = useApi<Requirement[]>(["requirements", lead.contact.id], `/contacts/${lead.contact.id}/requirements`)
  const [f, setF] = useState({
    stage: lead.stage, priority: lead.priority, source: lead.source, lost_reason: lead.lost_reason,
    requirement_id: String(lead.requirement_id ?? ""), assigned_to_id: String(lead.assigned_to?.id ?? ""),
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const save = useWrite<Record<string, unknown>>({ method: "PATCH", path: `/leads/${lead.id}`, invalidate: ["leads", "contacts", "dashboard", "timeline"], success: "Lead updated" })

  const submit = () => {
    const body: Record<string, unknown> = { stage: f.stage, priority: f.priority, source: f.source, requirement_id: f.requirement_id ? Number(f.requirement_id) : null }
    if (f.stage === "lost") body.lost_reason = f.lost_reason
    if (canAssign && f.assigned_to_id) body.assigned_to_id = Number(f.assigned_to_id)
    save.mutate(body, { onSuccess: onClose })
  }

  return (
    <div className="space-y-4">
      <Field label="Where they are now">
        <Select value={f.stage} onChange={set("stage")}>
          {PHASES.map((p) => <optgroup key={p.key} label={p.label}>{p.stages.map((s) => <option key={s} value={s}>{LEAD_STAGES[s].label}</option>)}</optgroup>)}
          <optgroup label="Closed"><option value="lost">Lost</option></optgroup>
        </Select>
      </Field>
      {f.stage === "lost" && <Field label="Reason it was lost"><Input voice value={f.lost_reason} onChange={set("lost_reason")} maxLength={120} /></Field>}
      <Grid cols={2}>
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")}><option value="hot">Hot</option><option value="warm">Warm</option><option value="cold">Cold</option></Select></Field>
        <Field label="Source"><Select value={f.source} onChange={set("source")}>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      </Grid>
      <Field label="Main requirement">
        <Select value={f.requirement_id} onChange={set("requirement_id")}>
          <option value="">Not linked</option>
          {requirements.data?.map((r) => <option key={r.id} value={r.id}>{r.label || `${r.transaction} requirement`}</option>)}
        </Select>
      </Field>
      {canAssign && (
        <Field label="Handled by">
          <Select value={f.assigned_to_id} onChange={set("assigned_to_id")}>
            {!f.assigned_to_id && <option value="">Nobody yet</option>}
            {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        </Field>
      )}
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={save.isPending} disabled={f.stage === "lost" && !f.lost_reason.trim()} onClick={submit}>Save changes</Button>
      </SheetActions>
    </div>
  )
}
