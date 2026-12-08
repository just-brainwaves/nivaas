"use client"

import { addDays, setHours, setMinutes } from "date-fns"
import { CalendarPlus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select } from "@/components/ui/field"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { ContactPicker, PropertyPicker } from "@/features/pickers/pickers"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useWrite } from "@/lib/api/hooks"
import { toDate, toLocalInput } from "@/lib/format"
import type { Visit } from "@/types/api"
import { isPast, nowLocal } from "@/lib/validate"

type Props = { open: boolean; onClose: () => void; contactId?: number; propertyId?: number; initial?: Visit }

export function ScheduleVisitSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.initial ? "Edit site visit" : "Plan a site visit"} description={props.initial ? props.initial.contact.name : "The assigned employee gets a notification and the lead moves to the visit stage."}>
      <ScheduleForm {...props} />
    </Sheet>
  )
}

/** Used for planning a new visit and for changing one that exists. */
export function ScheduleForm({ onClose, contactId, propertyId, initial }: Omit<Props, "open">) {
  const canAssign = useCan("leads.assign")
  const { active } = useTeam()
  const [changing, setChanging] = useState(!initial)
  const [owner, setOwner] = useState(initial ? String(initial.user.id) : "")
  const [buyer, setBuyer] = useState<number | null>(initial?.contact.id ?? contactId ?? null)
  const [property, setProperty] = useState<number | null>(initial?.property.id ?? propertyId ?? null)
  const [at, setAt] = useState(() => toLocalInput(initial ? toDate(initial.scheduled_at) : setMinutes(setHours(addDays(new Date(), 1), 11), 0)))
  const [point, setPoint] = useState(initial?.meeting_point ?? "")
  const save = useWrite<Record<string, unknown>>({ method: initial ? "PATCH" : "POST", path: initial ? `/visits/${initial.id}` : "/visits", invalidate: ["visits", "dashboard", "timeline", "leads"], success: initial ? "Visit updated" : "Site visit scheduled" })

  const atChanged = !initial || at !== toLocalInput(toDate(initial.scheduled_at))
  const submit = () => {
    if (!buyer || !property || (atChanged && isPast(at))) return
    const body: Record<string, unknown> = { property_id: property, meeting_point: point.trim() }
    if (atChanged) body.scheduled_at = at
    if (!initial) body.contact_id = buyer
    if (canAssign && owner) body.user_id = Number(owner)
    save.mutate(body, { onSuccess: onClose })
  }

  return (
    <div className="space-y-5">
      {!contactId && !initial && <Field label="Buyer"><ContactPicker value={buyer} onChange={(c) => setBuyer(c.id)} /></Field>}
      {!changing && initial && (
        <div className="flex items-center gap-3 rounded-2xl bg-ink/[0.03] px-3.5 py-3">
          <div className="min-w-0 flex-1"><p className="text-xs text-muted">Property</p><p className="truncate text-sm font-semibold">{initial.property.title}</p></div>
          <Button size="sm" variant="soft" onClick={() => setChanging(true)}>Change</Button>
        </div>
      )}
      {!propertyId && changing && <Field label="Property"><PropertyPicker value={property} onChange={(p) => setProperty(p.id)} /></Field>}
      <Field label="Date and time" error={atChanged && isPast(at) ? "This time has already passed" : undefined}><Input type="datetime-local" min={nowLocal()} value={at} onChange={(e) => setAt(e.target.value)} /></Field>
      <Field label="Meeting point" hint="Defaults to the society name"><Input voice value={point} onChange={(e) => setPoint(e.target.value)} placeholder="Society gate" /></Field>
      {canAssign && (
        <Field label="Who goes along">
          <Select value={owner} onChange={(e) => setOwner(e.target.value)}>
            {!initial && <option value="">The customer&apos;s owner</option>}
            {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        </Field>
      )}
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button icon={<CalendarPlus className="h-4 w-4" />} loading={save.isPending} disabled={!buyer || !property || !at || (atChanged && isPast(at))} onClick={submit}>{initial ? "Save changes" : "Schedule visit"}</Button>
      </SheetActions>
    </div>
  )
}
