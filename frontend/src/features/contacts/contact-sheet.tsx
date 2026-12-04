"use client"

import { AlertTriangle, UserPlus } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/field"
import { Grid, PickChips } from "@/components/ui/form-section"
import { PhoneInput } from "@/components/ui/phone-input"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { get } from "@/lib/api/client"
import { send } from "@/lib/offline/outbox"
import { SOURCES } from "@/lib/labels"
import { digitsOnly, emailError, phoneError } from "@/lib/validate"
import type { Contact } from "@/types/api"

type Role = "buyer" | "seller" | "partner"
type Existing = { id: number; name: string; code: string } | null
type Props = { open: boolean; onClose: () => void; role: Role; initial?: Contact; onSaved?: (c: Contact | null) => void }

const ROLES = [{ key: "is_buyer", label: "Buyer" }, { key: "is_seller", label: "Seller" }, { key: "is_partner", label: "Partner" }] as const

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
    name: initial?.name ?? "", phone: digitsOnly(initial?.phone ?? ""), alt_phone: digitsOnly(initial?.alt_phone ?? ""), email: initial?.email ?? "",
    whatsapp: initial?.whatsapp && initial.whatsapp !== initial.phone ? digitsOnly(initial.whatsapp) : "",
    company: initial?.company ?? "", address: initial?.address ?? "", source: initial?.source ?? (role === "partner" ? "channel_partner" : "walk_in"),
    priority: initial?.priority ?? "warm", notes: initial?.notes ?? "", partner_share_pct: String(initial?.partner_share_pct ?? ""), assigned_to_id: "",
    whatsapp_opt_in: initial?.whatsapp_opt_in ?? true,
    is_buyer: initial?.is_buyer ?? role === "buyer", is_seller: initial?.is_seller ?? role === "seller", is_partner: initial?.is_partner ?? role === "partner",
  })
  const [check, setCheck] = useState<{ digits: string; contact: Existing }>({ digits: "", contact: null })
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)
  const { active } = useTeam()
  const canAssign = useCan("leads.assign")

  const digits = form.phone
  const share = form.partner_share_pct === "" ? null : Number(form.partner_share_pct)
  const errors = {
    name: form.name.trim().length < 2 ? "Enter the full name" : undefined,
    phone: phoneError(form.phone),
    whatsapp: phoneError(form.whatsapp, false),
    alt_phone: phoneError(form.alt_phone, false) ?? (form.alt_phone && form.alt_phone === form.phone ? "Same as the mobile number" : undefined),
    email: emailError(form.email),
    share: share !== null && (share < 0 || share > 100) ? "Between 0 and 100" : undefined,
    roles: form.is_buyer || form.is_seller || form.is_partner ? undefined : "Pick at least one role",
  }
  const invalid = Object.values(errors).some(Boolean)
  const show = (key: keyof typeof errors, value: string) => (tried || value ? errors[key] : undefined)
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
    setTried(true)
    if (invalid && !attach) return
    setSaving(true)
    try {
      const body = {
        ...form,
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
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
        <Field label="Full name" error={tried ? errors.name : undefined}><Input value={form.name} onChange={set("name")} maxLength={120} autoFocus /></Field>
        <Field label="Mobile number" error={show("phone", form.phone.length >= 10 ? form.phone : "")} hint="10 digits, without +91"><PhoneInput value={form.phone} onChange={(phone) => setForm((f) => ({ ...f, phone }))} invalid={!!show("phone", form.phone.length >= 10 ? form.phone : "")} /></Field>
      </Grid>
      {existing && (
        <div className="flex gap-3 rounded-2xl border border-sun-100 bg-sun-50 p-3.5 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-sun-600" />
          <p className="text-ink-soft"><span className="font-semibold text-ink">{existing.name}</span> ({existing.code}) already uses this number. {initial ? "Enter a different number to save." : `Use that record and add the ${role} role instead of creating a duplicate.`}</p>
        </div>
      )}
      <Grid cols={2}>
        <Field label="WhatsApp number" hint="Leave blank to use the mobile number" error={show("whatsapp", form.whatsapp)}><PhoneInput value={form.whatsapp} placeholder="Same as mobile" onChange={(whatsapp) => setForm((f) => ({ ...f, whatsapp }))} /></Field>
        <Field label="Alternate number" error={show("alt_phone", form.alt_phone)}><PhoneInput value={form.alt_phone} placeholder="Optional" onChange={(alt_phone) => setForm((f) => ({ ...f, alt_phone }))} /></Field>
        <Field label="Email" error={show("email", form.email)}><Input type="email" value={form.email} onChange={set("email")} maxLength={120} placeholder="Optional" /></Field>
        <Field label="Source">
          <Select value={form.source} onChange={set("source")}>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Priority">
          <Select value={form.priority} onChange={set("priority")}><option value="hot">Hot</option><option value="warm">Warm</option><option value="cold">Cold</option></Select>
        </Field>
        <Field label="Company"><Input value={form.company} onChange={set("company")} /></Field>
        {form.is_partner && <Field label="Commission share (%)" error={errors.share}><Input type="number" min={0} max={100} step="0.5" value={form.partner_share_pct} onChange={set("partner_share_pct")} /></Field>}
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
        <Field label="This person is a" error={errors.roles}>
          <PickChips
            options={ROLES.map((r) => r.label)}
            value={ROLES.filter((r) => form[r.key]).map((r) => r.label)}
            onChange={(labels) => setForm((f) => ({ ...f, is_buyer: labels.includes("Buyer"), is_seller: labels.includes("Seller"), is_partner: labels.includes("Partner") }))}
          />
        </Field>
      )}
      <Field label="Address"><Input value={form.address} onChange={set("address")} maxLength={300} /></Field>
      <Field label="Notes"><Textarea value={form.notes} onChange={set("notes")} placeholder="What matters most to them" /></Field>
      <Toggle checked={form.whatsapp_opt_in} onChange={(v) => setForm((f) => ({ ...f, whatsapp_opt_in: v }))} label="Customer agreed to receive WhatsApp updates" />
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        {initial ? (
          <Button loading={saving} disabled={!!existing} onClick={() => save(false)}>Save changes</Button>
        ) : existing ? (
          <Button loading={saving} onClick={() => save(true)}>Use existing record</Button>
        ) : (
          <Button icon={<UserPlus className="h-4 w-4" />} loading={saving}  onClick={() => save(false)}>Save {role}</Button>
        )}
      </SheetActions>
    </div>
  )
}
