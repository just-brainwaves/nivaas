"use client"

import { Building, Mic, MessageCircle, Pencil, Tags } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Field, Input, Select, Toggle } from "@/components/ui/field"
import { useCan } from "@/features/auth/store"
import { useCategories } from "@/features/masters/hooks"
import { cn } from "@/lib/cn"
import { useApi, useWrite } from "@/lib/api/hooks"
import { request } from "@/lib/api/client"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

const STANDARD_TYPES: [string, string, boolean][] = [
  ["Residential Apartment", "residential", true], ["Independent House", "residential", true], ["Villa / Bungalow", "residential", true],
  ["Builder Floor", "residential", true], ["Residential Plot", "land", false], ["Agricultural Land", "land", false],
  ["Commercial Shop", "commercial", false], ["Office Space", "commercial", false], ["Showroom", "commercial", false],
  ["Commercial Building", "commercial", false], ["Industrial Property", "industrial", false],
]

const BLANK = { id: 0, name: "", group: "residential", has_bhk: true, is_active: true }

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
  const [category, setCategory] = useState(BLANK)
  const saveCategory = useWrite<Record<string, unknown>>({ method: category.id ? "PUT" : "POST", path: category.id ? `/categories/${category.id}` : "/categories", invalidate: ["categories", "properties"], success: category.id ? "Category updated" : "Category added", queueable: false })
  const client = useQueryClient()
  const [seeding, setSeeding] = useState(false)
  const addStandard = async () => {
    setSeeding(true)
    try {
      for (const [name, group, has_bhk] of STANDARD_TYPES) await request("/categories", { method: "POST", body: { name, group, has_bhk, is_active: true } })
      toast.success("Standard property types added")
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      client.invalidateQueries({ queryKey: ["categories"] })
      setSeeding(false)
    }
  }
  const submitCategory = () => saveCategory.mutate({ name: category.name, group: category.group, has_bhk: category.id ? category.has_bhk : category.group === "residential", is_active: category.is_active }, { onSuccess: () => setCategory(BLANK) })

  const [loadingDemo, setLoadingDemo] = useState(false)
  const loadDemo = async () => {
    if (!window.confirm("Load sample listings, buyers, sellers, deals and a team so you can demo every feature? This only works while there are no listings.")) return
    setLoadingDemo(true)
    const progress = toast.loading("Loading sample data. This can take 2 to 4 minutes, keep this page open.")
    try {
      await request("/demo-data", { method: "POST" })
      for (let i = 0; i < 160; i++) {
        await new Promise((r) => setTimeout(r, 3000))
        const st = await request<{ status: string; message: string; properties: number }>("/demo-data")
        if (st.status === "error") throw new Error(st.message || "Sample data could not be loaded")
        if (st.status === "done" || (st.status === "idle" && st.properties > 0)) {
          toast.success(`Sample business loaded with ${st.properties} listings`, { id: progress })
          client.clear()
          setTimeout(() => window.location.assign("/"), 800)
          return
        }
      }
      throw new Error("Still working. Refresh in a few minutes.")
    } catch (error) {
      toast.error((error as Error).message, { id: progress })
    } finally {
      setLoadingDemo(false)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {canEdit && (
        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-sm font-semibold">Demo with sample data</p>
              <p className="text-xs text-muted">Fills an empty business with a year of realistic Vadodara listings, buyers, visits, deals and team activity. Sample staff sign in with password nivaas123.</p>
            </div>
            <Button variant="secondary" loading={loadingDemo} onClick={loadDemo}>Load sample data</Button>
          </div>
        </Card>
      )}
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
        {categories.length === 0 && canEdit && (
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-dashed border-iris-200 bg-iris-50/50 p-4 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm text-ink-soft">No property types yet. Listings need at least one. Add the usual Indian set in one go, or create your own below.</p>
            <Button variant="secondary" loading={seeding} onClick={addStandard}>Add standard types</Button>
          </div>
        )}
        <div className="mb-4 flex flex-wrap gap-1.5">{categories.map((c) => (
          <button key={c.id} type="button" disabled={!canEdit} onClick={() => setCategory({ id: c.id, name: c.name, group: c.group, has_bhk: c.has_bhk, is_active: c.is_active })} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition", category.id === c.id ? "bg-iris-500 text-white" : "bg-iris-50 text-iris-600 enabled:hover:bg-iris-100", !c.is_active && "opacity-50")}>
            {c.name}{canEdit && <Pencil className="h-3 w-3" />}
          </button>
        ))}</div>
        {canEdit && (
          <div className="space-y-3">
          {category.id > 0 && <div className="flex flex-wrap gap-5"><Toggle checked={category.has_bhk} onChange={(has_bhk) => setCategory({ ...category, has_bhk })} label="Has BHK" /><Toggle checked={category.is_active} onChange={(is_active) => setCategory({ ...category, is_active })} label="Active" /></div>}
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <Input placeholder="New category" value={category.name} onChange={(e) => setCategory({ ...category, name: e.target.value })} />
            <div className="w-40"><Select value={category.group} onChange={(e) => setCategory({ ...category, group: e.target.value })}><option value="residential">Residential</option><option value="commercial">Commercial</option><option value="land">Land</option><option value="industrial">Industrial</option></Select></div>
            {category.id > 0 && <Button variant="ghost" onClick={() => setCategory(BLANK)}>Cancel</Button>}
            <Button disabled={category.name.trim().length < 2} loading={saveCategory.isPending} onClick={submitCategory}>{category.id ? "Save" : "Add"}</Button>
          </div>
          </div>
        )}
      </Card>
    </div>
  )
}
