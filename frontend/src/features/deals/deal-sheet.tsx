"use client"

import { useRouter } from "next/navigation"
import { Handshake } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea } from "@/components/ui/field"
import { Grid } from "@/components/ui/form-section"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { ContactPicker, PropertyPicker } from "@/features/pickers/pickers"
import { useApi, useWrite } from "@/lib/api/hooks"
import { DEAL_STAGES } from "@/lib/labels"
import { inr } from "@/lib/format"
import type { Contact, ContactBrief, Deal, Page, PropertyBrief } from "@/types/api"

type Props = { open: boolean; onClose: () => void; buyerId?: number; initial?: Deal }

const EARLY = ["interested", "shared", "visited"]
const text = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : String(v))
const num = (v: string) => (v === "" ? null : Number(v))

export function DealSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.initial ? `Edit deal ${props.initial.code}` : "Open a deal"} description={props.initial ? "Brokerage is worked out again when you save." : "Links buyer, seller, property and owner in one place, with brokerage worked out for you."}>
      <DealForm {...props} />
    </Sheet>
  )
}

function Chosen({ label, value, onChange }: { label: string; value: string; onChange?: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-ink/[0.03] px-3.5 py-3">
      <div className="min-w-0 flex-1"><p className="text-xs text-muted">{label}</p><p className="truncate text-sm font-semibold">{value}</p></div>
      {onChange && <Button size="sm" variant="soft" onClick={onChange}>Change</Button>}
    </div>
  )
}

/** Native select that always keeps the saved person, even when they are outside this user's list. */
function PersonSelect({ role, value, saved, empty, onChange }: { role: "seller" | "partner"; value: string; saved?: ContactBrief | null; empty: string; onChange: (v: string) => void }) {
  const { data } = useApi<Page<Contact>>(["contacts"], "/contacts", { role, size: 200 })
  const items = data?.items ?? []
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{empty}</option>
      {saved && !items.some((c) => c.id === saved.id) && <option value={saved.id}>{saved.name}</option>}
      {items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </Select>
  )
}

