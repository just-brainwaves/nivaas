"use client"

import { cn } from "@/lib/cn"
import { AlertTriangle, Building2, Camera, IndianRupee, MapPin, Ruler, Sparkles } from "lucide-react"
import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/field"
import { FormSection, Grid, PickChips } from "@/components/ui/form-section"
import { useCan } from "@/features/auth/store"
import { useCategories, useLocalities } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { ApiError } from "@/lib/api/client"
import { send } from "@/lib/offline/outbox"
import { FURNISHING, ZONES } from "@/lib/labels"
import { inr } from "@/lib/format"
import type { Contact, Page, Property } from "@/types/api"
import { AMENITIES, toDraft, toPayload, type PropertyDraft } from "./defaults"
import { PhotosField } from "./photos-field"

type Dupe = { id: number; code: string; title: string }

export function PropertyForm({ initial, onSaved }: { initial?: Property; onSaved: (property: Property | null) => void }) {
  const [draft, setDraft] = useState<PropertyDraft>(() => toDraft(initial))
  const [saving, setSaving] = useState(false)
  const [dupes, setDupes] = useState<Dupe[]>([])
  const { localities } = useLocalities()
  const { categories } = useCategories()
  const sellers = useApi<Page<Contact>>(["contacts"], "/contacts", { role: "seller", size: 200 })
  const seeFloor = useCan("properties.floor_price")

  const set = (changes: Partial<PropertyDraft>) => setDraft((d) => ({ ...d, ...changes }))
  const bind = (key: keyof PropertyDraft) => ({
    value: draft[key] as string,
    onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value } as Partial<PropertyDraft>),
  })
  const category = categories.find((c) => String(c.id) === draft.category_id)
  const isSale = draft.transaction === "sale"

  async function save(event: FormEvent | null, force = false) {
    event?.preventDefault()
    setSaving(true)
    try {
      const path = initial ? `/properties/${initial.id}` : `/properties${force ? "?force=true" : ""}`
      const payload = toPayload(draft)
      if (!seeFloor) delete payload.floor_price
      const result = await send<Property>(initial ? "PATCH" : "POST", path, payload, { label: `Property ${draft.title}`, invalidate: ["properties"] })
      toast.success(result.queued ? "Saved offline, will sync soon" : initial ? "Property updated" : "Property added and matched with buyers")
      onSaved(result.data)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setDupes((error.detail as { duplicates: Dupe[] }).duplicates ?? [])
      } else toast.error((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <FormSection index={0} title="The basics" hint="What it is and how it reached us" icon={<Building2 className="h-4 w-4" />}>
        <Grid>
          <Field label="Listing title" className="sm:col-span-2"><Input required placeholder="3 BHK apartment at Shaligram Heights" {...bind("title")} /></Field>
          <Field label="Property type">
            <Select required {...bind("category_id")}>
              <option value="">Choose a type</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Listed for">
            <Select {...bind("transaction")}><option value="sale">Sale</option><option value="rent">Rent</option><option value="lease">Lease</option></Select>
          </Field>
          <Field label="Source">
            <Select {...bind("source")}><option value="owner">Direct owner</option><option value="broker">Broker</option><option value="partner">Channel partner</option><option value="other">Other</option></Select>
          </Field>
          <Field label="Owner or seller">
            <Select {...bind("owner_id")}>
              <option value="">Not linked yet</option>
              {initial?.owner && !sellers.data?.items.some((s) => s.id === initial.owner_id) && <option value={initial.owner.id}>{initial.owner.name} · {initial.owner.phone}</option>}
              {sellers.data?.items.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.phone}</option>)}
            </Select>
          </Field>
          <Field label="Description" className="sm:col-span-2 lg:col-span-3"><Textarea placeholder="Light filled corner unit, two minutes from the main road..." {...bind("description")} /></Field>
        </Grid>
      </FormSection>

      <FormSection index={1} title="Location" hint="Vadodara is the default city. Localities come from your master list." icon={<MapPin className="h-4 w-4" />}>
        <Grid>
          <Field label="Locality">
            <Select required {...bind("locality_id")}>
              <option value="">Choose a locality</option>
              {ZONES.map((zone) => (
                <optgroup key={zone} label={`${zone} Vadodara`}>
                  {localities.filter((l) => l.zone === zone && l.is_active).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Society or project"><Input {...bind("society")} /></Field>
          <Field label="PIN code" hint="Filled from the locality if left blank"><Input inputMode="numeric" {...bind("pincode")} /></Field>
          <Field label="Full address" className="sm:col-span-2"><Input {...bind("address")} /></Field>
          <Field label="Nearby landmarks"><Input {...bind("landmarks")} /></Field>
        </Grid>
      </FormSection>

      <FormSection index={2} title="Specifications" icon={<Ruler className="h-4 w-4" />}>
        <Grid cols={4}>
          {(category?.has_bhk ?? true) && <Field label="BHK"><Input type="number" min={0} {...bind("bhk")} /></Field>}
          <Field label="Bathrooms"><Input type="number" min={0} {...bind("bathrooms")} /></Field>
          <Field label="Carpet area (sq ft)"><Input type="number" min={0} {...bind("carpet_area")} /></Field>
          <Field label="Built up area"><Input type="number" min={0} {...bind("builtup_area")} /></Field>
          <Field label="Plot area"><Input type="number" min={0} {...bind("plot_area")} /></Field>
          <Field label="Floor"><Input type="number" {...bind("floor")} /></Field>
          <Field label="Total floors"><Input type="number" {...bind("total_floors")} /></Field>
          <Field label="Parking spots"><Input type="number" min={0} {...bind("parking")} /></Field>
          <Field label="Furnishing">
            <Select {...bind("furnishing")}>{Object.entries(FURNISHING).filter(([k]) => k !== "any").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </Field>
          <Field label="Construction">
            <Select {...bind("construction")}><option value="ready">Ready to move</option><option value="under_construction">Under construction</option></Select>
          </Field>
          <Field label="Age (years)"><Input type="number" min={0} {...bind("age_years")} /></Field>
          <Field label="Facing"><Input placeholder="East" {...bind("facing")} /></Field>
        </Grid>
        <div className="mt-5 space-y-3">
          <Toggle checked={draft.lift} onChange={(lift) => set({ lift })} label="Lift available" />
          <p className="pt-2 text-xs font-semibold text-ink-soft">Amenities</p>
          <PickChips options={AMENITIES} value={draft.amenities} onChange={(amenities) => set({ amenities })} />
        </div>
      </FormSection>

      <FormSection index={3} title="Pricing and brokerage" icon={<IndianRupee className="h-4 w-4" />}>
        <Grid cols={4}>
          {isSale ? (
            <>
              <Field label="Asking price (₹)" hint={draft.asking_price ? inr(Number(draft.asking_price)) : undefined}><Input type="number" min={0} required {...bind("asking_price")} /></Field>
              <Field label="Expected price (₹)" hint={draft.expected_price ? inr(Number(draft.expected_price)) : undefined}><Input type="number" min={0} {...bind("expected_price")} /></Field>
              {seeFloor && <Field label="Lowest acceptable (₹)" hint="Visible only to authorised roles"><Input type="number" min={0} {...bind("floor_price")} /></Field>}
            </>
          ) : (
            <>
              <Field label="Monthly rent (₹)"><Input type="number" min={0} required {...bind("rent")} /></Field>
              <Field label="Security deposit (₹)"><Input type="number" min={0} {...bind("deposit")} /></Field>
            </>
          )}
          <Field label="Maintenance (₹ per month)"><Input type="number" min={0} {...bind("maintenance")} /></Field>
          <Field label="Brokerage terms" className="col-span-2"><Input placeholder="1% from each side" {...bind("brokerage_terms")} /></Field>
        </Grid>
      </FormSection>

      <FormSection index={4} title="Photos" hint="The first photo is the cover on cards, maps and shared listings" icon={<Camera className="h-4 w-4" />}>
        <PhotosField value={draft.images} onChange={(images) => set({ images })} category={category?.name} />
      </FormSection>

      {dupes.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-sun-100 bg-sun-50 p-4 md:flex-row md:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-sun-600" />
          <div className="flex-1 text-sm">
            <p className="font-semibold text-ink">This may already be listed</p>
            <p className="text-ink-soft">{dupes.map((d) => `${d.code} ${d.title}`).join(", ")}</p>
          </div>
          <Button variant="secondary" onClick={() => save(null, true)}>Save anyway</Button>
        </div>
      )}

      <div className={cn("sticky z-10 flex justify-end gap-2", initial ? "bottom-0" : "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] lg:bottom-4")}>
        <div className="glass-strong flex w-full gap-2 rounded-2xl p-2 shadow-[var(--shadow-lift)] sm:w-auto">
          <Button type="submit" size="lg" className="w-full sm:w-auto" loading={saving} icon={<Sparkles className="h-4 w-4" />}>
            {initial ? "Save changes" : "Save and find buyers"}
          </Button>
        </div>
      </div>
    </form>
  )
}
