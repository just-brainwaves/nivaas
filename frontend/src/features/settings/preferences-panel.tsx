"use client"

import { Building, Mic, MessageCircle, Tags } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Field, Input, Select, Toggle } from "@/components/ui/field"
import { useCan } from "@/features/auth/store"
import { useCategories } from "@/features/masters/hooks"
import { useApi, useWrite } from "@/lib/api/hooks"

type Prefs = Record<string, string | number | boolean>

/** Local edits layered over the saved value, so nothing needs syncing in an effect. */
function useSetting(key: string) {
  const { data } = useApi<Prefs>(["settings", key], `/settings/${key}`)
  const [edits, setEdits] = useState<Prefs>({})
  const draft = { ...(data ?? {}), ...edits }
  const save = useWrite<Prefs>({ method: "PUT", path: `/settings/${key}`, invalidate: ["settings"], success: "Saved", queueable: false })
  return { draft, setDraft: (next: Prefs) => setEdits(next), save }
}

export function PreferencesPanel() {
  const canEdit = useCan("settings.manage")
  const company = useSetting("company")
  const whatsapp = useSetting("whatsapp")
  const assistant = useSetting("assistant")
  const { categories } = useCategories()
  const [category, setCategory] = useState({ name: "", group: "residential" })
  const addCategory = useWrite({ path: "/categories", invalidate: ["categories"], success: "Category added", queueable: false })

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title="Company" icon={<Building className="h-4 w-4" />} />
        <div className="space-y-4">
          <Field label="Business name"><Input value={String(company.draft.name ?? "")} onChange={(e) => company.setDraft({ ...company.draft, name: e.target.value })} /></Field>
          <Field label="Default brokerage (%)"><Input type="number" step="0.1" value={String(company.draft.default_brokerage_pct ?? "")} onChange={(e) => company.setDraft({ ...company.draft, default_brokerage_pct: Number(e.target.value) })} /></Field>
          {canEdit && <Button size="sm" loading={company.save.isPending} onClick={() => company.save.mutate(company.draft)}>Save</Button>}
        </div>
      </Card>
      <Card>
        <CardHeader title="WhatsApp automation" icon={<MessageCircle className="h-4 w-4" />} hint="API keys live on the server, never in the browser" />
        <div className="space-y-4">
          <Toggle checked={Boolean(whatsapp.draft.auto_create_leads)} onChange={(v) => whatsapp.setDraft({ ...whatsapp.draft, auto_create_leads: v })} label="Create a lead when an unknown number writes in" />
          <Toggle checked={Boolean(whatsapp.draft.auto_reply)} onChange={(v) => whatsapp.setDraft({ ...whatsapp.draft, auto_reply: v })} label="Send the approved acknowledgement automatically" />
          {canEdit && <Button size="sm" loading={whatsapp.save.isPending} onClick={() => whatsapp.save.mutate(whatsapp.draft)}>Save</Button>}
        </div>
      </Card>
      <Card>
        <CardHeader title="Voice assistant privacy" icon={<Mic className="h-4 w-4" />} />
        <div className="space-y-4">
          <p className="text-sm text-muted">Recordings are transcribed in memory and never stored. Only the text of each conversation is kept, and you can clear it from the assistant at any time.</p>
          <Toggle checked={Boolean(assistant.draft.speak_replies)} onChange={(v) => assistant.setDraft({ ...assistant.draft, speak_replies: v })} label="Speak replies aloud by default" />
          {canEdit && <Button size="sm" loading={assistant.save.isPending} onClick={() => assistant.save.mutate(assistant.draft)}>Save</Button>}
        </div>
      </Card>
      <Card>
        <CardHeader title="Property categories" icon={<Tags className="h-4 w-4" />} />
        <div className="mb-4 flex flex-wrap gap-1.5">{categories.map((c) => <span key={c.id} className="rounded-full bg-iris-50 px-3 py-1 text-xs font-semibold text-iris-600">{c.name}</span>)}</div>
        {canEdit && (
          <div className="flex gap-2">
            <Input placeholder="New category" value={category.name} onChange={(e) => setCategory({ ...category, name: e.target.value })} />
            <div className="w-40"><Select value={category.group} onChange={(e) => setCategory({ ...category, group: e.target.value })}><option value="residential">Residential</option><option value="commercial">Commercial</option><option value="land">Land</option><option value="industrial">Industrial</option></Select></div>
            <Button disabled={!category.name} onClick={async () => { await addCategory.mutateAsync({ ...category, has_bhk: category.group === "residential" }); setCategory({ name: "", group: "residential" }) }}>Add</Button>
          </div>
        )}
      </Card>
    </div>
  )
}
