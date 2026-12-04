"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { Building2, ChevronRight, ListChecks, Phone } from "lucide-react"
import { Avatar } from "@/components/ui/avatar"
import { Badge, MetaBadge } from "@/components/ui/badge"
import { EditButton } from "@/components/ui/edit-button"
import { PRIORITY, SOURCES, label } from "@/lib/labels"
import { ago, plural } from "@/lib/format"
import type { Contact } from "@/types/api"
import { formatPhone } from "@/lib/validate"

const STATUS_TONE = { new: "sky", active: "iris", converted: "mint", lost: "rose", inactive: "slate" } as const

export function ContactRow({ contact: c, index, onEdit }: { contact: Contact; index: number; onEdit?: (c: Contact) => void }) {
  return (
    <motion.li initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 14) * 0.025 }} className="flex items-center">
      <Link href={`/contacts/${c.id}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/80 md:px-4">
        <Avatar name={c.name} size={42} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{c.name}</p>
            {c.is_buyer && c.is_seller && <Badge tone="iris">Buyer and seller</Badge>}
            {c.company && <span className="truncate text-xs text-muted">{c.company}</span>}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
            <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {formatPhone(c.phone)}</span>
            <span>{label(SOURCES, c.source)}</span>
            {c.requirement_count > 0 && <span className="flex items-center gap-1"><ListChecks className="h-3 w-3" /> {plural(c.requirement_count, "requirement")}</span>}
            {c.property_count > 0 && <span className="flex items-center gap-1"><Building2 className="h-3 w-3" /> {plural(c.property_count, "property", "properties")}</span>}
          </p>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <MetaBadge map={PRIORITY} value={c.priority} />
          <Badge tone={STATUS_TONE[c.status as keyof typeof STATUS_TONE] ?? "slate"}>{c.status.charAt(0).toUpperCase() + c.status.slice(1)}</Badge>
        </div>
        <div className="hidden w-36 text-right lg:block">
          {c.assigned_to && <p className="truncate text-xs font-medium text-ink-soft">{c.assigned_to.name}</p>}
          <p className="text-[11px] text-muted">{ago(c.updated_at)}</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
      </Link>
      {onEdit && <EditButton label={`Edit ${c.name}`} onClick={() => onEdit(c)} className="mr-1" />}
    </motion.li>
  )
}
