"use client"

import { motion } from "motion/react"
import { MapPinned, TrendingDown, TrendingUp } from "lucide-react"
import { useState } from "react"
import { RankBars } from "@/components/charts/rank-bars"
import { SERIES } from "@/components/charts/theme"
import { Card, CardHeader } from "@/components/ui/card"
import { Segmented } from "@/components/ui/segmented"
import { inr, plural } from "@/lib/format"
import { HeatMap, type HeatMetric } from "../locality-map"
import type { LocalityRow } from "../types"

function GapTable({ rows }: { rows: LocalityRow[] }) {
  const maxAbs = Math.max(...rows.map((r) => Math.abs(r.gap)), 1)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="text-left text-[11px] font-semibold text-muted">
            <th className="py-2 pr-3">Locality</th><th className="px-3 text-right">Buyers</th><th className="px-3 text-right">Listings</th>
            <th className="px-3 text-center">Demand gap</th><th className="px-3 text-right">Median price</th><th className="px-3 text-right">₹ per sq ft</th><th className="pl-3 text-right">Deals</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {rows.slice(0, 14).map((r, i) => (
            <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} className="hover:bg-white/60">
              <td className="py-2.5 pr-3"><p className="font-semibold">{r.name}</p><p className="text-[11px] text-muted">{r.zone}</p></td>
              <td className="px-3 text-right font-semibold tabular">{r.demand}</td>
              <td className="px-3 text-right tabular">{r.supply}</td>
              <td className="px-3">
                <div className="relative mx-auto flex h-2 w-32 items-center rounded-full bg-ink/5">
                  <span className="absolute left-1/2 h-3 w-px bg-ink/20" />
                  <motion.span
                    initial={{ width: 0 }}
                    animate={{ width: `${(Math.abs(r.gap) / maxAbs) * 50}%` }}
                    transition={{ duration: 0.7, delay: i * 0.02 }}
                    className="absolute h-2 rounded-full"
                    style={r.gap >= 0 ? { left: "50%", background: SERIES.iris } : { right: "50%", background: SERIES.orange }}
                  />
                </div>
                <p className="mt-0.5 text-center text-[10px] font-semibold text-muted tabular">{r.gap > 0 ? `${plural(r.gap, "more buyer", "more buyers")}` : r.gap < 0 ? `${plural(-r.gap, "more listing", "more listings")}` : "Balanced"}</p>
              </td>
              <td className="px-3 text-right tabular">{r.median_price ? inr(r.median_price) : "-"}</td>
              <td className="px-3 text-right tabular">{r.price_per_sqft ? `₹${r.price_per_sqft.toLocaleString("en-IN")}` : "-"}</td>
              <td className="pl-3 text-right tabular">{r.deals}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function LocalitySection({ rows }: { rows: LocalityRow[] }) {
  const [metric, setMetric] = useState<HeatMetric>("demand")
  const opportunities = [...rows].filter((r) => r.gap > 0).sort((a, b) => b.gap - a.gap)
  const oversupplied = [...rows].filter((r) => r.gap < 0).sort((a, b) => a.gap - b.gap)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader
            title="Vadodara demand map"
            hint="Bubble size and colour depth follow the chosen measure"
            icon={<MapPinned className="h-4 w-4" />}
            action={<Segmented size="sm" value={metric} onChange={setMetric} options={[{ value: "demand", label: "Buyers" }, { value: "supply", label: "Listings" }, { value: "gap", label: "Gap" }]} />}
          />
          <HeatMap rows={rows} metric={metric} />
        </Card>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Where to source stock" hint="More buyers than listings" icon={<TrendingUp className="h-4 w-4" />} />
            {opportunities.length ? <RankBars rows={opportunities.map((r) => ({ label: r.name, value: r.gap, sub: `${r.demand} vs ${r.supply}` }))} limit={5} /> : <p className="text-sm text-muted">Supply covers demand everywhere.</p>}
          </Card>
          <Card>
            <CardHeader title="Where to push marketing" hint="More listings than active buyers" icon={<TrendingDown className="h-4 w-4" />} />
            {oversupplied.length ? <RankBars color={SERIES.orange} rows={oversupplied.map((r) => ({ label: r.name, value: -r.gap, sub: `${r.supply} vs ${r.demand}` }))} limit={5} /> : <p className="text-sm text-muted">No locality is oversupplied.</p>}
          </Card>
        </div>
      </div>
      <Card>
        <CardHeader title="Locality scorecard" hint="Sorted by total activity. Gap bar leans right when buyers outnumber listings." />
        <GapTable rows={rows} />
      </Card>
    </div>
  )
}
