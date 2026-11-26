"use client"

import { Gavel } from "lucide-react"
import { useState } from "react"
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ChartTooltip, Legend } from "@/components/charts/parts"
import { AXIS, GRID, SERIES } from "@/components/charts/theme"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/field"
import { Segmented } from "@/components/ui/segmented"
import { useApi, useWrite } from "@/lib/api/hooks"
import { inr, shortDay } from "@/lib/format"
import type { Offer } from "@/types/api"

type Point = { round: string; at: string; buyer?: number; seller?: number }

/** Carries the latest offer from each side forward so both lines stay continuous. */
function buildSeries(offers: Offer[]): Point[] {
  const points: Point[] = []
  const latest: { buyer?: number; seller?: number } = {}
  offers.forEach((offer, index) => {
    latest[offer.party] = offer.amount
    points.push({ round: `R${index + 1}`, at: shortDay(offer.at), ...latest })
  })
  return points
}

/** Buyer and seller offers converging over time, with the asking price as a reference line. */
export function Negotiation({ dealId, asking }: { dealId: number; asking: number }) {
  const { data = [] } = useApi<Offer[]>(["deals", dealId, "offers"], `/deals/${dealId}/offers`)
  const [party, setParty] = useState<"buyer" | "seller">("buyer")
  const [amount, setAmount] = useState("")
  const add = useWrite({ path: `/deals/${dealId}/offers`, invalidate: ["deals", "timeline"], success: "Offer recorded" })

  const series = buildSeries(data)
  const last = series[series.length - 1]
  const gap = last?.buyer && last?.seller ? last.seller - last.buyer : null

  return (
    <Card>
      <CardHeader title="Negotiation" hint={gap !== null ? `Gap between latest offers: ${inr(gap)}` : "Record each offer to see the gap close"} icon={<Gavel className="h-4 w-4" />} />
      {series.length > 0 && (
        <div className="space-y-3">
          <Legend series={[{ key: "buyer", label: "Buyer offer", color: SERIES.iris }, { key: "seller", label: "Seller counter", color: SERIES.orange }]} />
          <div className="h-52">
            <ResponsiveContainer>
              <LineChart data={series} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="round" {...AXIS} />
                <YAxis {...AXIS} width={72} tickFormatter={(v) => inr(v)} domain={["dataMin - 100000", "dataMax + 100000"]} />
                <Tooltip content={<ChartTooltip format={(v) => inr(v)} />} />
                <ReferenceLine y={asking} stroke="#c9c7d4" strokeDasharray="4 4" label={{ value: "Asking", fill: "#7c7b88", fontSize: 10, position: "insideTopRight" }} />
                <Line type="stepAfter" dataKey="buyer" name="Buyer offer" stroke={SERIES.iris} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} connectNulls />
                <Line type="stepAfter" dataKey="seller" name="Seller counter" stroke={SERIES.orange} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Segmented size="sm" className="shrink-0 self-start" value={party} onChange={setParty} options={[{ value: "buyer", label: "Buyer" }, { value: "seller", label: "Seller" }]} />
        <Input type="number" placeholder="Offer amount in ₹" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Button loading={add.isPending} disabled={!amount} onClick={async () => { await add.mutateAsync({ party, amount: Number(amount) }); setAmount("") }}>Record</Button>
      </div>
    </Card>
  )
}
