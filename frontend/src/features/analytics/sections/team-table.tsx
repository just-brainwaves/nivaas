"use client"

import { motion } from "motion/react"
import { Avatar } from "@/components/ui/avatar"
import { cn } from "@/lib/cn"
import { inr } from "@/lib/format"
import type { Scorecard } from "../types"

export function TeamTable({ people }: { people: Scorecard[] }) {
  const rows = people.filter((p) => p.role !== "Owner" && p.role !== "Accounts")
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="text-left text-[11px] font-semibold text-muted">
            <th className="py-2 pr-3">Employee</th><th className="px-2 text-right">Buyers</th><th className="px-2 text-right">Listings</th><th className="px-2 text-right">Follow ups</th>
            <th className="px-2 text-right">Overdue</th><th className="px-2 text-right">Visits</th><th className="px-2 text-right">Deals</th><th className="px-2 text-right">Brokerage</th><th className="pl-2 text-right">Month target</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {rows.map((p, i) => (
            <motion.tr key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="hover:bg-white/60">
              <td className="py-2.5 pr-3">
                <div className="flex items-center gap-2.5"><Avatar name={p.name} color={p.accent} size={30} /><div><p className="font-semibold">{p.name}</p><p className="text-[11px] text-muted">{p.title}</p></div></div>
              </td>
              <td className="px-2 text-right tabular">{p.buyers}</td>
              <td className="px-2 text-right tabular">{p.properties}</td>
              <td className="px-2 text-right tabular">{p.followups_done}</td>
              <td className={cn("px-2 text-right tabular", p.followups_overdue > 5 && "font-semibold text-rose-500")}>{p.followups_overdue}</td>
              <td className="px-2 text-right tabular">{p.visits_done}<span className="text-muted">/{p.visits_scheduled}</span></td>
              <td className="px-2 text-right font-semibold tabular">{p.deals_closed}</td>
              <td className="px-2 text-right tabular">{inr(p.brokerage)}</td>
              <td className="pl-2">
                {p.target ? (
                  <div className="ml-auto w-28">
                    <div className="h-1.5 rounded-full bg-ink/5"><div className="h-full rounded-full" style={{ width: `${Math.min(p.achievement, 100)}%`, background: p.accent }} /></div>
                    <p className="mt-0.5 text-right text-[10px] text-muted">{p.deals_this_month} of {p.target} · {p.achievement}%</p>
                  </div>
                ) : <p className="text-right text-xs text-muted">No target</p>}
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
