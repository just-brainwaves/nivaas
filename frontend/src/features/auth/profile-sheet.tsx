"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Grid } from "@/components/ui/form-section"
import { PhoneInput } from "@/components/ui/phone-input"
import { Sheet, SheetActions } from "@/components/ui/sheet"
import { ACCENTS } from "@/features/team/employee-sheet"
import { request } from "@/lib/api/client"
import { digitsOnly, phoneError } from "@/lib/validate"
import type { Me } from "@/types/api"
import { useAuth } from "./store"

export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useAuth((s) => s.user)
  return (
    <Sheet open={open} onClose={onClose} title="My profile" description="Your role and email are managed by the owner.">
      {user && <ProfileForm user={user} onClose={onClose} />}
    </Sheet>
  )
}

function ProfileForm({ user, onClose }: { user: Me; onClose: () => void }) {
  const client = useQueryClient()
  const setUser = useAuth((s) => s.setUser)
  const [saving, setSaving] = useState(false)
  const [f, setF] = useState({ name: user.name, phone: digitsOnly(user.phone ?? ""), title: user.title, accent: user.accent, current_password: "", new_password: "" })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function save() {
    setSaving(true)
    try {
      const { current_password, new_password, ...basics } = f
      // Sent directly, never through the offline outbox, so a password is not stored on the device
      setUser(await request<Me>("/auth/me", { method: "PATCH", body: new_password ? { ...basics, current_password, new_password } : basics }))
      for (const key of ["users", "team", "dashboard"]) client.invalidateQueries({ queryKey: [key] })
      toast.success("Profile updated")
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
        <Field label="Full name"><Input value={f.name} onChange={set("name")} autoComplete="name" maxLength={120} /></Field>
        <Field label="Mobile number" error={f.phone.length === 10 ? phoneError(f.phone, false) : f.phone ? "Enter all 10 digits" : undefined}><PhoneInput value={f.phone} placeholder="Optional" onChange={(phone) => setF((x) => ({ ...x, phone }))} /></Field>
        <Field label="Job title"><Input value={f.title} onChange={set("title")} maxLength={80} /></Field>
        <Field label="Email"><Input value={user.email} disabled /></Field>
      </Grid>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-ink-soft">Colour</p>
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((c) => <button key={c} type="button" onClick={() => setF((x) => ({ ...x, accent: c }))} className="h-8 w-8 rounded-full" style={{ background: c, boxShadow: f.accent === c ? `0 0 0 2px white, 0 0 0 4px ${c}` : undefined }} aria-label={`Colour ${c}`} aria-pressed={f.accent === c} />)}
        </div>
      </div>
      <div className="border-t border-line/70 pt-4">
        <Grid cols={2}>
          <Field label="New password" hint="Leave blank to keep the current one"><Input type="password" value={f.new_password} onChange={set("new_password")} autoComplete="new-password" /></Field>
          <Field label="Current password" hint="Needed only to change it"><Input type="password" value={f.current_password} onChange={set("current_password")} autoComplete="current-password" /></Field>
        </Grid>
      </div>
      <SheetActions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={saving} disabled={f.name.trim().length < 2 || !!phoneError(f.phone, false) || (!!f.new_password && (f.new_password.length < 6 || !f.current_password))} onClick={save}>Save changes</Button>
      </SheetActions>
    </div>
  )
}
