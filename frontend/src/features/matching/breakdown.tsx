import { Check, Minus, X } from "lucide-react"
import { cn } from "@/lib/cn"
import type { Criterion } from "@/types/api"

const LOOK = {
  match: { icon: Check, cls: "bg-mint-50 text-mint-600" },
  partial: { icon: Minus, cls: "bg-sun-50 text-sun-600" },
  miss: { icon: X, cls: "bg-rose-50 text-rose-500" },
}

/** Explains a score criterion by criterion, so nobody has to trust a black box. */
export function Breakdown({ items }: { items: Criterion[] }) {
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {items.map((c) => {
        const { icon: Icon, cls } = LOOK[c.status]
        return (
          <li key={c.key} className="flex items-start gap-2 rounded-xl bg-white/60 px-2.5 py-2 text-xs ring-1 ring-line/60">
            <span className={cn("mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full", cls)}>
              <Icon className="h-2.5 w-2.5" strokeWidth={3} />
            </span>
            <span className="min-w-0">
              <span className="font-semibold text-ink">{c.label}</span>
              <span className="block text-muted">{c.note}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
