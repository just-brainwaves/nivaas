"use client"

import { motion } from "motion/react"
import { BellPlus, CalendarPlus, Handshake, Mail, MessageCircle, Pencil, Phone } from "lucide-react"
import type { ReactNode } from "react"
import { Avatar } from "@/components/ui/avatar"
import { Badge, MetaBadge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/ui/field"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useWrite } from "@/lib/api/hooks"
import { PRIORITY, SOURCES, label } from "@/lib/labels"
import { day } from "@/lib/format"
import type { Contact } from "@/types/api"
import { formatPhone } from "@/lib/validate"

export type HeaderAction = "followup" | "visit" | "whatsapp" | "deal" | "edit"

function Action({ icon, children, onClick, href }: { icon: ReactNode; children: ReactNode; onClick?: () => void; href?: string }) {
  const cls = "flex flex-col items-center gap-1.5 rounded-2xl bg-white/70 px-3 py-3 text-[11px] font-semibold text-ink-soft ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:bg-white hover:text-iris-600"
  return href ? (
    <a href={href} className={cls}><span className="text-iris-500">{icon}</span>{children}</a>
  ) : (
    <button onClick={onClick} className={cls}><span className="text-iris-500">{icon}</span>{children}</button>
  )
}

export function ContactHeader({ contact: c, onAction }: { contact: Contact; onAction: (a: HeaderAction) => void }) {
  const canAssign = useCan("leads.assign")
  const canEdit = useCan("contacts.edit")
  const { active } = useTeam()
  const assign = useWrite<{ user_id: number }>({ path: `/contacts/${c.id}/assign`, invalidate: ["contacts", "leads", "timeline"], success: "Reassigned" })
  const patch = useWrite<Partial<Contact>>({ method: "PATCH", path: `/contacts/${c.id}`, invalidate: ["contacts", "leads"], success: "Updated" })

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden rounded-[30px] p-5 md:p-7">
      <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-iris-200/60 blur-3xl" />
      <div className="relative flex flex-col gap-6 2xl:flex-row 2xl:items-center">
        <div className="flex flex-1 items-center gap-4">
          <Avatar name={c.name} size={72} className="ring-4" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{c.name}</h1>
              <span className="font-mono text-xs text-muted">{c.code}</span>
              {canEdit && <Button size="sm" variant="soft" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => onAction("edit")}>Edit profile</Button>}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.is_buyer && <Badge tone="iris">Buyer</Badge>}
              {c.is_seller && <Badge tone="coral">Seller</Badge>}
              {c.is_partner && <Badge tone="mint">Partner{c.partner_share_pct ? ` · ${c.partner_share_pct}% share` : ""}</Badge>}
              <MetaBadge map={PRIORITY} value={c.priority} />
              <Badge tone="slate">{label(SOURCES, c.source)}</Badge>
            </div>
            <p className="mt-2 text-xs text-muted">Customer since {day(c.created_at)}{c.email && ` · ${c.email}`}{c.company && ` · ${c.company}`}{c.address && ` · ${c.address}`}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 2xl:w-[460px]">
          <Action icon={<Phone className="h-4 w-4" />} href={`tel:${c.phone}`}>Call</Action>
          <Action icon={<MessageCircle className="h-4 w-4" />} onClick={() => onAction("whatsapp")}>WhatsApp</Action>
          <Action icon={<BellPlus className="h-4 w-4" />} onClick={() => onAction("followup")}>Follow up</Action>
          <Action icon={<CalendarPlus className="h-4 w-4" />} onClick={() => onAction("visit")}>Visit</Action>
          <Action icon={<Handshake className="h-4 w-4" />} onClick={() => onAction("deal")}>Deal</Action>
          {c.email ? <Action icon={<Mail className="h-4 w-4" />} href={`mailto:${c.email}`}>Email</Action> : <Action icon={<Phone className="h-4 w-4" />} href={`https://wa.me/91${c.whatsapp || c.phone}`}>Open chat</Action>}
        </div>
      </div>
      <div className="relative mt-5 grid grid-cols-1 gap-3 border-t border-line/70 pt-4 sm:grid-cols-3">
        <div>
          <p className="mb-1 text-[11px] font-semibold text-muted">Owner</p>
          {canAssign ? (
            <Select value={c.assigned_to_id ?? ""} onChange={(e) => assign.mutate({ user_id: Number(e.target.value) })}>
              {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          ) : (
            <p className="text-sm font-semibold">{c.assigned_to?.name ?? "Unassigned"}</p>
          )}
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold text-muted">Priority</p>
          <Select value={c.priority} disabled={!canEdit} onChange={(e) => patch.mutate({ priority: e.target.value })}>
            <option value="hot">Hot</option><option value="warm">Warm</option><option value="cold">Cold</option>
          </Select>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold text-muted">Phone</p>
          <p className="flex h-10 items-center text-sm font-semibold tabular">{formatPhone(c.phone)}{c.alt_phone && <span className="ml-2 text-xs font-normal text-muted">alt {formatPhone(c.alt_phone)}</span>}</p>
        </div>
      </div>
      {c.notes && <p className="relative mt-4 rounded-2xl bg-sun-50/80 px-4 py-3 text-sm text-ink-soft">{c.notes}</p>}
    </motion.section>
  )
}
