"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Toggle } from "@/components/ui/field"
import { Grid, PickChips } from "@/components/ui/form-section"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useLocalities } from "@/features/masters/hooks"
import { useApi, useWrite } from "@/lib/api/hooks"
import { ZONES } from "@/lib/labels"
import type { Locality } from "@/types/api"

type City = { id: number; name: string }

type Props = { open: boolean; onClose: () => void; locality?: Locality }

export function LocalitySheet({ open, onClose, locality }: Props) {
  return (
    <Sheet open={open} onClose={onClose} wide title={locality ? `Edit ${locality.name}` : "Add a locality"} description="Nearby links let matching suggest close alternatives. Aliases help the voice assistant recognise Gujarati and Hindi names.">
      <LocalityForm open={open} onClose={onClose} locality={locality} />
    </Sheet>
  )
}

function LocalityForm({ onClose, locality }: Props) {
  const { localities } = useLocalities()
  const cities = useApi<City[]>(["cities"], "/cities")
  const [f, setF] = useState(() => ({
      name: locality?.name ?? "", zone: locality?.zone ?? "Central", pincode: locality?.pincode ?? "", lat: String(locality?.lat ?? ""), lng: String(locality?.lng ?? ""),
      aliases: (locality?.aliases ?? []).join(", "), parent_id: locality?.parent_id ? String(locality.parent_id) : "", city_id: String(locality?.city_id ?? cities.data?.[0]?.id ?? ""), is_active: locality?.is_active ?? true,
  }))
  const [neighbors, setNeighbors] = useState<string[]>(() => (locality?.neighbor_ids ?? []).map((id) => localities.find((l) => l.id === id)?.name ?? "").filter(Boolean))

  const save = useWrite<Record<string, unknown>, Locality>({ method: locality ? "PUT" : "POST", path: locality ? `/localities/${locality.id}` : "/localities", invalidate: ["localities"], success: false, queueable: false })
  const links = useWrite<{ neighbor_ids: number[] }>({ method: "PUT", path: (v) => `/localities/${(v as unknown as { id: number }).id}/neighbors`, invalidate: ["localities"], success: "Locality saved", queueable: false, body: (v) => ({ neighbor_ids: v.neighbor_ids }) })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const submit = async () => {
    const result = await save.mutateAsync({
      ...f, city_id: Number(f.city_id || cities.data?.[0]?.id), parent_id: f.parent_id ? Number(f.parent_id) : null, lat: f.lat ? Number(f.lat) : null, lng: f.lng ? Number(f.lng) : null,
      aliases: f.aliases.split(",").map((a) => a.trim()).filter(Boolean),
    })
    const id = result.data?.id ?? locality?.id
    if (id) await links.mutateAsync({ id, neighbor_ids: localities.filter((l) => neighbors.includes(l.name)).map((l) => l.id) } as never)
    onClose()
  }

  return (
      <div className="space-y-5">
        <Grid>
          <Field label="Name"><Input value={f.name} onChange={set("name")} /></Field>
          <Field label="Zone"><Select value={f.zone} onChange={set("zone")}>{ZONES.map((z) => <option key={z}>{z}</option>)}</Select></Field>
          <Field label="City"><Select value={f.city_id} onChange={set("city_id")}>{cities.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Part of" hint="Makes this a sub locality"><Select value={f.parent_id} onChange={set("parent_id")}><option value="">Top level</option>{localities.filter((l) => !l.parent_id && l.id !== locality?.id).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          <Field label="PIN code"><Input value={f.pincode} onChange={set("pincode")} /></Field>
          <Field label="Spoken names" hint="Comma separated, for example ગોત્રી, गोत्री"><Input value={f.aliases} onChange={set("aliases")} /></Field>
          <Field label="Latitude"><Input value={f.lat} onChange={set("lat")} /></Field>
          <Field label="Longitude"><Input value={f.lng} onChange={set("lng")} /></Field>
        </Grid>
        <Field label="Nearby localities">
          <div className="max-h-60 overflow-y-auto rounded-2xl border border-line bg-white/60 p-3">
            <PickChips options={localities.filter((l) => l.id !== locality?.id && l.is_active).map((l) => l.name)} value={neighbors} onChange={setNeighbors} />
          </div>
        </Field>
        <Toggle checked={f.is_active} onChange={(v) => setF((x) => ({ ...x, is_active: v }))} label="Active and selectable" />
        <SheetActions><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending || links.isPending} disabled={!f.name} onClick={submit}>Save locality</Button></SheetActions>
      </div>
  )
}
