"use client"

import { useRouter } from "next/navigation"
import { Building2, CalendarRange, Flame, Handshake, IndianRupee, KanbanSquare, Timer, UserRound } from "lucide-react"
import { Item, Stagger } from "@/components/motion/reveal"
import { Stat } from "@/components/ui/stat"
import { useCan } from "@/features/auth/store"
import type { Kpis } from "@/features/analytics/types"
import { inr } from "@/lib/format"

export function KpiGrid({ kpis }: { kpis: Kpis }) {
  const router = useRouter()
  const finance = useCan("finance.view")
  const money = (n: number) => inr(n)

  const tiles = [
    { label: "Available properties", value: kpis.available_properties, icon: <Building2 className="h-5 w-5" />, tone: "iris" as const, delta: kpis.deltas.properties, hint: `${kpis.total_properties} on record`, href: "/properties" },
    { label: "Total buyers", value: kpis.total_buyers, icon: <UserRound className="h-5 w-5" />, tone: "sky" as const, delta: kpis.deltas.buyers, hint: `${kpis.this_month.buyers} joined this month`, href: "/buyers" },
    { label: "Active leads", value: kpis.active_leads, icon: <KanbanSquare className="h-5 w-5" />, tone: "sun" as const, hint: `${kpis.lead_conversion}% convert`, href: "/leads" },
    { label: "Hot leads", value: kpis.hot_leads, icon: <Flame className="h-5 w-5" />, tone: "coral" as const, hint: "Prioritise these today", href: "/leads?priority=hot" },
    { label: "Visits this week", value: kpis.upcoming_visits, icon: <CalendarRange className="h-5 w-5" />, tone: "mint" as const, href: "/visits" },
    { label: "Live negotiations", value: kpis.active_negotiations, icon: <Handshake className="h-5 w-5" />, tone: "rose" as const, href: "/deals" },
    { label: "Deals closed", value: kpis.deals_closed, icon: <Timer className="h-5 w-5" />, tone: "iris" as const, delta: kpis.deltas.deals_closed, hint: `${inr(kpis.closed_value)} in value`, href: "/deals" },
    finance
      ? { label: "Pending brokerage", value: kpis.pending_commission, icon: <IndianRupee className="h-5 w-5" />, tone: "sun" as const, format: money, hint: `${inr(kpis.received_commission)} received`, href: "/finance" }
      : { label: "Overdue follow ups", value: kpis.overdue_followups, icon: <Timer className="h-5 w-5" />, tone: "rose" as const, href: "/followups" },
  ]

  return (
    <Stagger className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {tiles.map(({ href, ...tile }) => (
        <Item key={tile.label}>
          <Stat {...tile} onClick={() => router.push(href)} />
        </Item>
      ))}
    </Stagger>
  )
}
