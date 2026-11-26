"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion } from "motion/react"
import { LayoutGrid, LogOut } from "lucide-react"
import { useState } from "react"
import { Sheet } from "@/components/ui/sheet"
import { useAuth } from "@/features/auth/store"
import { cn } from "@/lib/cn"
import { MOBILE_TABS, NAV, isActive } from "./nav"
import { NavLinks } from "./sidebar"

const tabs = NAV.flatMap((g) => g.items).filter((i) => MOBILE_TABS.includes(i.href))

export function MobileNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const signOut = useAuth((s) => s.signOut)

  return (
    <>
      <nav className="fixed inset-x-3 bottom-3 z-40 lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="glass-strong flex items-center justify-around rounded-[22px] px-2 py-1.5 shadow-[var(--shadow-lift)]">
          {tabs.map((tab) => {
            const active = isActive(pathname, tab.href)
            const Icon = tab.icon
            return (
              <Link key={tab.href} href={tab.href} className="relative flex flex-1 flex-col items-center gap-0.5 py-1.5">
                {active && <motion.span layoutId="tab-active" className="absolute inset-x-2 inset-y-0 rounded-2xl bg-iris-50" />}
                <Icon className={cn("relative h-5 w-5", active ? "text-iris-600" : "text-muted")} />
                <span className={cn("relative text-[10px] font-semibold", active ? "text-iris-600" : "text-muted")}>{tab.label.split(" ")[0]}</span>
              </Link>
            )
          })}
          <button onClick={() => setOpen(true)} className="relative flex flex-1 flex-col items-center gap-0.5 py-1.5">
            <LayoutGrid className="h-5 w-5 text-muted" />
            <span className="text-[10px] font-semibold text-muted">More</span>
          </button>
        </div>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="Everything in Nivaas">
        <NavLinks onNavigate={() => setOpen(false)} />
        <button onClick={signOut} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-50 py-3 text-sm font-semibold text-rose-600">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </Sheet>
    </>
  )
}
