"use client"

import { Car, Plus, Target } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Empty } from "@/components/ui/feedback"
import { EditButton } from "@/components/ui/edit-button"
import { useCan } from "@/features/auth/store"
import { useLocalities } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { inr } from "@/lib/format"
import type { Requirement } from "@/types/api"
import { RequirementSheet } from "./requirement-sheet"

export function Requirements({ contactId }: { contactId: number }) {
  const { data = [] } = useApi<Requirement[]>(["requirements", contactId], `/contacts/${contactId}/requirements`)
  const canEdit = useCan("contacts.edit")
  const { byId } = useLocalities()
  const [editing, setEditing] = useState<Requirement | undefined>()
  const [open, setOpen] = useState(false)

  const openSheet = (r?: Requirement) => { setEditing(r); setOpen(true) }

  return (
    <Card>
      <CardHeader title="Requirements" hint="A buyer can look for more than one thing at once" icon={<Target className="h-4 w-4" />} action={canEdit && <Button size="sm" variant="soft" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openSheet()}>Add</Button>} />
      {data.length === 0 ? (
        <Empty icon={<Target className="h-7 w-7" />} title="No requirement yet" body="Capture what they want and the matching engine starts working instantly." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.map((r) => (
            <div key={r.id} className="rounded-2xl bg-gradient-to-br from-iris-50 to-white p-4 ring-1 ring-iris-100">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{r.label || `${r.transaction === "sale" ? "Buy" : "Rent"} requirement`}</p>
                {canEdit && <EditButton label="Edit requirement" onClick={() => openSheet(r)} className="-mt-1 -mr-1" />}
              </div>
              <p className="mt-1 text-lg font-semibold tracking-tight text-iris-600">
                {budgetText(r.budget_min, r.budget_max)}
                {r.transaction !== "sale" && (r.budget_min || r.budget_max) ? <span className="text-sm font-medium">/mo</span> : null}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {!r.is_active && <Badge tone="slate">Paused</Badge>}
                {r.bhk_min && <Badge tone="iris">{r.bhk_min === r.bhk_max || !r.bhk_max ? r.bhk_min : `${r.bhk_min} to ${r.bhk_max}`} BHK</Badge>}
                {r.locality_ids.slice(0, 4).map((id) => <Badge key={id} tone="slate">{byId.get(id)?.name}</Badge>)}
                {r.parking_required && <Badge tone="sky"><Car className="h-3 w-3" /> Parking</Badge>}
                {r.must_have.map((m) => <Badge key={m} tone="coral">Must: {MUST_LABEL[m] ?? m.replaceAll("_", " ")}</Badge>)}
              </div>
            </div>
          ))}
        </div>
      )}
      <RequirementSheet open={open} onClose={() => setOpen(false)} contactId={contactId} initial={editing} />
    </Card>
  )
}

const MUST_LABEL: Record<string, string> = { transaction: "sale or rent", budget: "budget", locality: "location", bhk: "BHK", area: "area", parking: "parking", category: "property type" }

function budgetText(min: number | null, max: number | null) {
  if (min && max) return `${inr(min)} to ${inr(max)}`
  if (max) return `Up to ${inr(max)}`
  if (min) return `From ${inr(min)}`
  return "Budget not set"
}
