"use client"

import { Activity, Filter, MapPinned } from "lucide-react"
import { useState } from "react"
import { AreaTrend } from "@/components/charts/area-trend"
import { Funnel } from "@/components/charts/funnel"
import { GroupedBars } from "@/components/charts/grouped-bars"
import { SERIES } from "@/components/charts/theme"
import { Reveal } from "@/components/motion/reveal"
import { Card, CardHeader } from "@/components/ui/card"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { Segmented } from "@/components/ui/segmented"
import type { Dashboard } from "@/features/analytics/types"
import { useApi } from "@/lib/api/hooks"
import { LEAD_STAGES } from "@/lib/labels"
import { monthLabel } from "@/lib/format"
import { Agenda } from "./agenda"
import { Greeting } from "./greeting"
import { KpiGrid } from "./kpi-grid"
import { HotLeads, Leaders } from "./people-panels"

const MOMENTUM = {
  pipeline: [
    { key: "buyers", label: "New buyers", color: SERIES.iris },
    { key: "properties", label: "Properties listed", color: SERIES.orange },
  ],
  activity: [
    { key: "visits", label: "Visits completed", color: SERIES.iris },
    { key: "deals", label: "Deals closed", color: SERIES.orange },
  ],
}

export function DashboardView() {
  const { data, isPending, error, refetch } = useApi<Dashboard>(["dashboard"], "/dashboard")
  const [view, setView] = useState<keyof typeof MOMENTUM>("pipeline")

  if (error && !data) return <ErrorState message={error.message} onRetry={refetch} />

  return (
    <>
      <Greeting kpis={data?.kpis} />
      {isPending || !data ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-[var(--radius-card)]" />)}
        </div>
      ) : (
        <div className="space-y-5">
          <KpiGrid kpis={data.kpis} />

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
            <Reveal delay={0.1}>
              <Card className="h-full">
                <CardHeader
                  title="Business momentum"
                  hint="Monthly flow over the last twelve months"
                  icon={<Activity className="h-4 w-4" />}
                  action={<Segmented size="sm" value={view} onChange={setView} options={[{ value: "pipeline", label: "Pipeline" }, { value: "activity", label: "Activity" }]} />}
                />
                <AreaTrend data={data.trend} x="month" series={MOMENTUM[view]} xFormat={monthLabel} height={300} />
              </Card>
            </Reveal>
            <Reveal delay={0.15}>
              <Agenda visits={data.visits} followups={data.followups} />
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <Reveal delay={0.2}>
              <Card className="h-full">
                <CardHeader title="Lead funnel" hint="Share of this year's leads reaching each stage" icon={<Filter className="h-4 w-4" />} />
                <Funnel steps={data.funnel} labels={LEAD_STAGES} />
              </Card>
            </Reveal>
            <Reveal delay={0.25}>
              <Card className="h-full">
                <CardHeader title="Demand by zone" hint="Active buyer requirements against live stock" icon={<MapPinned className="h-4 w-4" />} />
                <GroupedBars
                  data={data.zones}
                  x="zone"
                  height={240}
                  series={[
                    { key: "demand", label: "Buyer demand", color: SERIES.iris },
                    { key: "supply", label: "Live stock", color: SERIES.orange },
                  ]}
                />
              </Card>
            </Reveal>
            <Reveal delay={0.3} className="lg:col-span-2 xl:col-span-1">
              <Leaders leaders={data.leaders} />
            </Reveal>
          </div>

          <Reveal delay={0.35}>
            <HotLeads leads={data.hot_leads} />
          </Reveal>
        </div>
      )}
    </>
  )
}
