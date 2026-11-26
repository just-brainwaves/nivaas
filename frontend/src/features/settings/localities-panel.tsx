"use client"

import { motion } from "motion/react"
import { GitMerge, MapPin, Plus } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Field, Select } from "@/components/ui/field"
import { Sheet } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useLocalities } from "@/features/masters/hooks"
import { useWrite } from "@/lib/api/hooks"
import { ZONES } from "@/lib/labels"
import type { Locality } from "@/types/api"
import { LocalitySheet } from "./locality-sheet"

export function LocalitiesPanel() {
  const { localities } = useLocalities()
  const canEdit = useCan("settings.manage")
  const [editing, setEditing] = useState<Locality | undefined>()
  const [open, setOpen] = useState(false)
  const [merging, setMerging] = useState(false)
  const [merge, setMerge] = useState({ source_id: "", target_id: "" })
  const doMerge = useWrite({ path: "/localities/merge", invalidate: ["localities", "properties"], success: "Localities merged", queueable: false })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted">{localities.length} localities across Vadodara. Nothing about places is hardcoded, everything here drives forms, matching and reports.</p>
        {canEdit && (
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" icon={<GitMerge className="h-4 w-4" />} onClick={() => setMerging(true)}>Merge</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setEditing(undefined); setOpen(true) }}>Add locality</Button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {ZONES.map((zone, zi) => (
          <motion.div key={zone} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: zi * 0.05 }}>
            <Card className="h-full">
              <CardHeader title={`${zone} Vadodara`} hint={`${localities.filter((l) => l.zone === zone).length} areas`} icon={<MapPin className="h-4 w-4" />} />
              <ul className="space-y-1">
                {localities.filter((l) => l.zone === zone).map((l) => (
                  <li key={l.id}>
                    <button disabled={!canEdit} onClick={() => { setEditing(l); setOpen(true) }} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition hover:bg-white/70 disabled:hover:bg-transparent">
                      <span className="flex-1 font-medium">{l.name}{!l.is_active && <Badge tone="slate" className="ml-2">inactive</Badge>}</span>
                      <span className="text-[11px] text-muted">{l.pincode}</span>
                      <span className="rounded-full bg-iris-50 px-2 py-0.5 text-[10px] font-semibold text-iris-600">{l.neighbor_ids.length} nearby</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </motion.div>
        ))}
      </div>
      <LocalitySheet open={open} onClose={() => setOpen(false)} locality={editing} />
      <Sheet open={merging} onClose={() => setMerging(false)} title="Merge two localities" description="Every property and buyer preference moves to the target. The source is deactivated and kept as an alias."
        footer={<><Button variant="ghost" onClick={() => setMerging(false)}>Cancel</Button><Button disabled={!merge.source_id || !merge.target_id} loading={doMerge.isPending} onClick={async () => { await doMerge.mutateAsync({ source_id: Number(merge.source_id), target_id: Number(merge.target_id) }); setMerging(false) }}>Merge</Button></>}>
        <div className="space-y-4">
          <Field label="Merge this"><Select value={merge.source_id} onChange={(e) => setMerge({ ...merge, source_id: e.target.value })}><option value="">Choose</option>{localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          <Field label="Into this"><Select value={merge.target_id} onChange={(e) => setMerge({ ...merge, target_id: e.target.value })}><option value="">Choose</option>{localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
        </div>
      </Sheet>
    </div>
  )
}
