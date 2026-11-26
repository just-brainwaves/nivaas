"use client"

import { useRouter } from "next/navigation"
import { Handshake } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select } from "@/components/ui/field"
import { Grid } from "@/components/ui/form-section"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { ContactPicker, PropertyPicker } from "@/features/pickers/pickers"
import { useWrite } from "@/lib/api/hooks"
import { inr } from "@/lib/format"
import type { Deal, Property } from "@/types/api"

type Props = { open: boolean; onClose: () => void; buyerId?: number }

export function DealSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Open a deal" description="Links buyer, seller, property and owner in one place, with brokerage worked out for you.">
      <DealForm {...props} />
    </Sheet>
  )
}

function DealForm({ onClose, buyerId }: Props) {
  const router = useRouter()
  const [buyer, setBuyer] = useState<number | null>(buyerId ?? null)
  const [property, setProperty] = useState<Property | null>(null)
  const [mode, setMode] = useState("percent")
  const [value, setValue] = useState("1")
  const [stage, setStage] = useState("interested")
  const save = useWrite<Record<string, unknown>, Deal>({ path: "/deals", invalidate: ["deals", "dashboard", "timeline"], success: "Deal opened" })

  const price = property ? (property.transaction === "sale" ? property.asking_price : property.rent ?? 0) : 0
  const expected = mode === "percent" ? (price * Number(value || 0)) / 100 : Number(value || 0)

  const submit = async () => {
    if (!buyer || !property) return
    const result = await save.mutateAsync({ buyer_id: buyer, property_id: property.id, stage, brokerage_mode: mode, brokerage_value: Number(value) })
    onClose()
    if (result.data) router.push(`/deals/${result.data.id}`)
  }

  return (
    <div className="space-y-5">
      {!buyerId && <Field label="Buyer"><ContactPicker value={buyer} onChange={(c) => setBuyer(c.id)} /></Field>}
      <Field label="Property"><PropertyPicker value={property?.id ?? null} onChange={setProperty} /></Field>
      <Grid cols={3}>
        <Field label="Stage">
          <Select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="interested">Interested</option><option value="shared">Property shared</option><option value="visited">Visit completed</option><option value="negotiation">Negotiation</option>
          </Select>
        </Field>
        <Field label="Brokerage as">
          <Select value={mode} onChange={(e) => setMode(e.target.value)}><option value="percent">Percent</option><option value="fixed">Fixed amount</option></Select>
        </Field>
        <Field label={mode === "percent" ? "Rate (%)" : "Amount (₹)"}><Input type="number" step="0.1" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
      </Grid>
      {property && (
        <div className="rounded-2xl bg-gradient-to-br from-mint-50 to-white p-4 ring-1 ring-mint-100">
          <p className="text-xs text-muted">Expected brokerage at asking price</p>
          <p className="text-2xl font-semibold tracking-tight text-mint-600">{inr(expected, { compact: false })}</p>
          <p className="mt-1 text-xs text-muted">{mode === "percent" ? `${value}% of ${inr(price, { compact: false })}` : "Fixed fee"}</p>
        </div>
      )}
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button icon={<Handshake className="h-4 w-4" />} loading={save.isPending} disabled={!buyer || !property} onClick={submit}>Open deal</Button>
      </SheetActions>
    </div>
  )
}
