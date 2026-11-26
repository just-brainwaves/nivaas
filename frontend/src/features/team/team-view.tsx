"use client"

import { motion } from "motion/react"
import { CalendarCheck, Handshake, PhoneCall, Plus, Settings2, UserPlus } from "lucide-react"
import { useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ErrorState, SkeletonGrid } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { useCan } from "@/features/auth/store"
import type { Scorecard } from "@/features/analytics/types"
import { useTeam } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { ago, inr } from "@/lib/format"
import type { User } from "@/types/api"
import { EmployeeSheet } from "./employee-sheet"

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white/60 px-2.5 py-2 ring-1 ring-line/60">
      <p className="flex items-center gap-1 text-[10px] font-semibold text-muted">{icon}{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular">{value}</p>
    </div>
  )
}

export function TeamView() {
  const canManage = useCan("team.manage")
  const { team } = useTeam()
  const { data: cards, error, refetch } = useApi<Scorecard[]>(["team"], "/team/performance")
  const [editing, setEditing] = useState<User | undefined>()
  const [open, setOpen] = useState(false)
  const byId = new Map((cards ?? []).map((c) => [c.id, c]))
  const ranked = [...team].sort((a, b) => Number(b.is_active) - Number(a.is_active) || (byId.get(b.id)?.score ?? 0) - (byId.get(a.id)?.score ?? 0))

  return (
    <>
      <PageHeader eyebrow="Business" title="The" accent="team" description="Each person's activity, targets and results over the last twelve months."
        actions={canManage && <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setEditing(undefined); setOpen(true) }}>Add employee</Button>} />
      {error && !cards ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !cards ? (
        <SkeletonGrid count={6} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ranked.map((u, i) => {
            const c = byId.get(u.id)
            return (
              <motion.article key={u.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -3 }}
                className={`glass relative overflow-hidden rounded-[var(--radius-card)] p-5 ${u.is_active ? "" : "opacity-60 grayscale"}`}>
                <div className="pointer-events-none absolute -top-14 -right-14 h-40 w-40 rounded-full opacity-30 blur-2xl" style={{ background: u.accent }} />
                <div className="relative flex items-start gap-3">
                  <Avatar name={u.name} color={u.accent} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{u.name}</p>
                    <p className="truncate text-xs text-muted">{u.title || u.role.name}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone="iris">{u.role.name}</Badge>
                      {!u.is_active && <Badge tone="rose">Deactivated</Badge>}
                      {u.manager && <Badge tone="slate">Reports to {u.manager.name.split(" ")[0]}</Badge>}
                    </div>
                  </div>
                  {canManage && <Button size="iconSm" variant="ghost" onClick={() => { setEditing(u); setOpen(true) }} aria-label="Edit"><Settings2 className="h-4 w-4" /></Button>}
                </div>
                {c && (
                  <>
                    <div className="relative mt-4 grid grid-cols-4 gap-2">
                      <Metric icon={<UserPlus className="h-3 w-3" />} label="Buyers" value={c.buyers} />
                      <Metric icon={<PhoneCall className="h-3 w-3" />} label="Calls" value={c.calls} />
                      <Metric icon={<CalendarCheck className="h-3 w-3" />} label="Visits" value={c.visits_done} />
                      <Metric icon={<Handshake className="h-3 w-3" />} label="Deals" value={c.deals_closed} />
                    </div>
                    <div className="relative mt-4 flex items-end justify-between">
                      <div>
                        <p className="text-[11px] text-muted">Brokerage generated</p>
                        <p className="text-xl font-semibold tracking-tight">{inr(c.brokerage)}</p>
                      </div>
                      {c.target > 0 && (
                        <div className="w-32 text-right">
                          <p className="text-[11px] text-muted">{c.deals_this_month} of {c.target} this month</p>
                          <div className="mt-1 h-1.5 rounded-full bg-ink/5"><motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(c.achievement, 100)}%` }} transition={{ duration: 0.8 }} className="h-full rounded-full" style={{ background: u.accent }} /></div>
                        </div>
                      )}
                    </div>
                    {c.followups_overdue > 0 && <p className="relative mt-3 text-[11px] font-semibold text-rose-500">{c.followups_overdue} follow ups overdue</p>}
                  </>
                )}
                <p className="relative mt-3 text-[11px] text-muted">{u.last_login_at ? `Last seen ${ago(u.last_login_at)}` : "Has not signed in yet"}</p>
              </motion.article>
            )
          })}
        </div>
      )}
      <EmployeeSheet open={open} onClose={() => setOpen(false)} user={editing} />
    </>
  )
}
