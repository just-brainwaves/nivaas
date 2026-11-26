"use client"

import { format, startOfMonth, startOfYear, subMonths } from "date-fns"
import { CalendarDays, X } from "lucide-react"
import { Chips } from "@/components/ui/filters"
import { Input, Select } from "@/components/ui/field"
import { useCan } from "@/features/auth/store"
import { useCategories, useLocalities, useTeam } from "@/features/masters/hooks"
import { ZONES } from "@/lib/labels"
import type { AnalyticsFilters } from "./types"

const ymd = (d: Date) => format(d, "yyyy-MM-dd")
const RANGES = [
  { value: "month", label: "This month", from: () => ymd(startOfMonth(new Date())) },
  { value: "quarter", label: "3 months", from: () => ymd(subMonths(new Date(), 3)) },
  { value: "half", label: "6 months", from: () => ymd(subMonths(new Date(), 6)) },
  { value: "ytd", label: "This year", from: () => ymd(startOfYear(new Date())) },
  { value: "year", label: "12 months", from: () => "" },
]

/** One row of filters above every chart on the page, so every number agrees. */
export function AnalyticsFilterBar({ value, onChange }: { value: AnalyticsFilters; onChange: (v: AnalyticsFilters) => void }) {
  const { localities } = useLocalities()
  const { categories } = useCategories()
  const { active } = useTeam()
  const canSeeTeam = useCan("contacts.view_all")
  const range = RANGES.find((r) => r.from() === (value.date_from ?? ""))?.value ?? "custom"
  const set = (changes: Partial<AnalyticsFilters>) => onChange({ ...value, ...changes })
  const active_count = Object.values(value).filter(Boolean).length

  return (
    <div className="glass sticky top-[76px] z-20 mb-6 space-y-3 rounded-[var(--radius-card)] p-3 md:p-4 lg:top-[88px]">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-muted" />
          <Chips value={range === "year" ? "" : range} onChange={(r) => set({ date_from: RANGES.find((x) => x.value === r)?.from() || undefined, date_to: undefined })} options={RANGES.filter((r) => r.value !== "year")} allLabel="12 months" />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4 xl:ml-auto xl:max-w-3xl">
          <Input type="date" value={value.date_from ?? ""} onChange={(e) => set({ date_from: e.target.value || undefined })} aria-label="From" />
          <Select value={value.category_id ?? ""} onChange={(e) => set({ category_id: e.target.value ? Number(e.target.value) : undefined })} aria-label="Property type">
            <option value="">Every type</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={value.transaction ?? ""} onChange={(e) => set({ transaction: e.target.value || undefined })} aria-label="Transaction">
            <option value="">Sale and rent</option><option value="sale">Sale only</option><option value="rent">Rent only</option>
          </Select>
          {canSeeTeam ? (
            <Select value={value.user_id ?? ""} onChange={(e) => set({ user_id: e.target.value ? Number(e.target.value) : undefined })} aria-label="Employee">
              <option value="">Whole team</option>
              {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          ) : <span />}
        </div>
      </div>
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <Chips value={value.zone ?? ""} onChange={(zone) => set({ zone: zone || undefined, locality_id: undefined })} options={ZONES.map((z) => ({ value: z, label: `${z} Vadodara` }))} allLabel="All zones" />
        <div className="md:ml-auto md:w-56">
          <Select value={value.locality_id ?? ""} onChange={(e) => set({ locality_id: e.target.value ? Number(e.target.value) : undefined })} aria-label="Locality">
            <option value="">Every locality</option>
            {localities.filter((l) => !value.zone || l.zone === value.zone).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </div>
        {active_count > 0 && (
          <button onClick={() => onChange({})} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"><X className="h-3.5 w-3.5" /> Clear</button>
        )}
      </div>
    </div>
  )
}
