"use client"

import { IndianRupee, Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Field, Input, Select } from "@/components/ui/field"
import { Grid } from "@/components/ui/form-section"
import { useCan } from "@/features/auth/store"
import { useApi, useWrite } from "@/lib/api/hooks"
import { day, inr, inrFull } from "@/lib/format"
import type { Deal, Money, Payment } from "@/types/api"

function Line({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-muted">{k}</span>
      <span className={`font-semibold tabular ${tone ?? ""}`}>{v}</span>
    </div>
  )
}

export function MoneyPanel({ deal }: { deal: Deal }) {
  const m = deal.money as Money
  const canView = useCan("finance.view")
  const canEdit = useCan("finance.edit")
  const payments = useApi<Payment[]>(["deals", deal.id, "payments"], canView ? `/deals/${deal.id}/payments` : null)
  const [form, setForm] = useState({ kind: "brokerage", amount: "", received_on: new Date().toISOString().slice(0, 10), mode: "bank", reference: "" })
  const add = useWrite({ path: `/deals/${deal.id}/payments`, invalidate: ["deals", "finance", "dashboard"], success: "Payment recorded" })

  if (!m || !("expected" in m)) return null
  const progress = m.expected ? Math.min((m.received / m.expected) * 100, 100) : 0

  return (
    <Card>
      <CardHeader title="Brokerage" hint={deal.brokerage_mode === "percent" ? `${deal.brokerage_value}% of ${inr(m.deal_value)}` : "Fixed fee"} icon={<IndianRupee className="h-4 w-4" />} />
      <div className="rounded-2xl bg-gradient-to-br from-mint-50 to-white p-4 ring-1 ring-mint-100">
        <p className="text-xs text-muted">Expected</p>
        <p className="text-3xl font-semibold tracking-tight">{inrFull(m.expected)}</p>
        <div className="mt-3 h-2 rounded-full bg-white">
          <div className="h-full rounded-full bg-gradient-to-r from-mint-500 to-iris-500 transition-all duration-700" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted">{inr(m.received)} received · {inr(m.pending)} pending</p>
      </div>
      <div className="mt-3 divide-y divide-line/60">
        <Line k="Partner share" v={`${inr(m.partner_due)} (${inr(m.partner_paid)} paid)`} />
        <Line k="Employee incentive" v={inr(m.incentive_due)} />
        <Line k="Net to company" v={inr(m.net)} tone="text-iris-600" />
      </div>

      {canView && payments.data && payments.data.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {payments.data.map((p) => (
            <li key={p.id} className="flex items-center justify-between rounded-xl bg-white/60 px-3 py-2 text-xs ring-1 ring-line/60">
              <span><span className="font-semibold capitalize">{p.kind}</span> · {p.mode} · {day(p.received_on)}</span>
              <span className="font-semibold tabular">{inr(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <div className="mt-4 space-y-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60">
          <Grid cols={2}>
            <Field label="Type"><Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="brokerage">Brokerage received</option><option value="partner">Partner payout</option><option value="incentive">Incentive payout</option></Select></Field>
            <Field label="Amount (₹)"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label="Date"><Input type="date" value={form.received_on} onChange={(e) => setForm({ ...form, received_on: e.target.value })} /></Field>
            <Field label="Reference"><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="UTR or cheque no" /></Field>
          </Grid>
          <Button className="w-full justify-center" variant="soft" icon={<Plus className="h-4 w-4" />} disabled={!form.amount} loading={add.isPending} onClick={async () => { await add.mutateAsync({ ...form, amount: Number(form.amount) }); setForm({ ...form, amount: "", reference: "" }) }}>
            Record payment
          </Button>
        </div>
      )}
    </Card>
  )
}
