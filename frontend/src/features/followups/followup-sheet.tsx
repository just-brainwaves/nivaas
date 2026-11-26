"use client"

import { addDays, setHours, setMinutes } from "date-fns"
import { BellPlus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Textarea } from "@/components/ui/field"
import { Segmented } from "@/components/ui/segmented"
import { Sheet } from "@/components/ui/sheet"
import { useWrite } from "@/lib/api/hooks"
import { toLocalInput } from "@/lib/format"

const PRESETS = [
  { value: "later", label: "In 3 hours", at: () => new Date(Date.now() + 3 * 3600_000) },
  { value: "tomorrow", label: "Tomorrow 11 am", at: () => setMinutes(setHours(addDays(new Date(), 1), 11), 0) },
  { value: "week", label: "Next week", at: () => setMinutes(setHours(addDays(new Date(), 7), 11), 0) },
]

export function FollowUpSheet({ open, onClose, contactId, name }: { open: boolean; onClose: () => void; contactId: number; name: string }) {
  const [channel, setChannel] = useState("call")
  const [at, setAt] = useState(toLocalInput(PRESETS[1].at()))
  const [note, setNote] = useState("")
  const save = useWrite({ path: "/followups", invalidate: ["followups", "timeline", "dashboard", "leads"], success: "Follow up scheduled" })

  const submit = async () => {
    await save.mutateAsync({ contact_id: contactId, due_at: at, channel, note })
    setNote("")
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Follow up with ${name}`}
      description="You will see it in today's list and get nudged if it goes overdue."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button icon={<BellPlus className="h-4 w-4" />} loading={save.isPending} onClick={submit}>Schedule</Button></>}
    >
      <div className="space-y-5">
        <Field label="How">
          <Segmented value={channel} onChange={setChannel} options={[{ value: "call", label: "Call" }, { value: "whatsapp", label: "WhatsApp" }, { value: "meeting", label: "Meeting" }]} />
        </Field>
        <Field label="When">
          <div className="mb-2 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.value} type="button" onClick={() => setAt(toLocalInput(p.at()))} className="rounded-full bg-iris-50 px-3 py-1.5 text-xs font-semibold text-iris-600 hover:bg-iris-100">{p.label}</button>
            ))}
          </div>
          <Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </Field>
        <Field label="What to discuss"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Share the two new Gotri options" /></Field>
      </div>
    </Sheet>
  )
}
