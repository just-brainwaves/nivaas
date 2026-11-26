"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { Building2, CalendarPlus, IndianRupee, Sparkles, UserPlus } from "lucide-react"
import { format } from "date-fns"
import { useAuth, useCan } from "@/features/auth/store"
import type { Kpis } from "@/features/analytics/types"

function salutation() {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

const ACTIONS = [
  { href: "/buyers?new=1", label: "New buyer", icon: UserPlus, permission: "contacts.edit" },
  { href: "/properties/new", label: "Add property", icon: Building2, permission: "properties.edit" },
  { href: "/visits?new=1", label: "Plan a visit", icon: CalendarPlus, permission: "contacts.edit" },
  { href: "/finance", label: "Record a payment", icon: IndianRupee, permission: "finance.edit" },
]

export function Greeting({ kpis }: { kpis?: Kpis }) {
  const user = useAuth((s) => s.user)
  const canAsk = useCan("assistant.use")
  const actions = ACTIONS.filter((a) => user?.role.permissions.includes(a.permission)).slice(0, 3)
  const first = user?.name.split(" ")[0] ?? ""

  return (
    <section className="relative mb-6 overflow-hidden rounded-[30px] bg-ink p-6 text-white md:p-8">
      <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-iris-500/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-coral-500/40 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_left,black,transparent_70%)]" />

      <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-semibold tracking-[0.16em] text-white/60 uppercase">
            {format(new Date(), "EEEE, d MMMM")}
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="mt-2 text-3xl font-semibold tracking-[-0.03em] md:text-[42px] md:leading-tight">
            {salutation()}, <span className="font-display font-normal italic text-iris-200">{first}</span>
          </motion.h1>
          {kpis && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mt-2 max-w-xl text-sm text-white/70 md:text-[15px]">
              {kpis.upcoming_visits} visits lined up this week, {kpis.hot_leads} hot leads waiting and {kpis.overdue_followups} follow ups that need a nudge.
            </motion.p>
          )}
        </div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex flex-wrap gap-2">
          {actions.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs font-semibold backdrop-blur transition hover:bg-white/20">
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
          {canAsk && (
            <Link href="/assistant" className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:bg-iris-50">
              <Sparkles className="h-4 w-4 text-iris-500" /> Ask in Gujarati
            </Link>
          )}
        </motion.div>
      </div>
    </section>
  )
}
