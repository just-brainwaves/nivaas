"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { CalendarClock, MapPin, MessageCircle, Phone, Users } from "lucide-react"
import { useState } from "react"
import { MetaBadge } from "@/components/ui/badge"
import { Card, CardHeader } from "@/components/ui/card"
import { Empty } from "@/components/ui/feedback"
import { Segmented } from "@/components/ui/segmented"
import type { Dashboard } from "@/features/analytics/types"
import { VISIT_STATUS } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { shortDay, time, when } from "@/lib/format"

const CHANNEL = { call: Phone, whatsapp: MessageCircle, meeting: Users } as Record<string, typeof Phone>

export function Agenda({ visits, followups }: Pick<Dashboard, "visits" | "followups">) {
  const [tab, setTab] = useState<"visits" | "followups">("visits")
  return (
    <Card className="h-full">
      <CardHeader
        title="Today's agenda"
        hint="Visits for today and tomorrow, plus follow ups due"
        icon={<CalendarClock className="h-4 w-4" />}
        action={
          <Segmented
            size="sm"
            value={tab}
            onChange={setTab}
            options={[
              { value: "visits", label: "Visits", count: visits.length },
              { value: "followups", label: "Calls", count: followups.length },
            ]}
          />
        }
      />
      <motion.ul key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-h-[330px] space-y-2 overflow-y-auto pr-1">
        {tab === "visits" &&
          (visits.length ? (
            visits.map((v) => (
              <li key={v.id} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60">
                <div className="w-14 shrink-0 text-center">
                  <p className="text-[10px] font-bold text-muted uppercase">{shortDay(v.at)}</p>
                  <p className="text-sm font-semibold tabular">{time(v.at)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{v.buyer}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-muted">
                    <MapPin className="h-3 w-3 shrink-0" /> {v.property}, {v.locality}
                  </p>
                </div>
                <MetaBadge map={VISIT_STATUS} value={v.status} />
              </li>
            ))
          ) : (
            <Empty icon={<CalendarClock className="h-7 w-7" />} title="A free calendar" body="No visits are booked for today or tomorrow." />
          ))}
        {tab === "followups" &&
          (followups.length ? (
            followups.map((f) => {
              const Icon = CHANNEL[f.channel] ?? Phone
              return (
                <li key={f.id}>
                  <Link href={`/buyers/${f.contact_id}`} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60 transition hover:bg-white">
                    <span className={cn("grid h-9 w-9 place-items-center rounded-xl", f.overdue ? "bg-rose-50 text-rose-500" : "bg-iris-50 text-iris-500")}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{f.contact}</p>
                      <p className="truncate text-xs text-muted">{f.note || "Follow up"}</p>
                    </div>
                    <span className={cn("text-xs font-semibold", f.overdue ? "text-rose-500" : "text-muted")}>{when(f.due_at)}</span>
                  </Link>
                </li>
              )
            })
          ) : (
            <Empty icon={<Phone className="h-7 w-7" />} title="Inbox zero" body="Nothing is due right now." />
          ))}
      </motion.ul>
    </Card>
  )
}
