"use client"

import { motion } from "motion/react"
import { Building2, CalendarCheck, FileText, Handshake, ListChecks, MessageCircle, Phone, Send, Shuffle, Sparkles, Target, UserPlus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { EditButton } from "@/components/ui/edit-button"
import { Textarea } from "@/components/ui/field"
import { Segmented } from "@/components/ui/segmented"
import { useAuth, useCan } from "@/features/auth/store"
import { useApi, useWrite } from "@/lib/api/hooks"
import { ago } from "@/lib/format"
import type { Activity } from "@/types/api"

const ICON: Record<string, typeof Phone> = {
  call: Phone, whatsapp: MessageCircle, note: FileText, meeting: CalendarCheck, visit: Building2, stage: Shuffle,
  assignment: UserPlus, lead: Sparkles, share: Send, deal: Handshake, negotiation: Handshake, requirement: Target, followup: ListChecks,
}

const WRITTEN = ["call", "meeting", "note"]

function EditEntry({ entry, onClose }: { entry: Activity; onClose: () => void }) {
  const [kind, setKind] = useState(entry.kind)
  const [summary, setSummary] = useState(entry.summary)
  const save = useWrite({ method: "PATCH", path: `/activities/${entry.id}`, invalidate: ["timeline"], success: "Entry updated" })
  return (
    <div className="space-y-2">
      <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: "call", label: "Call" }, { value: "meeting", label: "Meeting" }, { value: "note", label: "Note" }]} />
      <Textarea autoFocus aria-label="Entry text" value={summary} onChange={(e) => setSummary(e.target.value)} className="min-h-16" />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button size="sm" loading={save.isPending} disabled={!summary.trim()} onClick={() => save.mutate({ kind, summary }, { onSuccess: onClose })}>Save</Button>
      </div>
    </div>
  )
}

export function Timeline({ contactId }: { contactId: number }) {
  const { data = [] } = useApi<Activity[]>(["timeline", contactId], `/contacts/${contactId}/timeline`)
  const me = useAuth((s) => s.user?.id)
  const isLead = useCan("leads.assign")
  const [editing, setEditing] = useState<number | null>(null)
  const [kind, setKind] = useState("call")
  const [text, setText] = useState("")
  const log = useWrite({ path: "/activities", invalidate: ["timeline", "leads"], success: "Logged" })

  const submit = async () => {
    if (!text.trim()) return
    await log.mutateAsync({ contact_id: contactId, kind, summary: text })
    setText("")
  }

  return (
    <Card>
      <CardHeader title="Interaction timeline" hint="Every call, message, visit and change, newest first" />
      <div className="mb-5 rounded-2xl bg-white/70 p-3 ring-1 ring-line/70">
        <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: "call", label: "Call" }, { value: "meeting", label: "Meeting" }, { value: "note", label: "Note" }]} />
        <Textarea value={text} onChange={(e) => setText(e.target.value)} className="mt-2 min-h-16 border-0 bg-transparent px-1 focus:ring-0" placeholder="What happened? Outcome, objections, next step..." />
        <div className="flex justify-end"><Button size="sm" loading={log.isPending} onClick={submit}>Log it</Button></div>
      </div>
      <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-line">
        {data.map((a, i) => {
          const Icon = ICON[a.kind] ?? FileText
          return (
            <motion.li key={a.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }} className="relative flex gap-3">
              <span className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-iris-500 ring-1 ring-line"><Icon className="h-3.5 w-3.5" /></span>
              <div className="min-w-0 flex-1 pt-1">
                {editing === a.id ? <EditEntry entry={a} onClose={() => setEditing(null)} /> : (
                  <>
                    <p className="text-[13px] leading-snug break-words text-ink">{a.summary}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{a.user?.name ?? "System"} · {ago(a.at)}</p>
                  </>
                )}
              </div>
              {editing !== a.id && WRITTEN.includes(a.kind) && a.user && (a.user.id === me || isLead) && <EditButton label="Edit entry" onClick={() => setEditing(a.id)} />}
            </motion.li>
          )
        })}
      </ol>
    </Card>
  )
}
