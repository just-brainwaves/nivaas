"use client"

import { LocateFixed, Star } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { MetaBadge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea } from "@/components/ui/field"
import { Segmented } from "@/components/ui/segmented"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useWrite } from "@/lib/api/hooks"
import { VISIT_STATUS } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { when } from "@/lib/format"
import type { Visit } from "@/types/api"
import { ScheduleForm } from "./schedule-sheet"
import { isPast, nowLocal } from "@/lib/validate"

/** One visit, two things to change: how it went, and the plan itself. */
export function VisitSheet({ visit, onClose }: { visit: Visit | null; onClose: () => void }) {
  return (
    <Sheet open={!!visit} onClose={onClose} title={visit ? `${visit.contact.name} at ${visit.property.title}` : ""} description={visit ? `${when(visit.scheduled_at)} · with ${visit.user.name}` : ""}>
      {visit && <VisitTabs visit={visit} onClose={onClose} />}
    </Sheet>
  )
}

function VisitTabs({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const [tab, setTab] = useState<"outcome" | "plan">("outcome")
  return (
    <>
      <Segmented className="mb-5" size="sm" value={tab} onChange={setTab} options={[{ value: "outcome", label: "Outcome" }, { value: "plan", label: "Edit plan" }]} />
      {tab === "outcome" ? <OutcomeForm visit={visit} onClose={onClose} /> : <ScheduleForm initial={visit} onClose={onClose} />}
    </>
  )
}

function OutcomeForm({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const [form, setForm] = useState(() => ({
    status: visit.status === "scheduled" || visit.status === "confirmed" ? "completed" : visit.status,
    interest: visit.interest ?? 0, feedback: visit.feedback, objections: visit.objections, next_action: visit.next_action, followup_at: "",
  }))

  const save = useWrite<Record<string, unknown>>({ method: "PATCH", path: () => `/visits/${visit.id}`, invalidate: ["visits", "dashboard", "timeline", "followups"], success: "Visit updated" })
  const checkIn = useWrite<Record<string, unknown>>({ path: () => `/visits/${visit.id}/check-in`, invalidate: ["visits"], success: "Checked in" })

  const doCheckIn = () => {
    if (!navigator.geolocation) return checkIn.mutate({})
    navigator.geolocation.getCurrentPosition(
      (pos) => checkIn.mutate({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => { toast("Checked in without location"); checkIn.mutate({}) },
      { timeout: 6000 },
    )
  }

  return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <MetaBadge map={VISIT_STATUS} value={visit.status} />
          {visit.checked_in_at && <span className="text-xs text-mint-600">Checked in at {when(visit.checked_in_at)}</span>}
        </div>
        <p className="rounded-xl bg-ink/[0.03] px-3 py-2 text-xs text-muted">Location is captured only when you check in and allow it. It is used to confirm the visit, nothing else.</p>
        <Field label="Outcome">
          <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {Object.entries(VISIT_STATUS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
          </Select>
        </Field>
        <Field label="How interested were they?">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setForm({ ...form, interest: n })} aria-label={`${n} of 5`}>
                <Star className={cn("h-7 w-7 transition", n <= form.interest ? "fill-sun-500 text-sun-500" : "text-line")} />
              </button>
            ))}
          </div>
        </Field>
        <Field label="Feedback"><Textarea value={form.feedback} onChange={(e) => setForm({ ...form, feedback: e.target.value })} placeholder="Loved the balcony view" /></Field>
        <Field label="Objections"><Input voice value={form.objections} onChange={(e) => setForm({ ...form, objections: e.target.value })} placeholder="Price, parking, distance" /></Field>
        <Field label="Next action"><Input voice value={form.next_action} onChange={(e) => setForm({ ...form, next_action: e.target.value })} placeholder="Share two more options nearby" /></Field>
        <Field label="Follow up on" hint="Creates a follow up automatically" error={isPast(form.followup_at) ? "Pick a future time" : undefined}><Input type="datetime-local" min={nowLocal()} value={form.followup_at} onChange={(e) => setForm({ ...form, followup_at: e.target.value })} /></Field>
        <SheetActions>
          {!visit.checked_in_at && <Button variant="secondary" icon={<LocateFixed className="h-4 w-4" />} loading={checkIn.isPending} onClick={doCheckIn}>Check in</Button>}
          <Button loading={save.isPending} disabled={isPast(form.followup_at)} onClick={() => save.mutate({ ...form, interest: form.interest || null, followup_at: form.followup_at || null }, { onSuccess: onClose })}>Save outcome</Button>
        </SheetActions>
      </div>
  )
}
