"use client"

import { History } from "lucide-react"
import { Card, CardHeader } from "@/components/ui/card"
import { useApi } from "@/lib/api/hooks"
import { PROPERTY_STATUS, label } from "@/lib/labels"
import { day, inr } from "@/lib/format"

type Entry = { id: number; field: string; old_value: string; new_value: string; at: string }

function describe(e: Entry) {
  if (e.field === "listed") return Number(e.new_value) ? `Listed at ${inr(Number(e.new_value))}` : "Listed"
  if (e.field === "reconfirmed") return "Owner reconfirmed availability"
  if (e.field === "status") return `Status changed to ${label(PROPERTY_STATUS, e.new_value)}`
  const before = Number(e.old_value)
  const after = Number(e.new_value)
  const move = after < before ? "reduced" : "raised"
  return `Price ${move} from ${inr(before)} to ${inr(after)}`
}

export function PriceHistory({ id }: { id: number }) {
  const { data = [] } = useApi<Entry[]>(["properties", id, "history"], `/properties/${id}/history`)
  return (
    <Card>
      <CardHeader title="Price and status history" icon={<History className="h-4 w-4" />} />
      {data.length ? (
        <ol className="relative ml-2 space-y-4 border-l border-line pl-5">
          {data.map((e) => (
            <li key={e.id} className="relative">
              <span className="absolute top-1 -left-[25px] h-2.5 w-2.5 rounded-full bg-iris-500 ring-4 ring-iris-50" />
              <p className="text-[13px] font-medium">{describe(e)}</p>
              <p className="text-xs text-muted">{day(e.at)}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">No changes since the listing was created.</p>
      )}
    </Card>
  )
}
