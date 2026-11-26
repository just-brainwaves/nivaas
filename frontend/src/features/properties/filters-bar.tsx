"use client"

import { SlidersHorizontal } from "lucide-react"
import { Chips, SearchBox } from "@/components/ui/filters"
import { Select } from "@/components/ui/field"
import { Segmented } from "@/components/ui/segmented"
import { useCategories, useLocalities } from "@/features/masters/hooks"
import { PROPERTY_STATUS, ZONES } from "@/lib/labels"

export type PropertyFilters = {
  q: string
  zone: string
  locality_id: string
  transaction: string
  status: string
  category_id: string
  bhk: string
  sort: string
}

export function FiltersBar({ value, onChange }: { value: PropertyFilters; onChange: (changes: Partial<PropertyFilters>) => void }) {
  const { localities } = useLocalities()
  const { categories } = useCategories()
  const areas = localities.filter((l) => l.is_active && (!value.zone || l.zone === value.zone))

  return (
    <div className="glass mb-5 space-y-3 rounded-[var(--radius-card)] p-3 md:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox value={value.q} onChange={(q) => onChange({ q })} placeholder="Search title, society, code or area" className="lg:w-80" />
        <Segmented
          size="sm"
          value={value.transaction || "all"}
          onChange={(t) => onChange({ transaction: t === "all" ? "" : t })}
          options={[{ value: "all", label: "All" }, { value: "sale", label: "Sale" }, { value: "rent", label: "Rent" }]}
        />
        <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
          <Select value={value.locality_id} onChange={(e) => onChange({ locality_id: e.target.value })} aria-label="Locality">
            <option value="">Every locality</option>
            {areas.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
          <Select value={value.category_id} onChange={(e) => onChange({ category_id: e.target.value })} aria-label="Type">
            <option value="">Every type</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={value.status} onChange={(e) => onChange({ status: e.target.value })} aria-label="Status">
            <option value="available,on_hold,negotiation">Live stock</option>
            <option value="">Any status</option>
            {Object.entries(PROPERTY_STATUS).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
          </Select>
          <Select value={value.sort} onChange={(e) => onChange({ sort: e.target.value })} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="price_asc">Price, low to high</option>
            <option value="price_desc">Price, high to low</option>
            <option value="area_desc">Largest first</option>
          </Select>
        </div>
      </div>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted"><SlidersHorizontal className="h-3.5 w-3.5" /> Zone</span>
        <Chips value={value.zone} onChange={(zone) => onChange({ zone, locality_id: "" })} options={ZONES.map((z) => ({ value: z, label: z }))} allLabel="All Vadodara" />
        <span className="text-xs font-semibold text-muted md:ml-auto">BHK</span>
        <Chips value={value.bhk} onChange={(bhk) => onChange({ bhk })} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 5 ? "5+" : String(n) }))} allLabel="Any" />
      </div>
    </div>
  )
}
