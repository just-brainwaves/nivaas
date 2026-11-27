"use client"

import { AnimatePresence, motion } from "motion/react"
import { RefreshCw, Wand2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Empty, ErrorState, SkeletonGrid } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { useCan } from "@/features/auth/store"
import { useApi, useWrite } from "@/lib/api/hooks"
import type { Match } from "@/types/api"
import { MatchCard } from "./match-card"

type MatchingSettings = { weights: Record<string, number>; budget_flex_pct: number; nearby_credit: number }

const WEIGHT_LABELS: Record<string, string> = { locality: "Location", budget: "Budget", config: "Configuration", area: "Area", parking: "Parking", other: "Preferences" }
const WEIGHT_COLORS = ["#5b4cf0", "#7c5cf5", "#9b6cf7", "#ada0ff", "#d1c9ff", "#e8e4ff"]

function WeightBar({ settings }: { settings: MatchingSettings }) {
  const entries = Object.entries(settings.weights)
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1
  return (
    <div className="glass mb-6 rounded-[var(--radius-card)] p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">How a score is built</p>
        <p className="text-xs text-muted">Budget may stretch {settings.budget_flex_pct}% · nearby areas earn {settings.nearby_credit}% of location credit · must haves are never overridden</p>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full lg:h-9 lg:rounded-xl">
        {entries.map(([key, value], i) => (
          <motion.div key={key} initial={{ width: 0 }} animate={{ width: `${(value / total) * 100}%` }} transition={{ delay: i * 0.08, duration: 0.7 }}
            className="flex items-center justify-center overflow-hidden border-r-2 border-white text-[11px] font-semibold whitespace-nowrap last:border-0"
            style={{ background: WEIGHT_COLORS[i], color: i < 3 ? "#fff" : "#3d2fb2" }}>
            <span className="hidden truncate px-1 lg:inline">{WEIGHT_LABELS[key]} {Math.round((value / total) * 100)}%</span>
          </motion.div>
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 lg:hidden">
        {entries.map(([key, value], i) => (
          <li key={key} className="flex items-center gap-2 text-xs text-ink-soft">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-iris-200" style={{ background: WEIGHT_COLORS[i] }} />
            <span className="truncate">{WEIGHT_LABELS[key]}</span>
            <span className="ml-auto font-semibold tabular text-ink">{Math.round((value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function MatchingView() {
  const [tier, setTier] = useState("")
  const [state, setState] = useState("")
  const canRefresh = useCan("settings.manage")
  const settings = useApi<MatchingSettings>(["settings", "matching"], "/settings/matching")
  const { data, error, refetch } = useApi<Match[]>(["matching", "feed"], "/matching/feed", { tier, state, limit: 60 })
  const refresh = useWrite({ path: "/matching/refresh", invalidate: ["matching"], success: "Every requirement re-scored", body: () => ({}) })

  return (
    <>
      <PageHeader
        eyebrow="Inventory"
        title="Smart"
        accent="matching"
        description="Two way, explainable matching. Every new listing is checked against every buyer, and every new requirement against all stock."
        actions={canRefresh && <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} loading={refresh.isPending} onClick={() => refresh.mutate(undefined)}>Re-score everything</Button>}
      />
      {settings.data && <WeightBar settings={settings.data} />}
      <div className="mb-5 flex flex-wrap gap-3">
        <Segmented value={tier} onChange={setTier} options={[{ value: "", label: "All tiers" }, { value: "excellent", label: "Excellent" }, { value: "good", label: "Good" }, { value: "partial", label: "Partial" }]} />
        <Segmented value={state} onChange={setState} options={[{ value: "", label: "Active" }, { value: "shortlisted", label: "Shortlisted" }, { value: "shared", label: "Shared" }, { value: "dismissed", label: "Dismissed" }]} />
      </div>
      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <SkeletonGrid count={6} />
      ) : data.length === 0 ? (
        <Empty icon={<Wand2 className="h-7 w-7" />} title="Nothing in this view" body="Try a different tier or state." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence>{data.map((m, i) => <MatchCard key={`${m.requirement_id}-${m.property.id}`} match={m} index={i} />)}</AnimatePresence>
        </div>
      )}
    </>
  )
}
