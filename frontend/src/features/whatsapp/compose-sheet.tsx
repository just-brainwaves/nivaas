"use client"

import { Send } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Select, Textarea } from "@/components/ui/field"
import { Sheet } from "@/components/ui/sheet"
import { useApi, useWrite } from "@/lib/api/hooks"

type Template = { id: number; name: string; body: string }

export function ComposeSheet({ open, onClose, contactId, name, optedIn }: { open: boolean; onClose: () => void; contactId: number; name: string; optedIn: boolean }) {
  const [body, setBody] = useState("")
  const [template, setTemplate] = useState("")
  const templates = useApi<Template[]>(["whatsapp", "templates"], open ? "/whatsapp/templates" : null)
  const send = useWrite({ path: "/whatsapp/send", invalidate: ["whatsapp", "timeline"], success: "Message sent" })

  const submit = async () => {
    await send.mutateAsync(template ? { contact_id: contactId, template_id: Number(template) } : { contact_id: contactId, body })
    setBody("")
    setTemplate("")
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`WhatsApp ${name}`}
      description="Sent from the company number through the official WhatsApp Business API."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button icon={<Send className="h-4 w-4" />} loading={send.isPending} disabled={!body && !template} onClick={submit}>Send</Button></>}
    >
      <div className="space-y-4">
        {!optedIn && <p className="rounded-xl bg-sun-50 px-3 py-2 text-xs text-sun-600">This customer has not recorded WhatsApp consent yet. Confirm before messaging.</p>}
        <Field label="Start from an approved template">
          <Select value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">Write my own message</option>
            {templates.data?.map((t) => <option key={t.id} value={t.id}>{t.name.replaceAll("_", " ")}</option>)}
          </Select>
        </Field>
        {template ? (
          <p className="rounded-2xl bg-mint-50 p-4 text-sm leading-relaxed text-ink-soft">{templates.data?.find((t) => String(t.id) === template)?.body}</p>
        ) : (
          <Field label="Message"><Textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} placeholder={`Namaste ${name.split(" ")[0]},`} /></Field>
        )}
      </div>
    </Sheet>
  )
}
