"use client"

import { addDays, setHours, setMinutes } from "date-fns"
import { BellPlus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea } from "@/components/ui/field"
import { Segmented } from "@/components/ui/segmented"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useWrite } from "@/lib/api/hooks"
import { toDate, toLocalInput } from "@/lib/format"
import type { FollowUp } from "@/types/api"
import { isPast, nowLocal } from "@/lib/validate"

const PRESETS = [
  { value: "later", label: "In 3 hours", at: () => new Date(Date.now() + 3 * 3600_000) },
  { value: "tomorrow", label: "Tomorrow 11 am", at: () => setMinutes(setHours(addDays(new Date(), 1), 11), 0) },
  { value: "week", label: "Next week", at: () => setMinutes(setHours(addDays(new Date(), 7), 11), 0) },
]

type Props = { open: boolean; onClose: () => void; contactId: number; name: string; initial?: FollowUp }

export function FollowUpSheet(props: Props) {
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title={props.initial ? `Edit follow up with ${props.name}` : `Follow up with ${props.name}`}
      description="You will see it in today's list and get nudged if it goes overdue."
    >
      <FollowUpForm {...props} />
    </Sheet>
  )
}

function FollowUpForm({ onClose, contactId, initial }: Props) {
  const canAssign = useCan("leads.assign")
  const { active } = useTeam()
  const done = initial?.status === "done"
  const [channel, setChannel] = useState(initial?.channel ?? "call")
  const [at, setAt] = useState(() => toLocalInput(initial ? toDate(initial.due_at) : PRESETS[1].at()))
  const [note, setNote] = useState(initial?.note ?? "")
  const [outcome, setOutcome] = useState(initial?.outcome ?? "")
  const [owner, setOwner] = useState(initial ? String(initial.user.id) : "")
  const save = useWrite<Record<string, unknown>>({
    method: initial ? "PATCH" : "POST",
    path: initial ? `/followups/${initial.id}` : "/followups",
    invalidate: ["followups", "timeline", "dashboard", "leads"],
    success: initial ? "Follow up updated" : "Follow up scheduled",
  })

  const atChanged = !initial || at !== toLocalInput(toDate(initial.due_at))
  const submit = (extra: Record<string, unknown> = {}) => {
    if (atChanged && isPast(at)) return
    const body: Record<string, unknown> = { channel, note, ...extra }
    if (atChanged) body.due_at = at
    if (!initial) body.contact_id = contactId
    if (done) body.outcome = outcome
    if (canAssign && owner) body.user_id = Number(owner)
    save.mutate(body, { onSuccess: onClose })
  }

  return (
    <div className="space-y-5">
      <Field label="How">
        <Segmented value={channel} onChange={setChannel} options={[{ value: "call", label: "Call" }, { value: "whatsapp", label: "WhatsApp" }, { value: "meeting", label: "Meeting" }]} />
      </Field>
      <div>
        <Field label="When" error={atChanged && isPast(at) ? "This time has already passed" : undefined}><Input type="datetime-local" min={done ? undefined : nowLocal()} value={at} onChange={(e) => setAt(e.target.value)} /></Field>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.value} type="button" onClick={() => setAt(toLocalInput(p.at()))} className="rounded-full bg-iris-50 px-3 py-1.5 text-xs font-semibold text-iris-600 hover:bg-iris-100">{p.label}</button>
          ))}
        </div>
      </div>
      <Field label="What to discuss"><Textarea maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Share the two new Gotri options" /></Field>
      {done && <Field label="Outcome"><Textarea maxLength={240} value={outcome} onChange={(e) => setOutcome(e.target.value)} /></Field>}
      {canAssign && (
        <Field label="Who follows up">
          <Select value={owner} onChange={(e) => setOwner(e.target.value)}>
            {!initial && <option value="">Me</option>}
            {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        </Field>
      )}
      <SheetActions>
        {done && <Button variant="secondary" className="mr-auto" onClick={() => submit({ status: "pending" })}>Reopen</Button>}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button icon={<BellPlus className="h-4 w-4" />} loading={save.isPending} disabled={!at} onClick={() => submit()}>{initial ? "Save changes" : "Schedule"}</Button>
      </SheetActions>
    </div>
  )
}
