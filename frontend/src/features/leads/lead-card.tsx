"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { BellRing, GripVertical } from "lucide-react"
import { Avatar } from "@/components/ui/avatar"
import { MetaBadge } from "@/components/ui/badge"
import { PRIORITY, SOURCES, label } from "@/lib/labels"
import { cn } from "@/lib/cn"
import { ago, when } from "@/lib/format"
import type { Lead } from "@/types/api"

export function LeadCard({ lead, onDragStart }: { lead: Lead; onDragStart: (id: number) => void }) {
  const overdue = lead.next_followup_at && new Date(lead.next_followup_at) < new Date()
  return (
    <motion.div
      layout
      layoutId={`lead-${lead.id}`}
      draggable
      onDragStart={() => onDragStart(lead.id)}
      className="group cursor-grab rounded-2xl bg-white/90 p-3 shadow-[var(--shadow-soft)] ring-1 ring-line/60 transition-shadow hover:shadow-[var(--shadow-lift)] active:cursor-grabbing"
    >
      <div className="flex items-start gap-2.5">
        <Avatar name={lead.contact.name} size={32} />
        <div className="min-w-0 flex-1">
          <Link href={`/contacts/${lead.contact.id}`} className="block truncate text-[13px] font-semibold hover:text-iris-600">{lead.contact.name}</Link>
          <p className="truncate text-[11px] text-muted">{label(SOURCES, lead.source)} · {ago(lead.updated_at)}</p>
        </div>
        <GripVertical className="h-4 w-4 text-muted/50 opacity-0 transition group-hover:opacity-100" />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <MetaBadge map={PRIORITY} value={lead.priority} />
        {lead.assigned_to && <Avatar name={lead.assigned_to.name} color={lead.assigned_to.accent} size={22} />}
      </div>
      {lead.next_followup_at && (
        <p className={cn("mt-2 flex items-center gap-1 text-[11px] font-medium", overdue ? "text-rose-500" : "text-muted")}>
          <BellRing className="h-3 w-3" /> {overdue ? "Overdue · " : ""}{when(lead.next_followup_at)}
        </p>
      )}
    </motion.div>
  )
}
