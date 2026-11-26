"use client"

import { useState } from "react"
import { Reveal } from "@/components/motion/reveal"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { useAuth } from "@/features/auth/store"
import { AuditPanel } from "./audit-panel"
import { LocalitiesPanel } from "./localities-panel"
import { MatchingPanel } from "./matching-panel"
import { PreferencesPanel } from "./preferences-panel"
import { RolesPanel } from "./roles-panel"

type Tab = "localities" | "matching" | "roles" | "preferences" | "audit"

export function SettingsView() {
  const perms = useAuth((s) => s.user?.role.permissions ?? [])
  const tabs: { value: Tab; label: string; show: boolean }[] = [
    { value: "localities", label: "Localities", show: true },
    { value: "matching", label: "Matching rules", show: true },
    { value: "roles", label: "Roles", show: perms.includes("team.manage") },
    { value: "preferences", label: "Preferences", show: true },
    { value: "audit", label: "Audit trail", show: perms.includes("audit.view") },
  ]
  const [tab, setTab] = useState<Tab>("localities")

  return (
    <>
      <PageHeader eyebrow="Business" title="Workspace" accent="settings" description="Shape how Nivaas works for your business. Changes apply to the whole team." />
      <Segmented className="mb-6" value={tab} onChange={setTab} options={tabs.filter((t) => t.show).map(({ value, label }) => ({ value, label }))} />
      <Reveal key={tab}>
        {tab === "localities" && <LocalitiesPanel />}
        {tab === "matching" && <MatchingPanel />}
        {tab === "roles" && <RolesPanel />}
        {tab === "preferences" && <PreferencesPanel />}
        {tab === "audit" && <AuditPanel />}
      </Reveal>
    </>
  )
}
