"use client"

import { AlertTriangle, UserPlus } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/field"
import { Grid, PickChips } from "@/components/ui/form-section"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { get } from "@/lib/api/client"
import { send } from "@/lib/offline/outbox"
import { SOURCES } from "@/lib/labels"
import type { Contact } from "@/types/api"

type Role = "buyer" | "seller" | "partner"
type Existing = { id: number; name: string; code: string } | null
type Props = { open: boolean; onClose: () => void; role: Role; initial?: Contact; onSaved?: (c: Contact | null) => void }

const ROLES = [{ key: "is_buyer", label: "Buyer" }, { key: "is_seller", label: "Seller" }, { key: "is_partner", label: "Partner" }] as const

const digitsOf = (phone: string) => phone.replace(/\D/g, "").slice(-10)

export function ContactSheet(props: Props) {
  const description = props.role === "buyer" ? "A lead is opened automatically and assigned for follow up." : "One person can be a buyer, seller and partner without duplicate records."
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.initial ? `Edit ${props.initial.name}` : `Add a ${props.role}`} description={props.initial ? "Changes show up everywhere this person appears." : description}>
      <ContactForm {...props} />
    </Sheet>
  )
}

function ContactForm({ onClose, role, initial, onSaved }: Props) {
  const client = useQueryClient()
  const [form, setForm] = useState({
    name: initial?.name ?? "", phone: initial?.phone ?? "", alt_phone: initial?.alt_phone ?? "", email: initial?.email ?? "", whatsapp: initial?.whatsapp ?? "",
    company: initial?.company ?? "", address: initial?.address ?? "", source: initial?.source ?? (role === "partner" ? "channel_partner" : "walk_in"),
    priority: initial?.priority ?? "warm", notes: initial?.notes ?? "", partner_share_pct: String(initial?.partner_share_pct ?? ""), assigned_to_id: "",
    whatsapp_opt_in: initial?.whatsapp_opt_in ?? true,
    is_buyer: initial?.is_buyer ?? role === "buyer", is_seller: initial?.is_seller ?? role === "seller", is_partner: initial?.is_partner ?? role === "partner",
  })
  const [check, setCheck] = useState<{ digits: string; contact: Existing }>({ digits: "", contact: null })
  const [saving, setSaving] = useState(false)
  const { active } = useTeam()
  const canAssign = useCan("leads.assign")

  const digits = digitsOf(form.phone)
  const existing = check.digits === digits && check.contact?.id !== initial?.id ? check.contact : null

  useEffect(() => {
    if (digits.length < 10) return
    const timer = setTimeout(async () => {
      try {
        const result = await get<{ exists: boolean; contact: Existing }>("/contacts/check", { phone: digits })
        setCheck({ digits, contact: result.contact })
      } catch {
        /* offline: the server checks again when the change syncs */
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [digits])

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function save(attach: boolean) {
    setSaving(true)
    try {
      const body = {
        ...form,
        whatsapp: form.whatsapp || form.phone,
        partner_share_pct: form.partner_share_pct ? Number(form.partner_share_pct) : null,
        assigned_to_id: form.assigned_to_id ? Number(form.assigned_to_id) : null,
      }
      const invalidate = ["contacts", "leads", "dashboard", "timeline", "deals", "followups", "visits", "properties"]
      const result = initial
        ? await send<Contact>("PATCH", `/contacts/${initial.id}`, body, { label: `Edit ${form.name}`, invalidate })
        : await send<Contact>("POST", `/contacts${attach ? "?attach=true" : ""}`, body, { label: `New ${role} ${form.name}`, invalidate })
      invalidate.forEach((key) => client.invalidateQueries({ queryKey: [key] }))
      toast.success(result.queued ? "Saved offline, will sync soon" : initial ? "Changes saved" : attach ? `${existing?.name} is now also a ${role}` : `${form.name} added`)
      onSaved?.(result.data)
      onClose()
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <Grid cols={2}>
        <Field label="Full name"><Input value={form.name} onChange={set("name")} autoFocus /></Field>
        <Field label="Mobile number"><Input value={form.phone} onChange={set("phone")} inputMode="tel" placeholder="98250 12345" /></Field>
      </Grid>
      {existing && (
        <div className="flex gap-3 rounded-2xl border border-sun-100 bg-sun-50 p-3.5 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-sun-600" />
          <p className="text-ink-soft"><span className="font-semibold text-ink">{existing.name}</span> ({existing.code}) already uses this number. {initial ? "Enter a different number to save." : `Use that record and add the ${role} role instead of creating a duplicate.`}</p>
        </div>
      )}
      <Grid cols={2}>
        <Field label="WhatsApp number" hint="Leave blank to use the mobile number"><Input value={form.whatsapp} onChange={set("whatsapp")} inputMode="tel" /></Field>
        <Field label="Alternate number"><Input value={form.alt_phone} onChange={set("alt_phone")} inputMode="tel" /></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={set("email")} /></Field>
        <Field label="Source">
          <Select value={form.source} onChange={set("source")}>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Priority">
          <Select value={form.priority} onChange={set("priority")}><option value="hot">Hot</option><option value="warm">Warm</option><option value="cold">Cold</option></Select>
        </Field>
        <Field label="Company"><Input value={form.company} onChange={set("company")} /></Field>
        {form.is_partner && <Field label="Commission share (%)"><Input type="number" min={0} max={100} value={form.partner_share_pct} onChange={set("partner_share_pct")} /></Field>}
        {canAssign && !initial && (
          <Field label="Assign to">
            <Select value={form.assigned_to_id} onChange={set("assigned_to_id")}>
              <option value="">Me</option>
              {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          </Field>
        )}
      </Grid>
      {initial && (
        <Field label="This person is a" error={form.is_buyer || form.is_seller || form.is_partner ? undefined : "Pick at least one role"}>
          <PickChips
            options={ROLES.map((r) => r.label)}
            value={ROLES.filter((r) => form[r.key]).map((r) => r.label)}
            onChange={(labels) => setForm((f) => ({ ...f, is_buyer: labels.includes("Buyer"), is_seller: labels.includes("Seller"), is_partner: labels.includes("Partner") }))}
          />
        </Field>
      )}
      <Field label="Address"><Input value={form.address} onChange={set("address")} /></Field>
      <Field label="Notes"><Textarea value={form.notes} onChange={set("notes")} placeholder="What matters most to them" /></Field>
      <Toggle checked={form.whatsapp_opt_in} onChange={(v) => setForm((f) => ({ ...f, whatsapp_opt_in: v }))} label="Customer agreed to receive WhatsApp updates" />
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        {initial ? (
          <Button loading={saving} disabled={form.name.trim().length < 2 || digits.length < 8 || !!existing || !(form.is_buyer || form.is_seller || form.is_partner)} onClick={() => save(false)}>Save changes</Button>
        ) : existing ? (
          <Button loading={saving} onClick={() => save(true)}>Use existing record</Button>
        ) : (
          <Button icon={<UserPlus className="h-4 w-4" />} loading={saving} disabled={!form.name || digits.length < 10} onClick={() => save(false)}>Save {role}</Button>
        )}
      </SheetActions>
    </div>
  )
}
