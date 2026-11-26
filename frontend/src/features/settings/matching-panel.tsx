"use client"

import { SlidersHorizontal } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { useCan } from "@/features/auth/store"
import { useApi, useWrite } from "@/lib/api/hooks"

type Matching = { weights: Record<string, number>; budget_flex_pct: number; nearby_credit: number; tiers: Record<string, number> }

const LABELS: Record<string, string> = { locality: "Location and nearby areas", budget: "Budget", config: "BHK and configuration", area: "Area", parking: "Parking", other: "Other preferences" }

function Slider({ label, value, onChange, max = 60, suffix = "" }: { label: string; value: number; onChange: (v: number) => void; max?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{label}</span><span className="font-semibold tabular text-iris-600">{value}{suffix}</span></span>
      <input type="range" min={0} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-iris-500)]" />
    </label>
  )
}

export function MatchingPanel() {
  const { data } = useApi<Matching>(["settings", "matching"], "/settings/matching")
  return data ? <MatchingEditor initial={data} /> : null
}

function MatchingEditor({ initial }: { initial: Matching }) {
  const canEdit = useCan("settings.manage")
  const [draft, setDraft] = useState<Matching>(initial)
  const save = useWrite<Matching>({ method: "PUT", path: "/settings/matching", invalidate: ["settings", "matching"], success: "Matching rules saved", queueable: false })
  const refresh = useWrite({ path: "/matching/refresh", invalidate: ["matching"], success: "All matches re-scored", body: () => ({}), queueable: false })

  const total = Object.values(draft.weights).reduce((s, v) => s + v, 0)

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title="Criteria weights" hint={`Weights are normalised, current total ${total}`} icon={<SlidersHorizontal className="h-4 w-4" />} />
        <div className="space-y-5">
          {Object.entries(draft.weights).map(([key, value]) => (
            <Slider key={key} label={LABELS[key] ?? key} value={value} onChange={(v) => setDraft({ ...draft, weights: { ...draft.weights, [key]: v } })} />
          ))}
        </div>
      </Card>
      <Card>
        <CardHeader title="Flexibility and tiers" />
        <div className="space-y-5">
          <Slider label="Budget can stretch by" value={draft.budget_flex_pct} max={30} suffix="%" onChange={(v) => setDraft({ ...draft, budget_flex_pct: v })} />
          <Slider label="Credit for a nearby locality" value={draft.nearby_credit} max={100} suffix="%" onChange={(v) => setDraft({ ...draft, nearby_credit: v })} />
          <Slider label="Excellent from" value={draft.tiers.excellent} max={100} onChange={(v) => setDraft({ ...draft, tiers: { ...draft.tiers, excellent: v } })} />
          <Slider label="Good from" value={draft.tiers.good} max={100} onChange={(v) => setDraft({ ...draft, tiers: { ...draft.tiers, good: v } })} />
          <Slider label="Partial from" value={draft.tiers.partial} max={100} onChange={(v) => setDraft({ ...draft, tiers: { ...draft.tiers, partial: v } })} />
        </div>
        {canEdit && (
          <div className="mt-6 flex gap-2">
            <Button loading={save.isPending} onClick={() => save.mutate(draft)}>Save rules</Button>
            <Button variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate(undefined)}>Re-score now</Button>
          </div>
        )}
      </Card>
    </div>
  )
}
