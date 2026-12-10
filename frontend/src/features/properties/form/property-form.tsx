"use client"

import Link from "next/link"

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
import { formatPhone, pincodeError } from "@/lib/validate"
import type { Contact, Page, Property } from "@/types/api"
import { toDraft, toPayload, type PropertyDraft } from "./defaults"
import { PhotosField } from "./photos-field"
import { AiFill, AiWrite, LISTING_DRAFT_KEY, mergeAi } from "./ai-assist"
import { ALL_SPEC_FIELDS, has, KINDS, kindOf, labelFor, type SpecField } from "../kinds"

const FACINGS = ["East", "West", "North", "South", "North East", "North West", "South East", "South West"]

type Dupe = { id: number; code: string; title: string }

export function PropertyForm({ initial, onSaved }: { initial?: Property; onSaved: (property: Property | null) => void }) {
  const [draft, setDraft] = useState<PropertyDraft>(() => {
    const base = toDraft(initial)
    if (initial || typeof window === "undefined") return base
    const saved = sessionStorage.getItem(LISTING_DRAFT_KEY)
    if (!saved) return base
    sessionStorage.removeItem(LISTING_DRAFT_KEY)
    try { return mergeAi(base, JSON.parse(saved)) } catch { return base }
  })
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
  const kind = kindOf(category)
  const show = (f: SpecField) => has(kind, f)
  const L = (f: SpecField) => labelFor(kind, f)
  // Keep anything already saved so editing an older listing never silently drops a tag
  const amenityOptions = [...new Set([...KINDS[kind].amenities, ...draft.amenities])]
  const hidden = !!initial?.seller_hidden
  const num = (k: keyof PropertyDraft) => (draft[k] === "" || draft[k] == null ? null : Number(draft[k]))
  const errors: Partial<Record<string, string>> = {}
  if (draft.title.trim().length < 3) errors.title = "At least 3 characters"
  if (!draft.category_id) errors.category_id = "Choose a type"
  if (!draft.locality_id) errors.locality_id = "Choose a locality"
  if (isSale && !(num("asking_price")! > 0)) errors.asking_price = "Enter the asking price"
  if (!isSale && !(num("rent")! > 0)) errors.rent = "Enter the monthly rent"
  const bhk = num("bhk")
  if (bhk !== null && (bhk < 1 || bhk > 10 || !Number.isInteger(bhk))) errors.bhk = "1 to 10"
  for (const k of ["bathrooms", "parking", "age_years", "total_floors", "carpet_area", "builtup_area", "plot_area", "expected_price", "floor_price", "deposit", "maintenance"] as const) {
    const v = num(k)
    if (v !== null && v < 0) errors[k] = "Cannot be negative"
  }
  const floor = num("floor"), total = num("total_floors")
  if (floor !== null && total !== null && total > 0 && floor > total) errors.floor = `Building has only ${total} floors`
  if (floor !== null && floor < -3) errors.floor = "Lowest is basement 3"
  const asking = num("asking_price"), lowest = num("floor_price"), expected = num("expected_price")
  if (isSale && lowest !== null && asking !== null && lowest > asking) errors.floor_price = "Higher than the asking price"
  if (isSale && expected !== null && asking !== null && expected > asking) errors.expected_price = "Higher than the asking price"
  const carpet = num("carpet_area"), built = num("builtup_area")
  if (carpet !== null && built !== null && carpet > built) errors.builtup_area = "Smaller than the carpet area"
  for (const f of ALL_SPEC_FIELDS) if (!show(f)) delete errors[f]
  const pinError = pincodeError(draft.pincode.trim())
  if (pinError) errors.pincode = pinError
  const [tried, setTried] = useState(false)
  const err = (k: string) => (tried ? errors[k] : undefined)

  async function save(event: FormEvent | null, force = false) {
    event?.preventDefault()
    setTried(true)
    if (Object.keys(errors).length) {
      toast.error(`Fix ${Object.keys(errors).length === 1 ? "the highlighted field" : `${Object.keys(errors).length} highlighted fields`} first`)
      return
    }
    setSaving(true)
    try {
      const path = initial ? `/properties/${initial.id}` : `/properties${force ? "?force=true" : ""}`
      const payload = toPayload(draft)
      // Fields that do not apply to this type are cleared, so a flat turned into land loses its BHK
      for (const f of ALL_SPEC_FIELDS) if (!show(f)) payload[f] = f === "lift" ? false : f === "parking" ? 0 : f === "furnishing" ? "unfurnished" : f === "construction" ? "ready" : f === "facing" ? "" : null
      if (!show("age_years") || draft.construction !== "ready") payload.age_years = null
      if (!seeFloor) { delete payload.floor_price; delete payload.expected_price }
      if (hidden) for (const k of ["owner_id", "address", "landmarks", "brokerage_terms", "lat", "lng"]) delete payload[k]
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
      {!initial && <AiFill onFill={(ai) => setDraft((d) => mergeAi(d, ai))} />}
      {(!categories.length || !localities.length) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-sun-100 bg-sun-50 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-sun-600" />
          <p className="flex-1 text-sm text-ink-soft">
            Before adding a listing, set up {[!categories.length && "property types", !localities.length && "the localities you work in"].filter(Boolean).join(" and ")}.
          </p>
          <Link href="/settings" className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-iris-600 ring-1 ring-line hover:bg-iris-50">Open settings</Link>
        </div>
      )}
      <FormSection index={0} title="The basics" hint="What it is and how it reached us" icon={<Building2 className="h-4 w-4" />}>
        <Grid>
          <Field label="Listing title" className="sm:col-span-2" error={err("title")}><Input required maxLength={160} placeholder="3 BHK apartment at Shaligram Heights" {...bind("title")} /></Field>
          <Field label="Property type" error={err("category_id")}>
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
          {!hidden && <Field label="Owner or seller">
            <Select {...bind("owner_id")}>
              <option value="">Not linked yet</option>
              {initial?.owner && !sellers.data?.items.some((s) => s.id === initial.owner_id) && <option value={initial.owner.id}>{initial.owner.name} · {formatPhone(initial.owner.phone)}</option>}
              {sellers.data?.items.map((s) => <option key={s.id} value={s.id}>{s.name} · {formatPhone(s.phone)}</option>)}
            </Select>
          </Field>}
          <Field label={<span className="flex items-center justify-between gap-2">Description <AiWrite draft={draft} category={category?.name} locality={localities.find((l) => String(l.id) === draft.locality_id)?.name} onWrite={(title, description) => set({ title: draft.title.trim().length >= 3 ? draft.title : title, description })} /></span>} className="sm:col-span-2 lg:col-span-3"><Textarea placeholder="Light filled corner unit, two minutes from the main road..." {...bind("description")} /></Field>
        </Grid>
      </FormSection>

      <FormSection index={1} title="Location" hint="Vadodara is the default city. Localities come from your master list." icon={<MapPin className="h-4 w-4" />}>
        <Grid>
          <Field label="Locality" error={err("locality_id")}>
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
          <Field label="PIN code" hint="Filled from the locality if left blank" error={err("pincode") ?? (draft.pincode.length === 6 ? errors.pincode : undefined)}><Input inputMode="numeric" maxLength={6} value={draft.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></Field>
          {!hidden && <Field label="Full address" className="sm:col-span-2"><Input maxLength={300} {...bind("address")} /></Field>}
          {!hidden && <Field label="Nearby landmarks"><Input voice {...bind("landmarks")} /></Field>}
        </Grid>
      </FormSection>

      <FormSection index={2} title="Specifications" hint={category ? `Fields for ${category.name.toLowerCase()}` : "Pick a property type first to see the right fields"} icon={<Ruler className="h-4 w-4" />}>
        <Grid cols={4}>
          {show("bhk") && <Field label={L("bhk")} error={err("bhk")}><Input type="number" min={1} max={10} step={1} {...bind("bhk")} /></Field>}
          {show("bathrooms") && <Field label={L("bathrooms")} error={err("bathrooms")}><Input type="number" min={0} {...bind("bathrooms")} /></Field>}
          {show("carpet_area") && <Field label={L("carpet_area")}><Input type="number" min={0} {...bind("carpet_area")} /></Field>}
          {show("builtup_area") && <Field label={L("builtup_area")} error={err("builtup_area")}><Input type="number" min={0} {...bind("builtup_area")} /></Field>}
          {show("plot_area") && <Field label={L("plot_area")} hint={KINDS[kind].areaHint} className={KINDS[kind].areaHint ? "sm:col-span-2" : undefined}><Input type="number" min={0} {...bind("plot_area")} /></Field>}
          {show("floor") && <Field label={L("floor")} hint="0 for ground" error={err("floor") ?? errors.floor}><Input type="number" min={-3} step={1} {...bind("floor")} /></Field>}
          {show("total_floors") && <Field label={L("total_floors")} error={err("total_floors")}><Input type="number" min={0} step={1} {...bind("total_floors")} /></Field>}
          {show("parking") && <Field label={L("parking")} error={err("parking")}><Input type="number" min={0} {...bind("parking")} /></Field>}
          {show("furnishing") && (
            <Field label={L("furnishing")}>
              <Select {...bind("furnishing")}>{Object.entries(FURNISHING).filter(([k]) => k !== "any").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </Field>
          )}
          {show("construction") && (
            <Field label={L("construction")}>
              <Select {...bind("construction")}><option value="ready">Ready to move</option><option value="under_construction">Under construction</option></Select>
            </Field>
          )}
          {show("age_years") && draft.construction === "ready" && <Field label={L("age_years")} error={err("age_years")}><Input type="number" min={0} max={150} {...bind("age_years")} /></Field>}
          {show("facing") && (
            <Field label={L("facing")}>
              <Select {...bind("facing")}><option value="">Not sure</option>{FACINGS.map((d) => <option key={d}>{d}</option>)}</Select>
            </Field>
          )}
        </Grid>
        <div className="mt-5 space-y-3">
          {show("lift") && <Toggle checked={draft.lift} onChange={(lift) => set({ lift })} label="Lift available" />}
          <p className="pt-2 text-xs font-semibold text-ink-soft">{kind === "agri" ? "Land features" : kind === "plot" ? "Plot features" : "Amenities"}</p>
          <PickChips options={amenityOptions} value={draft.amenities} onChange={(amenities) => set({ amenities })} />
        </div>
      </FormSection>

      <FormSection index={3} title="Pricing and brokerage" icon={<IndianRupee className="h-4 w-4" />}>
        <Grid cols={4}>
          {isSale ? (
            <>
              <Field label="Asking price (₹)" error={err("asking_price")} hint={draft.asking_price ? inr(Number(draft.asking_price)) : undefined}><Input type="number" min={0} required {...bind("asking_price")} /></Field>
              <Field label="Expected price (₹)" error={errors.expected_price} hint={draft.expected_price ? inr(Number(draft.expected_price)) : undefined}><Input type="number" min={0} {...bind("expected_price")} /></Field>
              {seeFloor && <Field label="Lowest acceptable (₹)" error={errors.floor_price} hint="Visible only to authorised roles"><Input type="number" min={0} {...bind("floor_price")} /></Field>}
            </>
          ) : (
            <>
              <Field label="Monthly rent (₹)" error={err("rent")} hint={draft.rent ? inr(Number(draft.rent)) : undefined}><Input type="number" min={0} required {...bind("rent")} /></Field>
              <Field label="Security deposit (₹)"><Input type="number" min={0} {...bind("deposit")} /></Field>
            </>
          )}
          {show("maintenance") && <Field label="Maintenance (₹ per month)"><Input type="number" min={0} {...bind("maintenance")} /></Field>}
          {!hidden && <Field label="Brokerage terms" className="col-span-2"><Input placeholder="1% from each side" {...bind("brokerage_terms")} /></Field>}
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
