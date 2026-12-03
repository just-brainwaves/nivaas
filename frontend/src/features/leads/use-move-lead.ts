"use client"

import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { LEAD_STAGES } from "@/lib/labels"
import { send } from "@/lib/offline/outbox"
import type { Lead } from "@/types/api"

const REFRESH = ["leads", "dashboard", "timeline", "contacts"]

/** Moves a lead on screen at once, saves it, and offers an undo. */
export function useMoveLead() {
  const client = useQueryClient()

  return async function move(lead: Lead, stage: string, lostReason?: string, undoable = true) {
    const previous = client.getQueriesData<Lead[]>({ queryKey: ["leads"] })
    client.setQueriesData<Lead[]>({ queryKey: ["leads"] }, (leads) => leads?.map((l) => (l.id === lead.id ? { ...l, stage, lost_reason: lostReason ?? l.lost_reason } : l)))
    try {
      const result = await send("PATCH", `/leads/${lead.id}`, { stage, ...(lostReason ? { lost_reason: lostReason } : {}) }, { label: `Lead ${lead.contact.name}`, invalidate: REFRESH })
      toast.success(result.queued ? "Moved offline, will sync" : `${lead.contact.name}: ${LEAD_STAGES[stage].label}`, {
        action: undoable ? { label: "Undo", onClick: () => void move({ ...lead, stage }, lead.stage, lead.stage === "lost" ? lead.lost_reason : undefined, false) } : undefined,
      })
      if (!result.queued) REFRESH.forEach((key) => client.invalidateQueries({ queryKey: [key] }))
    } catch (error) {
      previous.forEach(([key, data]) => client.setQueryData(key, data))
      toast.error((error as Error).message)
    }
  }
}
