"use client"

import { addDays, format, isSameDay, isToday, startOfWeek } from "date-fns"
import { motion } from "motion/react"
import { CalendarPlus, ChevronLeft, ChevronRight, MapPin } from "lucide-react"
import { useMemo, useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { toneClasses } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { Select } from "@/components/ui/field"
import { PageHeader } from "@/components/ui/page-header"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { VISIT_STATUS } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { time } from "@/lib/format"
import { useUrlState } from "@/lib/use-url-state"
import type { Visit } from "@/types/api"
import { OutcomeSheet } from "./outcome-sheet"
import { ScheduleVisitSheet } from "./schedule-sheet"

export function VisitsView() {
  const url = useUrlState()
  const canSeeAll = useCan("contacts.view_all")
  const { active } = useTeam()
  const [anchor, setAnchor] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [selected, setSelected] = useState<Visit | null>(null)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(anchor, i)), [anchor])
  const owner = url.get("owner")

  const { data, error, refetch } = useApi<Visit[]>(["visits", "week"], "/visits", {
    start: format(anchor, "yyyy-MM-dd"),
    end: format(addDays(anchor, 6), "yyyy-MM-dd"),
    user_id: owner,
  })

  return (
    <>
      <PageHeader
        eyebrow="Pipeline"
        title="Site"
        accent="visits"
        description="Plan the week, log outcomes on the spot, and never lose track of what the buyer felt."
        actions={<Button icon={<CalendarPlus className="h-4 w-4" />} onClick={() => url.set({ new: "1" })}>Plan visit</Button>}
      />
      <div className="glass mb-5 flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] p-3">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => setAnchor((a) => addDays(a, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="soft" onClick={() => setAnchor(startOfWeek(new Date(), { weekStartsOn: 1 }))}>This week</Button>
          <Button size="icon" variant="ghost" onClick={() => setAnchor((a) => addDays(a, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <p className="text-sm font-semibold">{format(anchor, "d MMM")} to {format(addDays(anchor, 6), "d MMM yyyy")}</p>
        <span className="text-xs text-muted">{data?.length ?? 0} visits</span>
        {canSeeAll && (
          <div className="ml-auto w-48">
            <Select value={owner} onChange={(e) => url.set({ owner: e.target.value })} aria-label="Employee">
              <option value="">Whole team</option>
              {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          </div>
        )}
      </div>

      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="h-[520px] rounded-[var(--radius-card)]" />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {days.map((d, di) => {
            const items = data.filter((v) => isSameDay(new Date(v.scheduled_at), d))
            return (
              <motion.section key={d.toISOString()} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: di * 0.04 }}
                className={cn("glass min-h-40 rounded-[var(--radius-card)] p-2.5 md:min-h-[460px]", isToday(d) && "ring-2 ring-iris-300")}>
                <header className="mb-2 flex items-baseline justify-between px-1">
                  <p className={cn("text-xs font-bold uppercase", isToday(d) ? "text-iris-600" : "text-muted")}>{format(d, "EEE")}</p>
                  <p className={cn("text-lg font-semibold tabular", isToday(d) && "text-iris-600")}>{format(d, "d")}</p>
                </header>
                <div className="space-y-2">
                  {items.map((v) => {
                    const tone = VISIT_STATUS[v.status]?.tone ?? "slate"
                    return (
                      <button key={v.id} onClick={() => setSelected(v)} className={cn("w-full rounded-xl p-2 text-left ring-1 ring-inset transition hover:-translate-y-0.5", toneClasses[tone])}>
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-bold tabular">{time(v.scheduled_at)}</p>
                          <Avatar name={v.user.name} color={v.user.accent} size={18} className="ring-1" />
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-ink">{v.contact.name}</p>
                        <p className="flex items-center gap-0.5 truncate text-[10px] text-ink-soft"><MapPin className="h-2.5 w-2.5 shrink-0" />{v.property.title}</p>
                      </button>
                    )
                  })}
                  {!items.length && <p className="px-1 py-4 text-center text-[11px] text-muted/70 md:py-10">Free</p>}
                </div>
              </motion.section>
            )
          })}
        </div>
      )}
      <OutcomeSheet visit={selected} onClose={() => setSelected(null)} />
      <ScheduleVisitSheet open={url.get("new") === "1"} onClose={() => url.set({ new: null })} />
    </>
  )
}