function DealForm({ onClose, buyerId, initial }: Props) {
  const router = useRouter()
  const canAssign = useCan("leads.assign")
  const { active } = useTeam()
  const [buyer, setBuyer] = useState<number | null>(initial?.buyer.id ?? buyerId ?? null)
  const [property, setProperty] = useState<PropertyBrief | null>(initial?.property ?? null)
  const [picking, setPicking] = useState({ buyer: !initial && !buyerId, property: !initial })
  const [f, setF] = useState({
    stage: "interested", mode: initial?.brokerage_mode ?? "percent", value: text(initial?.brokerage_value ?? 1),
    asking: text(initial?.asking_price), final: text(initial?.final_amount), token: text(initial?.token_amount), booking: text(initial?.booking_amount),
    expected_close: text(initial?.expected_close), seller: text(initial?.seller?.id), partner: text(initial?.partner?.id),
    partner_share: text(initial?.partner_share_pct ?? 0), incentive: text(initial?.incentive_pct ?? 10), owner: text(initial?.user.id), notes: initial?.notes ?? "",
  })
  const put = (changes: Partial<typeof f>) => setF((x) => ({ ...x, ...changes }))
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => put({ [k]: e.target.value })
  const save = useWrite<Record<string, unknown>, Deal>({
    method: initial ? "PATCH" : "POST",
    path: initial ? `/deals/${initial.id}` : "/deals",
    invalidate: ["deals", "dashboard", "timeline", "finance", "leads"],
    success: initial ? "Deal updated" : "Deal opened",
  })

  const listed = property ? (property.transaction === "sale" ? property.asking_price : property.rent ?? 0) : 0
  const price = Number(f.final) || Number(f.asking) || listed
  const expected = f.mode === "percent" ? (price * Number(f.value || 0)) / 100 : Number(f.value || 0)
  const early = !initial || EARLY.includes(initial.stage)

  const submit = () => {
    if (!buyer || !property) return
    const body: Record<string, unknown> = {
      buyer_id: buyer, property_id: property.id, seller_id: num(f.seller), partner_id: num(f.partner), expected_close: f.expected_close || null,
      brokerage_mode: f.mode, brokerage_value: Number(f.value), partner_share_pct: Number(f.partner_share), incentive_pct: Number(f.incentive), notes: f.notes,
    }
    if (f.asking !== "") body.asking_price = Number(f.asking)
    if (canAssign && f.owner) body.user_id = Number(f.owner)
    if (initial) Object.assign(body, { final_amount: num(f.final), token_amount: num(f.token), booking_amount: num(f.booking) })
    else body.stage = f.stage
    save.mutate(body, { onSuccess: (result) => { onClose(); if (!initial && result.data) router.push(`/deals/${result.data.id}`) } })
  }

  return (
    <div className="space-y-5">
      {picking.buyer ? <Field label="Buyer"><ContactPicker value={buyer} onChange={(c) => setBuyer(c.id)} /></Field> : initial && <Chosen label="Buyer" value={initial.buyer.name} onChange={early ? () => setPicking((p) => ({ ...p, buyer: true })) : undefined} />}
      {picking.property ? (
        <Field label="Property"><PropertyPicker value={property?.id ?? null} onChange={(p) => { setProperty(p); put({ asking: text(p.transaction === "sale" ? p.asking_price : p.rent), seller: text(p.owner_id) }) }} /></Field>
      ) : (
        initial && <Chosen label="Property" value={initial.property.title} onChange={early ? () => setPicking((p) => ({ ...p, property: true })) : undefined} />
      )}
      {!early && <p className="text-xs text-muted">The buyer and property are fixed once negotiation starts.</p>}

      <Grid cols={2}>
        {!initial && <Field label="Stage"><Select value={f.stage} onChange={set("stage")}>{[...EARLY, "negotiation"].map((s) => <option key={s} value={s}>{DEAL_STAGES[s].label}</option>)}</Select></Field>}
        <Field label="Expected closing"><Input type="date" min={new Date().toISOString().slice(0, 10)} value={f.expected_close} onChange={set("expected_close")} /></Field>
        <Field label="Asking price (₹)" hint={f.asking ? inr(Number(f.asking)) : undefined}><Input type="number" min={0} value={f.asking} onChange={set("asking")} /></Field>
        {initial && (
          <>
            <Field label="Agreed amount (₹)" hint={f.final ? inr(Number(f.final)) : undefined}><Input type="number" min={0} value={f.final} onChange={set("final")} /></Field>
            <Field label="Token received (₹)"><Input type="number" min={0} value={f.token} onChange={set("token")} /></Field>
            <Field label="Booking amount (₹)"><Input type="number" min={0} value={f.booking} onChange={set("booking")} /></Field>
          </>
        )}
        <Field label="Seller"><PersonSelect role="seller" value={f.seller} saved={initial?.seller} empty="Not linked" onChange={(seller) => put({ seller })} /></Field>
        <Field label="Partner"><PersonSelect role="partner" value={f.partner} saved={initial?.partner} empty="No partner" onChange={(partner) => put({ partner })} /></Field>
        {canAssign && <Field label="Handled by"><Select value={f.owner} onChange={set("owner")}>{!initial && <option value="">The buyer&apos;s owner</option>}{active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>}
      </Grid>

      <Grid cols={2}>
        <Field label="Brokerage as"><Select value={f.mode} onChange={set("mode")}><option value="percent">Percent</option><option value="fixed">Fixed amount</option></Select></Field>
        <Field label={f.mode === "percent" ? "Rate (%)" : "Amount (₹)"}><Input type="number" min={0} step="0.1" value={f.value} onChange={set("value")} /></Field>
        <Field label="Partner share (%)"><Input type="number" min={0} max={100} value={f.partner_share} onChange={set("partner_share")} /></Field>
        <Field label="Employee incentive (%)"><Input type="number" min={0} max={100} value={f.incentive} onChange={set("incentive")} /></Field>
      </Grid>
      <Field label="Notes"><Textarea value={f.notes} onChange={set("notes")} /></Field>

      {property && (
        <div className="rounded-2xl bg-gradient-to-br from-mint-50 to-white p-4 ring-1 ring-mint-100">
          <p className="text-xs text-muted">Expected brokerage</p>
          <p className="text-2xl font-semibold tracking-tight text-mint-600">{inr(expected, { compact: false })}</p>
          <p className="mt-1 text-xs text-muted">{f.mode === "percent" ? `${f.value || 0}% of ${inr(price, { compact: false })}` : "Fixed fee"}</p>
        </div>
      )}
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button icon={<Handshake className="h-4 w-4" />} loading={save.isPending} disabled={!buyer || !property || f.value === ""} onClick={submit}>{initial ? "Save changes" : "Open deal"}</Button>
      </SheetActions>
    </div>
  )
}
