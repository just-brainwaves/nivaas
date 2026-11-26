"use client"

import { BedDouble, Building2, Wallet } from "lucide-react"
import { GroupedBars } from "@/components/charts/grouped-bars"
import { SERIES } from "@/components/charts/theme"
import { Card, CardHeader } from "@/components/ui/card"
import type { Analytics } from "../types"

const DEMAND_SUPPLY = [
  { key: "demand", label: "Buyer demand", color: SERIES.iris },
  { key: "supply", label: "Live listings", color: SERIES.orange },
]

export function MarketSection({ data }: { data: Analytics }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardHeader title="Budget bands" hint="Sale requirements by top budget against listings by asking price" icon={<Wallet className="h-4 w-4" />} />
        <GroupedBars data={data.budgets} x="band" series={DEMAND_SUPPLY} height={260} />
      </Card>
      <Card>
        <CardHeader title="Property types" hint="What buyers ask for and what you hold" icon={<Building2 className="h-4 w-4" />} />
        <GroupedBars data={data.categories.slice(0, 7)} x="category" series={DEMAND_SUPPLY} height={300} horizontal />
      </Card>
      <Card>
        <CardHeader title="Configuration" hint="BHK demand versus BHK stock" icon={<BedDouble className="h-4 w-4" />} />
        <GroupedBars data={data.configurations} x="bhk" series={DEMAND_SUPPLY} height={300} />
      </Card>
    </div>
  )
}
