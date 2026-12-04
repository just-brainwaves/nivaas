"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, Input, Select, Toggle } from "@/components/ui/field"
import { Grid } from "@/components/ui/form-section"
import { PhoneInput } from "@/components/ui/phone-input"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { useTeam } from "@/features/masters/hooks"
import { useApi, useWrite } from "@/lib/api/hooks"
import { emailError, phoneError } from "@/lib/validate"
import type { Role, User } from "@/types/api"

export const ACCENTS = ["#5b4cf0", "#f47230", "#00b894", "#e3a008", "#3b82f6", "#d946ef", "#0ea5a4", "#e5486b"]

type Props = { open: boolean; onClose: () => void; user?: User }

export function EmployeeSheet({ open, onClose, user }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={user ? `Edit ${user.name}` : "Add an employee"} description="Deactivated employees keep every historical record intact.">
      <EmployeeForm open={open} onClose={onClose} user={user} />
    </Sheet>
  )
}

function EmployeeForm({ onClose, user }: Props) {
  const roles = useApi<Role[]>(["roles"], "/roles")
  const { active } = useTeam()
  const [f, setF] = useState(() => ({
      name: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "", title: user?.title ?? "", role_key: user?.role.key ?? "sales",
      manager_id: user?.manager ? String(user.manager.id) : "", password: "", accent: user?.accent ?? ACCENTS[0], monthly_target: String(user?.monthly_target ?? 3), is_active: user?.is_active ?? true,
  }))

  const save = useWrite<Record<string, unknown>>({ method: user ? "PATCH" : "POST", path: user ? `/users/${user.id}` : "/users", invalidate: ["users", "team", "dashboard"], success: user ? "Employee updated" : "Employee added", queueable: false })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const target = Number(f.monthly_target)
  const errors = {
    name: f.name.trim().length < 2 ? "Enter the full name" : undefined,
    email: !f.email.trim() ? "Email is needed to sign in" : emailError(f.email),
    phone: phoneError(f.phone, false),
    password: !user && f.password.length < 6 ? "At least 6 characters" : f.password && f.password.length < 6 ? "At least 6 characters" : undefined,
    target: !Number.isInteger(target) || target < 0 || target > 100 ? "Whole number from 0 to 100" : undefined,
  }
  const [tried, setTried] = useState(false)
  const err = (k: keyof typeof errors) => (tried ? errors[k] : undefined)

  const submit = () => {
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    const body: Record<string, unknown> = { ...f, name: f.name.trim(), email: f.email.trim().toLowerCase(), manager_id: f.manager_id ? Number(f.manager_id) : null, monthly_target: Number(f.monthly_target) }
    if (!f.password) delete body.password
    save.mutate(body, { onSuccess: onClose })
  }

  return (
      <div className="space-y-4">
        <Grid cols={2}>
          <Field label="Full name" error={err("name")}><Input value={f.name} onChange={set("name")} maxLength={120} /></Field>
          <Field label="Email" error={err("email")}><Input type="email" value={f.email} onChange={set("email")} maxLength={120} /></Field>
          <Field label="Mobile number" error={f.phone.length === 10 || tried ? errors.phone : undefined}><PhoneInput value={f.phone} placeholder="Optional" onChange={(phone) => setF((x) => ({ ...x, phone }))} /></Field>
          <Field label="Job title"><Input value={f.title} onChange={set("title")} maxLength={80} /></Field>
          <Field label="Role"><Select value={f.role_key} onChange={set("role_key")}>{roles.data?.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</Select></Field>
          <Field label="Reports to"><Select value={f.manager_id} onChange={set("manager_id")}><option value="">Nobody</option>{active.filter((u) => u.id !== user?.id).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          <Field label="Monthly deal target" error={err("target")}><Input type="number" min={0} max={100} step={1} value={f.monthly_target} onChange={set("monthly_target")} /></Field>
          <Field error={err("password")} label={user ? "New password" : "Password"} hint={user ? "Leave blank to keep the current one" : "At least 6 characters"}><Input type="password" value={f.password} onChange={set("password")} /></Field>
        </Grid>
        <Field label="Colour">
          <div className="flex gap-2">
            {ACCENTS.map((c) => <button key={c} type="button" onClick={() => setF((x) => ({ ...x, accent: c }))} className="h-8 w-8 rounded-full ring-offset-2 transition" style={{ background: c, boxShadow: f.accent === c ? `0 0 0 2px white, 0 0 0 4px ${c}` : undefined }} aria-label={c} />)}
          </div>
        </Field>
        {user && <Toggle checked={f.is_active} onChange={(v) => setF((x) => ({ ...x, is_active: v }))} label="Account active" />}
        <SheetActions><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={submit}>Save</Button></SheetActions>
      </div>
  )
}
