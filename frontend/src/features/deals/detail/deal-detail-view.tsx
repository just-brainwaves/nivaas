"use client"

import Link from "next/link"
import { ArrowLeft, Building2, CircleX, PartyPopper, Pencil, UserRound } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Reveal } from "@/components/motion/reveal"
import { Avatar } from "@/components/ui/avatar"
import { MetaBadge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { ErrorState, Skeleton } from "@/components/ui/feedback"
import { Field, Input } from "@/components/ui/field"
import { Sheet } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { PropertyCover } from "@/features/properties/cover"
import { useApi, useWrite } from "@/lib/api/hooks"
import { DEAL_STAGES } from "@/lib/labels"
import { day, inr } from "@/lib/format"
import type { Deal } from "@/types/api"
import { DealSheet } from "../deal-sheet"
import { MoneyPanel } from "./money-panel"
import { Negotiation } from "./negotiation"
import { StageStepper } from "./stage-stepper"

export function DealDetailView({ id }: { id: number }) {
  const { data: d, error, refetch } = useApi<Deal>(["deals", id], `/deals/${id}`)
  const update = useWrite<Record<string, unknown>>({ method: "PATCH", path: `/deals/${id}`, invalidate: ["deals", "properties", "dashboard", "finance"], success: false })
  const canEdit = useCan("deals.edit")
  const [editing, setEditing] = useState(false)
  const [closing, setClosing] = useState(false)
  const [losing, setLosing] = useState(false)
  const [final, setFinal] = useState("")
  const [reason, setReason] = useState("")

  if (error && !d) return <ErrorState message={error.message} onRetry={refetch} />
  if (!d) return <Skeleton className="h-96 rounded-[30px]" />

  const move = async (stage: string) => {
    if (stage === "closed") { setFinal(String(d.final_amount ?? d.asking_price)); setClosing(true); return }
    await update.mutateAsync({ stage })
    toast.success(`Moved to ${DEAL_STAGES[stage].label}`)
  }

  return (
    <div className="space-y-5">
      <Link href="/deals" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> All deals</Link>

      <Reveal>
        <section className="glass rounded-[30px] p-5 md:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-center">
            <PropertyCover id={d.property.id} src={d.property.images?.[0]} label={d.property.title} className="h-24 w-full shrink-0 rounded-2xl md:w-36" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted">{d.code}</span>
                <MetaBadge map={DEAL_STAGES} value={d.stage} />
                {canEdit && <Button size="sm" variant="soft" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(true)}>Edit deal</Button>}
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{d.property.title}</h1>
              <p className="mt-1 text-sm text-muted">Opened {day(d.created_at)}{d.closed_at && ` · closed ${day(d.closed_at)}`}{d.expected_close && !d.closed_at && ` · target ${day(d.expected_close)}`}</p>
            </div>
            <div className="md:text-right">
              <p className="text-xs text-muted">{d.final_amount ? "Agreed value" : "Asking"}</p>
              <p className="text-3xl font-semibold tracking-tight">{inr(d.final_amount ?? d.asking_price)}</p>
            </div>
          </div>
          {d.notes && <p className="mt-4 rounded-2xl bg-sun-50/80 px-4 py-3 text-sm whitespace-pre-line text-ink-soft">{d.notes}</p>}
          <div className="mt-6 flex flex-col gap-3 border-t border-line/70 pt-5 lg:flex-row lg:items-center">
            <StageStepper stage={d.stage} onChange={move} disabled={!canEdit || d.stage === "closed" || update.isPending} />
            {canEdit && d.stage !== "closed" && d.stage !== "lost" && (
              <div className="flex gap-2 lg:ml-auto">
                <Button variant="danger" size="sm" icon={<CircleX className="h-4 w-4" />} onClick={() => setLosing(true)}>Mark lost</Button>
                <Button variant="success" size="sm" icon={<PartyPopper className="h-4 w-4" />} onClick={() => move("closed")}>Close deal</Button>
              </div>
            )}
          </div>
        </section>
      </Reveal>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Reveal delay={0.05}><Negotiation dealId={d.id} asking={d.asking_price} /></Reveal>
          <Reveal delay={0.1}>
            <Card>
              <CardHeader title="People on this deal" icon={<UserRound className="h-4 w-4" />} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { role: "Buyer", person: d.buyer, href: `/contacts/${d.buyer.id}` },
                  d.seller && { role: "Seller", person: d.seller, href: `/contacts/${d.seller.id}` },
                  d.partner && { role: `Partner · ${d.partner_share_pct}% share`, person: d.partner, href: `/contacts/${d.partner.id}` },
                ].filter(Boolean).map((row) => {
                  const r = row as { role: string; person: { id: number; name: string; phone: string }; href: string }
                  const inner = (
                    <>
                      <Avatar name={r.person.name} size={38} />
                      <div><p className="text-[11px] text-muted">{r.role}</p><p className="text-sm font-semibold">{r.person.name}</p>{!r.person.phone && <p className="text-[11px] text-muted">Handled by the listing agent</p>}</div>
                    </>
                  )
                  return r.person.phone ? (
                    <Link key={r.role} href={r.href} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60 transition hover:bg-white">{inner}</Link>
                  ) : (
                    <div key={r.role} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60">{inner}</div>
                  )
                })}
                <div className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60">
                  <Avatar name={d.user.name} color={d.user.accent} size={38} />
                  <div><p className="text-[11px] text-muted">Handled by</p><p className="text-sm font-semibold">{d.user.name}</p></div>
                </div>
              </div>
              <Link href={`/properties/${d.property.id}`} className="mt-3 flex items-center gap-2 text-xs font-semibold text-iris-600"><Building2 className="h-3.5 w-3.5" /> Open the listing</Link>
            </Card>
          </Reveal>
        </div>
        <Reveal delay={0.1}><MoneyPanel deal={d} /></Reveal>
      </div>

      <DealSheet open={editing} onClose={() => setEditing(false)} initial={d} />
      <Sheet open={closing} onClose={() => setClosing(false)} title="Close this deal" description="The property is marked sold or rented and the buyer is converted."
        footer={<><Button variant="ghost" onClick={() => setClosing(false)}>Cancel</Button><Button variant="primary" icon={<PartyPopper className="h-4 w-4" />} loading={update.isPending} onClick={async () => { await update.mutateAsync({ stage: "closed", final_amount: Number(final) }); setClosing(false); toast.success("Deal closed. Congratulations!") }}>Confirm closing</Button></>}>
        <Field label="Final agreed amount (₹)" hint={final ? inr(Number(final), { compact: false }) : undefined}><Input type="number" value={final} onChange={(e) => setFinal(e.target.value)} /></Field>
      </Sheet>
      <Sheet open={losing} onClose={() => setLosing(false)} title="Mark as lost" description="Lost deals stay on record so the reason informs future pitches."
        footer={<><Button variant="ghost" onClick={() => setLosing(false)}>Cancel</Button><Button variant="danger" disabled={!reason} loading={update.isPending} onClick={async () => { await update.mutateAsync({ stage: "lost", lost_reason: reason }); setLosing(false) }}>Mark lost</Button></>}>
        <Field label="What happened?"><Input voice value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Buyer chose a project in Bhayli" /></Field>
      </Sheet>
    </div>
  )
}
