"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { BadgePercent, Clock, HandCoins, IndianRupee, Landmark, Users, Wallet } from "lucide-react"
import { useState } from "react"
import { GroupedBars } from "@/components/charts/grouped-bars"
import { RankBars } from "@/components/charts/rank-bars"
import { SERIES } from "@/components/charts/theme"
import { Item, Reveal, Stagger } from "@/components/motion/reveal"
import { MetaBadge } from "@/components/ui/badge"
import { Card, CardHeader } from "@/components/ui/card"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { Stat } from "@/components/ui/stat"
import { AnalyticsFilterBar } from "@/features/analytics/filter-bar"
import type { AnalyticsFilters } from "@/features/analytics/types"
import { useApi } from "@/lib/api/hooks"
import { DEAL_STAGES } from "@/lib/labels"
import { inr, monthLabel, shortDay } from "@/lib/format"

type FinanceSummary = {
  expected: number
  received: number
  pending: number
  partner_due: number
  partner_paid: number
  incentive_due: number
  net: number
  lifetime_pending: number
  outstanding: { deal_id: number; code: string; buyer: string; property: string; employee: string; expected: number; received: number; pending: number; stage: string; closed_at: string | null }[]
  monthly: { month: string; expected: number; received: number; partner: number }[]
  by_employee: { user_id: number; name: string; expected: number; received: number; incentive: number }[]
}

export function FinanceView() {
  const [filters, setFilters] = useState<AnalyticsFilters>({})
  const { data, error, refetch } = useApi<FinanceSummary>(["finance"], "/finance/summary", filters as Record<string, unknown>, { placeholderData: (p) => p })
  const money = (n: number) => inr(n)

  return (
    <>
      <PageHeader eyebrow="Business" title="Commission and" accent="brokerage" description="Expected, received and pending brokerage, partner payouts and incentives. Internal tracking, not statutory accounts." />
      <AnalyticsFilterBar value={filters} onChange={setFilters} />
      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div>
      ) : (
        <div className="space-y-5">
          <Stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Item><Stat label="Expected brokerage" value={data.expected} format={money} icon={<IndianRupee className="h-5 w-5" />} tone="iris" /></Item>
            <Item><Stat label="Received" value={data.received} format={money} icon={<Wallet className="h-5 w-5" />} tone="mint" hint={data.expected ? `${Math.round((data.received / data.expected) * 100)}% collected` : undefined} /></Item>
            <Item><Stat label="Pending" value={data.pending} format={money} icon={<Clock className="h-5 w-5" />} tone="sun" hint={`${inr(data.lifetime_pending)} across all time`} /></Item>
            <Item><Stat label="Net to company" value={data.net} format={money} icon={<Landmark className="h-5 w-5" />} tone="coral" hint={`after ${inr(data.partner_due)} partners, ${inr(data.incentive_due)} incentives`} /></Item>
          </Stagger>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.5fr_1fr]">
            <Reveal delay={0.05}>
              <Card className="h-full">
                <CardHeader title="Monthly brokerage" hint="Expected on deals closed that month against cash received" icon={<HandCoins className="h-4 w-4" />} />
                <GroupedBars data={data.monthly.map((m) => ({ ...m, label: monthLabel(m.month) }))} x="label" format={money} height={290}
                  series={[{ key: "expected", label: "Expected", color: SERIES.iris }, { key: "received", label: "Received", color: SERIES.aqua }]} />
              </Card>
            </Reveal>
            <Reveal delay={0.1}>
              <Card className="h-full">
                <CardHeader title="By employee" hint="Brokerage generated in range" icon={<Users className="h-4 w-4" />} />
                <RankBars rows={data.by_employee.map((e) => ({ label: e.name, value: e.expected, sub: `incentive ${inr(e.incentive)}` }))} format={money} />
              </Card>
            </Reveal>
          </div>

          <Reveal delay={0.15}>
            <Card>
              <CardHeader title="Outstanding collections" hint="Largest pending amounts first" icon={<BadgePercent className="h-4 w-4" />} />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead><tr className="text-left text-[11px] font-semibold text-muted"><th className="py-2">Deal</th><th>Buyer</th><th>Stage</th><th>Employee</th><th className="text-right">Expected</th><th className="text-right">Received</th><th className="text-right">Pending</th></tr></thead>
                  <tbody className="divide-y divide-line/60">
                    {data.outstanding.map((o, i) => (
                      <motion.tr key={o.deal_id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="hover:bg-white/60">
                        <td className="py-2.5"><Link href={`/deals/${o.deal_id}`} className="font-semibold hover:text-iris-600">{o.property}</Link><p className="font-mono text-[10px] text-muted">{o.code}{o.closed_at && ` · closed ${shortDay(o.closed_at)}`}</p></td>
                        <td>{o.buyer}</td>
                        <td><MetaBadge map={DEAL_STAGES} value={o.stage} /></td>
                        <td className="text-ink-soft">{o.employee}</td>
                        <td className="text-right tabular">{inr(o.expected)}</td>
                        <td className="text-right tabular text-mint-600">{inr(o.received)}</td>
                        <td className="text-right font-semibold tabular text-coral-600">{inr(o.pending)}</td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
                {!data.outstanding.length && <p className="py-8 text-center text-sm text-muted">Every rupee is collected.</p>}
              </div>
            </Card>
          </Reveal>
        </div>
      )}
    </>
  )
}
