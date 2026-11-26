"use client"

import { Activity, Building2, IndianRupee, KanbanSquare, Percent, Timer, Users, Wallet } from "lucide-react"
import { useState } from "react"
import { AreaTrend } from "@/components/charts/area-trend"
import { GroupedBars } from "@/components/charts/grouped-bars"
import { SERIES } from "@/components/charts/theme"
import { Item, Reveal, Stagger } from "@/components/motion/reveal"
import { Card, CardHeader } from "@/components/ui/card"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { Stat } from "@/components/ui/stat"
import { useApi } from "@/lib/api/hooks"
import { day, inr, monthLabel } from "@/lib/format"
import { AnalyticsFilterBar } from "./filter-bar"
import { ConversionSection } from "./sections/conversion-section"
import { LocalitySection } from "./sections/locality-section"
import { MarketSection } from "./sections/market-section"
import { TeamTable } from "./sections/team-table"
import type { Analytics, AnalyticsFilters } from "./types"

type Tab = "overview" | "localities" | "market" | "conversion" | "team"

export function AnalyticsView() {
  const [filters, setFilters] = useState<AnalyticsFilters>({})
  const [tab, setTab] = useState<Tab>("overview")
  const { data, error, refetch, isFetching } = useApi<Analytics>(["analytics"], "/analytics", filters as Record<string, unknown>, { placeholderData: (p) => p })

  return (
    <>
      <PageHeader
        eyebrow="Business intelligence"
        title="Analytics"
        accent="studio"
        description={data ? `Showing ${day(data.range.from)} to ${day(data.range.to)}${isFetching ? ", refreshing" : ""}.` : "Locality demand, pipeline health, money and people, filtered your way."}
      />
      <AnalyticsFilterBar value={filters} onChange={setFilters} />

      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div>
      ) : (
        <div className="space-y-6">
          <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Item><Stat label="Deals closed" value={data.kpis.deals_closed} icon={<Timer className="h-5 w-5" />} tone="iris" hint={`${inr(data.kpis.closed_value)} in value`} /></Item>
            <Item><Stat label="Brokerage earned" value={data.kpis.expected_commission} format={(n) => inr(n)} icon={<IndianRupee className="h-5 w-5" />} tone="mint" hint={`${inr(data.kpis.received_commission)} collected`} /></Item>
            <Item><Stat label="Lead conversion" value={data.kpis.lead_conversion} format={(n) => `${n.toFixed(1)}%`} icon={<Percent className="h-5 w-5" />} tone="sun" hint={`${data.kpis.active_leads} leads still open`} /></Item>
            <Item><Stat label="Live listings" value={data.kpis.available_properties} icon={<Building2 className="h-5 w-5" />} tone="coral" hint={`${data.kpis.total_buyers} buyers on record`} /></Item>
          </Stagger>

          <Segmented value={tab} onChange={setTab} options={[
            { value: "overview", label: "Overview" }, { value: "localities", label: "Localities" }, { value: "market", label: "Demand and supply" },
            { value: "conversion", label: "Conversion" }, { value: "team", label: "Team" },
          ]} />

          <Reveal key={tab}>
            {tab === "overview" && (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <Card>
                  <CardHeader title="Brokerage" hint="Expected on closed deals against money actually received, by month" icon={<Wallet className="h-4 w-4" />} />
                  <AreaTrend data={data.trend} x="month" xFormat={monthLabel} format={(v) => inr(v)} series={[{ key: "brokerage", label: "Expected", color: SERIES.iris }, { key: "received", label: "Received", color: SERIES.aqua }]} />
                </Card>
                <Card>
                  <CardHeader title="Pipeline activity" hint="New leads, completed visits and closed deals each month" icon={<Activity className="h-4 w-4" />} />
                  <AreaTrend data={data.trend} x="month" xFormat={monthLabel} series={[{ key: "leads", label: "Leads", color: SERIES.iris }, { key: "visits", label: "Visits done", color: SERIES.orange }, { key: "deals", label: "Deals", color: SERIES.aqua }]} />
                </Card>
                <Card>
                  <CardHeader title="Zones at a glance" hint="Buyer demand against live listings" icon={<KanbanSquare className="h-4 w-4" />} />
                  <GroupedBars data={data.zones} x="zone" series={[{ key: "demand", label: "Buyer demand", color: SERIES.iris }, { key: "supply", label: "Live listings", color: SERIES.orange }]} />
                </Card>
                <Card>
                  <CardHeader title="Sales volume" hint="Value of deals closed each month" icon={<IndianRupee className="h-4 w-4" />} />
                  <AreaTrend data={data.trend} x="month" xFormat={monthLabel} format={(v) => inr(v)} series={[{ key: "volume", label: "Closed value", color: SERIES.iris }]} />
                </Card>
              </div>
            )}
            {tab === "localities" && <LocalitySection rows={data.localities} />}
            {tab === "market" && <MarketSection data={data} />}
            {tab === "conversion" && <ConversionSection data={data} />}
            {tab === "team" && (
              <Card>
                <CardHeader title="Team performance" hint="Only activity recorded in the CRM counts here" icon={<Users className="h-4 w-4" />} />
                <TeamTable people={data.people} />
              </Card>
            )}
          </Reveal>
        </div>
      )}
    </>
  )
}
