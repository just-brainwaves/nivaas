"use client"

import { addDays, setHours, setMinutes } from "date-fns"
import { CalendarPlus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { ContactPicker, PropertyPicker } from "@/features/pickers/pickers"
import { useWrite } from "@/lib/api/hooks"
import { toLocalInput } from "@/lib/format"

type Props = { open: boolean; onClose: () => void; contactId?: number; propertyId?: number }

export function ScheduleVisitSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Plan a site visit" description="The assigned employee gets a notification and the lead moves to the visit stage.">
      <ScheduleForm {...props} />
    </Sheet>
  )
}

function ScheduleForm({ onClose, contactId, propertyId }: Props) {
  const [buyer, setBuyer] = useState<number | null>(contactId ?? null)
  const [property, setProperty] = useState<number | null>(propertyId ?? null)
  const [at, setAt] = useState(() => toLocalInput(setMinutes(setHours(addDays(new Date(), 1), 11), 0)))
  const [point, setPoint] = useState("")
  const save = useWrite({ path: "/visits", invalidate: ["visits", "dashboard", "timeline", "leads"], success: "Site visit scheduled" })

  const submit = async () => {
    if (!buyer || !property) return
    await save.mutateAsync({ contact_id: buyer, property_id: property, scheduled_at: at, meeting_point: point })
    onClose()
  }

  return (
    <div className="space-y-5">
      {!contactId && <Field label="Buyer"><ContactPicker value={buyer} onChange={(c) => setBuyer(c.id)} /></Field>}
      {!propertyId && <Field label="Property"><PropertyPicker value={property} onChange={(p) => setProperty(p.id)} /></Field>}
      <Field label="Date and time"><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
      <Field label="Meeting point" hint="Defaults to the society name"><Input value={point} onChange={(e) => setPoint(e.target.value)} placeholder="Society gate" /></Field>
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button icon={<CalendarPlus className="h-4 w-4" />} loading={save.isPending} disabled={!buyer || !property} onClick={submit}>Schedule visit</Button>
      </SheetActions>
    </div>
  )
}
