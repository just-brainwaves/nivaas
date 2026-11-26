"use client"

import { ScrollText } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader } from "@/components/ui/card"
import { useApi } from "@/lib/api/hooks"
import { when } from "@/lib/format"

type Entry = { id: number; at: string; user: string; action: string; entity: string; entity_id: number | null; via: string; detail: Record<string, string> }

export function AuditPanel() {
  const { data = [] } = useApi<Entry[]>(["audit"], "/audit", { limit: 150 })
  return (
    <Card>
      <CardHeader title="Audit trail" hint="Every change, who made it and whether it came from the app, the assistant or a webhook" icon={<ScrollText className="h-4 w-4" />} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="text-left text-[11px] font-semibold text-muted"><th className="py-2">When</th><th>Who</th><th>Action</th><th>Record</th><th>Via</th><th>Detail</th></tr></thead>
          <tbody className="divide-y divide-line/60">
            {data.map((e) => (
              <tr key={e.id} className="hover:bg-white/50">
                <td className="py-2 text-xs text-muted">{when(e.at)}</td>
                <td className="font-medium">{e.user}</td>
                <td><Badge tone="iris">{e.action}</Badge></td>
                <td className="text-ink-soft">{e.entity}{e.entity_id ? ` #${e.entity_id}` : ""}</td>
                <td><Badge tone={e.via === "assistant" ? "coral" : e.via === "webhook" ? "mint" : "slate"}>{e.via}</Badge></td>
                <td className="max-w-xs truncate text-xs text-muted">{Object.entries(e.detail).map(([k, v]) => `${k}: ${v}`).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
