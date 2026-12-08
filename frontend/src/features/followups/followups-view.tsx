"use client"

import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { CalendarClock, Check, MessageCircle, Phone, Users } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { EditButton } from "@/components/ui/edit-button"
import { Empty, ErrorState, Skeleton } from "@/components/ui/feedback"
import { Input } from "@/components/ui/field"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { Stat } from "@/components/ui/stat"
import { useApi, useWrite } from "@/lib/api/hooks"
import { cn } from "@/lib/cn"
import { when } from "@/lib/format"
import type { FollowUp } from "@/types/api"
import { FollowUpSheet } from "./followup-sheet"

type Bucket = "overdue" | "today" | "upcoming" | "done"
const CHANNEL = { call: Phone, whatsapp: MessageCircle, meeting: Users } as Record<string, typeof Phone>

function Row({ item, bucket, onEdit }: { item: FollowUp; bucket: Bucket; onEdit: (f: FollowUp) => void }) {
  const [open, setOpen] = useState(false)
  const [outcome, setOutcome] = useState("")
  const done = useWrite<{ status: string; outcome: string }>({ method: "PATCH", path: `/followups/${item.id}`, invalidate: ["followups", "dashboard", "timeline", "leads"], success: "Marked done" })
  const Icon = CHANNEL[item.channel] ?? Phone

  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="rounded-2xl bg-white/75 p-3 ring-1 ring-line/60">
      <div className="flex items-center gap-3">
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", bucket === "overdue" ? "bg-rose-50 text-rose-500" : bucket === "done" ? "bg-mint-50 text-mint-600" : "bg-iris-50 text-iris-500")}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <Link href={`/contacts/${item.contact.id}`} className="block truncate text-sm font-semibold hover:text-iris-600">{item.contact.name}</Link>
          <p className="truncate text-xs text-muted">{bucket === "done" ? item.outcome || "Completed" : item.note || `Follow up by ${item.channel}`}</p>
        </div>
        <div className="hidden text-right sm:block">
          <p className={cn("text-xs font-semibold", bucket === "overdue" ? "text-rose-500" : "text-ink-soft")}>{when(bucket === "done" ? item.completed_at : item.due_at)}</p>
          <p className="text-[11px] text-muted">{item.user.name}</p>
        </div>
        <a href={`tel:${item.contact.phone}`} className="hidden rounded-xl p-2 text-muted hover:bg-ink/5 hover:text-ink md:block" aria-label="Call"><Phone className="h-4 w-4" /></a>
        <EditButton label={`Edit follow up with ${item.contact.name}`} onClick={() => onEdit(item)} />
        {bucket !== "done" && <Button size="sm" variant="success" icon={<Check className="h-3.5 w-3.5" />} onClick={() => setOpen((v) => !v)}>Done</Button>}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 flex gap-2">
              <Input voice autoFocus value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Outcome, for example: wants to visit Sunday" />
              <Button loading={done.isPending} onClick={() => done.mutate({ status: "done", outcome })}>Save</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

export function FollowUpsView() {
  const [bucket, setBucket] = useState<Bucket>("today")
  const [editing, setEditing] = useState<FollowUp | null>(null)
  const summary = useApi<{ overdue: number; today: number; upcoming: number; done_week: number }>(["followups", "summary"], "/followups/summary")
  const { data, error, refetch } = useApi<FollowUp[]>(["followups", bucket], "/followups", { bucket })
  const s = summary.data

  return (
    <>
      <PageHeader eyebrow="Pipeline" title="Follow" accent="ups" description="Your daily call list. Clear the overdue ones first, then today's." />
      {s && (
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Overdue" value={s.overdue} tone="rose" icon={<CalendarClock className="h-5 w-5" />} onClick={() => setBucket("overdue")} />
          <Stat label="Due today" value={s.today} tone="iris" icon={<Phone className="h-5 w-5" />} onClick={() => setBucket("today")} />
          <Stat label="Coming up" value={s.upcoming} tone="sky" icon={<CalendarClock className="h-5 w-5" />} onClick={() => setBucket("upcoming")} />
          <Stat label="Done this week" value={s.done_week} tone="mint" icon={<Check className="h-5 w-5" />} onClick={() => setBucket("done")} />
        </div>
      )}
      <Segmented className="mb-4" value={bucket} onChange={setBucket} options={[
        { value: "overdue", label: "Overdue", count: s?.overdue },
        { value: "today", label: "Today", count: s?.today },
        { value: "upcoming", label: "Upcoming", count: s?.upcoming },
        { value: "done", label: "Done" },
      ]} />
      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : data.length === 0 ? (
        <Empty icon={<Check className="h-7 w-7" />} title="All clear" body="Nothing in this list. Nicely done." />
      ) : (
        <ul className="space-y-2"><AnimatePresence>{data.map((f) => <Row key={f.id} item={f} bucket={bucket} onEdit={setEditing} />)}</AnimatePresence></ul>
      )}
      {editing && <FollowUpSheet open onClose={() => setEditing(null)} contactId={editing.contact.id} name={editing.contact.name} initial={editing} />}
    </>
  )
}
