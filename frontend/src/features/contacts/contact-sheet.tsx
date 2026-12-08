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
import { useCategories, useLocalities, useTeam } from "@/features/masters/hooks"
import { has, kindOf } from "@/features/properties/kinds"
import { inr } from "@/lib/format"
import { get } from "@/lib/api/client"
import { send } from "@/lib/offline/outbox"
import { SOURCES } from "@/lib/labels"
import { digitsOnly, emailError, phoneError, rangeError } from "@/lib/validate"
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
  const captureNeed = !initial && role === "buyer"
  const [need, setNeed] = useState({ transaction: "sale", category_id: "", budget_min: "", budget_max: "", bhk_min: "", bhk_max: "", locality_ids: [] as number[] })
  const { categories } = useCategories()
  const { localities } = useLocalities()
  const needKind = kindOf(categories.find((c) => String(c.id) === need.category_id))
  const needBhk = !need.category_id || has(needKind, "bhk")
  const setNeedField = (k: keyof typeof need) => (e: { target: { value: string } }) => setNeed((n) => ({ ...n, [k]: e.target.value }))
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
    budget: captureNeed ? (rangeError(need.budget_min, need.budget_max, "Budget") ?? (!need.budget_max ? "Enter the top budget so matching can start" : undefined)) : undefined,
    bhk: captureNeed && needBhk ? rangeError(need.bhk_min, need.bhk_max, "BHK") : undefined,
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

  function needPayload() {
    const n = (x: string) => (x === "" ? null : Number(x))
    const label = [needBhk && need.bhk_min ? `${need.bhk_min}${need.bhk_max && need.bhk_max !== need.bhk_min ? `-${need.bhk_max}` : ""} BHK` : null,
      categories.find((c) => String(c.id) === need.category_id)?.name, need.transaction === "sale" ? "to buy" : "on rent"].filter(Boolean).join(" ")
    return {
      label, transaction: need.transaction, category_id: n(need.category_id), budget_min: n(need.budget_min), budget_max: n(need.budget_max),
      bhk_min: needBhk ? n(need.bhk_min) : null, bhk_max: needBhk ? n(need.bhk_max || need.bhk_min) : null, locality_ids: need.locality_ids,
      must_have: ["transaction", "budget", ...(need.locality_ids.length ? ["locality"] : [])],
    }
  }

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
        ...(captureNeed ? { requirement: needPayload() } : {}),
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
      {captureNeed && (
        <div className="space-y-3 rounded-2xl border border-iris-100 bg-iris-50/40 p-3.5">
          <div>
            <p className="text-sm font-semibold">What are they looking for?</p>
            <p className="text-xs text-muted">Matching starts the moment you save. Add finer details later from their profile.</p>
          </div>
          <Grid cols={2}>
            <Field label="Looking to">
              <Select value={need.transaction} onChange={setNeedField("transaction")}><option value="sale">Buy</option><option value="rent">Rent</option><option value="lease">Lease</option></Select>
            </Field>
            <Field label="Property type">
              <Select value={need.category_id} onChange={setNeedField("category_id")}><option value="">Any type</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            </Field>
            <Field label={`Budget from (₹${need.transaction === "sale" ? "" : " per month"})`} hint={need.budget_min ? inr(Number(need.budget_min)) : "Optional"}><Input type="number" min={0} inputMode="numeric" value={need.budget_min} onChange={setNeedField("budget_min")} /></Field>
            <Field label={`Budget up to (₹${need.transaction === "sale" ? "" : " per month"})`} error={show("budget", need.budget_max)} hint={need.budget_max ? inr(Number(need.budget_max)) : undefined}><Input type="number" min={0} inputMode="numeric" value={need.budget_max} onChange={setNeedField("budget_max")} /></Field>
            {needBhk && <Field label="BHK from"><Input type="number" min={1} max={10} step={1} value={need.bhk_min} onChange={setNeedField("bhk_min")} /></Field>}
            {needBhk && <Field label="BHK up to" error={errors.bhk}><Input type="number" min={1} max={10} step={1} value={need.bhk_max} onChange={setNeedField("bhk_max")} placeholder={need.bhk_min || undefined} /></Field>}
          </Grid>
          <Field label="Preferred areas" hint="Optional. Nearby areas also score partially">
            <div className="max-h-40 overflow-y-auto rounded-xl border border-line bg-white/70 p-2.5">
              <PickChips options={localities.filter((l) => l.is_active).map((l) => l.name)} value={need.locality_ids.map((id) => localities.find((l) => l.id === id)?.name ?? "")}
                onChange={(names) => setNeed((n) => ({ ...n, locality_ids: localities.filter((l) => names.includes(l.name)).map((l) => l.id) }))} />
            </div>
          </Field>
        </div>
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
