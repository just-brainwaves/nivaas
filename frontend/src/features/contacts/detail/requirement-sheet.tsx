"use client"

import { Target } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/field"
import { Grid, PickChips } from "@/components/ui/form-section"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { AMENITIES } from "@/features/properties/form/defaults"
import { useCategories, useLocalities } from "@/features/masters/hooks"
import { useWrite } from "@/lib/api/hooks"
import { FURNISHING, ZONES } from "@/lib/labels"
import { inr } from "@/lib/format"
import type { Requirement } from "@/types/api"

const MUST = [
  { key: "transaction", label: "Sale or rent" },
  { key: "budget", label: "Budget" },
  { key: "category", label: "Property type" },
  { key: "locality", label: "Locality" },
  { key: "bhk", label: "BHK" },
  { key: "parking", label: "Parking" },
]

const empty = { label: "", category_id: "", transaction: "sale", budget_min: "", budget_max: "", locality_ids: [] as number[], bhk_min: "", bhk_max: "", area_min: "", area_max: "", furnishing: "any", parking_required: false, floor_pref: "any", amenities: [] as string[], must_have: ["transaction", "budget"], timeline: "3_months", payment_mode: "loan", notes: "", is_active: true }

type Draft = typeof empty

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v))

function fromRequirement(r?: Requirement): Draft {
  if (!r) return empty
  return { ...empty, ...r, category_id: str(r.category_id), budget_min: str(r.budget_min), budget_max: str(r.budget_max), bhk_min: str(r.bhk_min), bhk_max: str(r.bhk_max), area_min: str(r.area_min), area_max: str(r.area_max) }
}

type Props = { open: boolean; onClose: () => void; contactId: number; initial?: Requirement }

export function RequirementSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} wide title={props.initial ? "Edit requirement" : "New requirement"} description="Mark what is non negotiable. Must haves are never traded away for a high overall score.">
      <RequirementForm {...props} />
    </Sheet>
  )
}

function RequirementForm({ onClose, contactId, initial }: Props) {
  const [d, setD] = useState<Draft>(() => fromRequirement(initial))
  const { localities } = useLocalities()
  const { categories } = useCategories()

  const save = useWrite<Draft>({
    method: initial ? "PUT" : "POST",
    path: initial ? `/requirements/${initial.id}` : `/contacts/${contactId}/requirements`,
    invalidate: ["requirements", "matching", "contacts", "timeline"],
    success: "Requirement saved, matches refreshed",
    body: (v) => {
      const n = (x: string) => (x === "" ? null : Number(x))
      return { ...v, category_id: n(v.category_id), budget_min: n(v.budget_min), budget_max: n(v.budget_max), bhk_min: n(v.bhk_min), bhk_max: n(v.bhk_max), area_min: n(v.area_min), area_max: n(v.area_max) }
    },
  })

  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }))
  const nearby = new Set(d.locality_ids.flatMap((id) => localities.find((l) => l.id === id)?.neighbor_ids ?? []))

  return (
      <div className="space-y-5">
        <Grid>
          <Field label="Short label" className="sm:col-span-2"><Input value={d.label} onChange={set("label")} placeholder="3 BHK for family near school" /></Field>
          <Field label="Looking to">
            <Select value={d.transaction} onChange={set("transaction")}><option value="sale">Buy</option><option value="rent">Rent</option><option value="lease">Lease</option></Select>
          </Field>
          <Field label="Property type">
            <Select value={d.category_id} onChange={set("category_id")}><option value="">Any type</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </Field>
          <Field label="Budget from (₹)" hint={d.budget_min ? inr(Number(d.budget_min)) : undefined}><Input type="number" value={d.budget_min} onChange={set("budget_min")} /></Field>
          <Field label="Budget up to (₹)" hint={d.budget_max ? inr(Number(d.budget_max)) : undefined}><Input type="number" value={d.budget_max} onChange={set("budget_max")} /></Field>
          <Field label="BHK from"><Input type="number" value={d.bhk_min} onChange={set("bhk_min")} /></Field>
          <Field label="BHK up to"><Input type="number" value={d.bhk_max} onChange={set("bhk_max")} /></Field>
          <Field label="Furnishing"><Select value={d.furnishing} onChange={set("furnishing")}>{Object.entries(FURNISHING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Area from (sq ft)"><Input type="number" value={d.area_min} onChange={set("area_min")} /></Field>
          <Field label="Area up to (sq ft)"><Input type="number" value={d.area_max} onChange={set("area_max")} /></Field>
          <Field label="Floor preference"><Select value={d.floor_pref} onChange={set("floor_pref")}><option value="any">Any</option><option value="low">Lower floors</option><option value="high">Higher floors</option></Select></Field>
        </Grid>

        <Field label="Preferred localities" hint={nearby.size ? `Nearby areas such as ${[...nearby].slice(0, 3).map((id) => localities.find((l) => l.id === id)?.name).join(", ")} also score partially` : "Pick one or more areas"}>
          <div className="space-y-3 rounded-2xl border border-line bg-white/60 p-3">
            {ZONES.map((zone) => (
              <div key={zone}>
                <p className="mb-1.5 text-[11px] font-bold tracking-wider text-muted uppercase">{zone}</p>
                <PickChips
                  options={localities.filter((l) => l.zone === zone && l.is_active).map((l) => l.name)}
                  value={d.locality_ids.map((id) => localities.find((l) => l.id === id)?.name ?? "")}
                  onChange={(names) => setD((x) => ({ ...x, locality_ids: localities.filter((l) => names.includes(l.name)).map((l) => l.id) }))}
                />
              </div>
            ))}
          </div>
        </Field>

        <Field label="Amenities they care about"><PickChips options={AMENITIES} value={d.amenities} onChange={(amenities) => setD((x) => ({ ...x, amenities }))} /></Field>
        <Field label="Must haves"><PickChips options={MUST.map((m) => m.label)} value={MUST.filter((m) => d.must_have.includes(m.key)).map((m) => m.label)} onChange={(labels) => setD((x) => ({ ...x, must_have: MUST.filter((m) => labels.includes(m.label)).map((m) => m.key) }))} /></Field>
        <Toggle checked={d.parking_required} onChange={(v) => setD((x) => ({ ...x, parking_required: v }))} label="Needs parking" />
        {initial && <Toggle checked={d.is_active} onChange={(v) => setD((x) => ({ ...x, is_active: v }))} label="Still looking (off stops matching)" />}
        <Grid cols={2}>
          <Field label="Timeline"><Select value={d.timeline} onChange={set("timeline")}><option value="immediate">Immediately</option><option value="1_month">Within a month</option><option value="3_months">Within 3 months</option><option value="6_months">Within 6 months</option></Select></Field>
          <Field label="Payment"><Select value={d.payment_mode} onChange={set("payment_mode")}><option value="loan">Home loan</option><option value="self">Self funded</option></Select></Field>
        </Grid>
        <Field label="Anything else"><Textarea value={d.notes} onChange={set("notes")} /></Field>
        <SheetActions>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button icon={<Target className="h-4 w-4" />} loading={save.isPending} onClick={async () => { await save.mutateAsync(d); onClose() }}>Save and match</Button>
        </SheetActions>
      </div>
  )
}
