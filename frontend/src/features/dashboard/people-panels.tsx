"use client"

import Link from "next/link"
import { Crown, Flame } from "lucide-react"
import { Avatar } from "@/components/ui/avatar"
import { MetaBadge } from "@/components/ui/badge"
import { Card, CardHeader } from "@/components/ui/card"
import type { Dashboard } from "@/features/analytics/types"
import { LEAD_STAGES } from "@/lib/labels"
import { ago, inr } from "@/lib/format"

export function Leaders({ leaders }: Pick<Dashboard, "leaders">) {
  const people = leaders.filter((l) => l.role !== "Owner").slice(0, 5)
  const top = Math.max(...people.map((p) => p.score), 1)
  return (
    <Card className="h-full">
      <CardHeader title="Leaderboard" hint="Score blends deals, visits, follow ups and new records" icon={<Crown className="h-4 w-4" />} action={<Link href="/team" className="text-xs font-semibold text-iris-600">Team</Link>} />
      <ol className="space-y-3">
        {people.map((p, index) => (
          <li key={p.id} className="flex items-center gap-3">
            <span className="w-4 text-center text-xs font-bold text-muted">{index + 1}</span>
            <Avatar name={p.name} color={p.accent} size={34} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[13px] font-semibold">{p.name}</p>
                <p className="text-xs font-semibold tabular">{p.score}</p>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-ink/5">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(p.score / top) * 100}%`, background: p.accent }} />
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {p.deals_closed} deals · {p.visits_done} visits · {inr(p.brokerage)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  )
}

export function HotLeads({ leads }: { leads: Dashboard["hot_leads"] }) {
  return (
    <Card className="h-full">
      <CardHeader title="Hot leads" hint="Most recently active, highest intent" icon={<Flame className="h-4 w-4" />} action={<Link href="/leads?priority=hot" className="text-xs font-semibold text-iris-600">All leads</Link>} />
      <ul className="space-y-1.5">
        {leads.map((lead) => (
          <li key={lead.id}>
            <Link href={`/buyers/${lead.contact_id}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-white/70">
              <Avatar name={lead.name} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{lead.name}</p>
                <p className="truncate text-[11px] text-muted">{lead.employee} · {ago(lead.updated_at)}</p>
              </div>
              <MetaBadge map={LEAD_STAGES} value={lead.stage} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
