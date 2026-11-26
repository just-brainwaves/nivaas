"use client"

import { Filter, Megaphone, Route } from "lucide-react"
import { Donut } from "@/components/charts/donut"
import { Funnel } from "@/components/charts/funnel"
import { Card, CardHeader } from "@/components/ui/card"
import { LEAD_STAGES, SOURCES, VISIT_STATUS, label } from "@/lib/labels"
import type { Analytics } from "../types"

export function ConversionSection({ data }: { data: Analytics }) {
  const totalLeads = data.sources.reduce((s, r) => s + r.leads, 0)
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
      <Card>
        <CardHeader title="Lead funnel" hint="Leads created in range, by furthest stage reached" icon={<Filter className="h-4 w-4" />} />
        <Funnel steps={data.funnel} labels={LEAD_STAGES} />
      </Card>
      <Card>
        <CardHeader title="Lead sources" hint="Where enquiries come from" icon={<Megaphone className="h-4 w-4" />} />
        <Donut data={data.sources.map((s) => ({ label: label(SOURCES, s.source), value: s.leads }))} center={String(totalLeads)} centerLabel="leads" />
        <div className="mt-4 space-y-1.5 border-t border-line/60 pt-3">
          <p className="text-[11px] font-semibold text-muted">Conversion by source</p>
          {data.sources.slice(0, 5).map((s) => (
            <div key={s.source} className="flex items-center justify-between text-xs">
              <span className="text-ink-soft">{label(SOURCES, s.source)}</span>
              <span className="font-semibold tabular">{s.converted} of {s.leads} · {s.rate}%</span>
            </div>
          ))}
        </div>
      </Card>
      <Card className="lg:col-span-2 xl:col-span-1">
        <CardHeader title="Site visit outcomes" hint={`${data.visits.conversion}% of completed visits became deals`} icon={<Route className="h-4 w-4" />} />
        <Donut data={data.visits.by_status.map((s) => ({ label: label(VISIT_STATUS, s.status), value: s.count }))} center={`${data.visits.conversion}%`} centerLabel="visit to deal" />
        {data.visits.avg_interest && <p className="mt-4 rounded-xl bg-sun-50 px-3 py-2 text-xs text-ink-soft">Average buyer interest after a visit: <b>{data.visits.avg_interest} of 5</b></p>}
      </Card>
    </div>
  )
}
