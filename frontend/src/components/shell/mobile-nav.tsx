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
import { useVisibleNav } from "./sidebar"
import { Avatar } from "@/components/ui/avatar"

const tabs = NAV.flatMap((g) => g.items).filter((i) => MOBILE_TABS.includes(i.href))

export function MobileNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const signOut = useAuth((s) => s.signOut)

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="flex items-stretch justify-around rounded-[24px] border border-line/80 bg-white/[0.97] px-1.5 py-1.5 shadow-[0_18px_40px_-16px_rgb(22_21_29/0.35),0_2px_6px_rgb(22_21_29/0.06)] backdrop-blur-xl">
          {tabs.map((tab) => {
            const active = isActive(pathname, tab.href)
            const Icon = tab.icon
            return (
              <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className="relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl active:scale-95 transition-transform">
                {active && <motion.span layoutId="tab-active" transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-x-1 inset-y-0 rounded-2xl bg-iris-50 ring-1 ring-iris-100" />}
                <Icon className={cn("relative h-[22px] w-[22px]", active ? "text-iris-600" : "text-ink-soft/70")} strokeWidth={active ? 2.3 : 1.9} />
                <span className={cn("relative max-w-full truncate px-1 text-[11px] leading-none", active ? "font-bold text-iris-700" : "font-medium text-ink-soft/80")}>{tab.short ?? tab.label}</span>
              </Link>
            )
          })}
          <button onClick={() => setOpen(true)} className="relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl active:scale-95 transition-transform">
            <LayoutGrid className="h-[22px] w-[22px] text-ink-soft/70" strokeWidth={1.9} />
            <span className="text-[11px] leading-none font-medium text-ink-soft/80">More</span>
          </button>
        </div>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="Everything in Nivaas">
        <MoreGrid onNavigate={() => setOpen(false)} />
        <button onClick={signOut} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-50 py-3 text-sm font-semibold text-rose-600">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </Sheet>
    </>
  )
}

/** Big, thumb friendly tiles for every section, grouped the same way as the desktop sidebar. */
function MoreGrid({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname()
  const groups = useVisibleNav()
  const user = useAuth((s) => s.user)
  return (
    <div className="space-y-5">
      {user && (
        <div className="flex items-center gap-3 rounded-2xl bg-iris-50/70 p-3 ring-1 ring-iris-100">
          <Avatar name={user.name} color={user.accent} size={42} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.role.name} · {user.email}</p>
          </div>
        </div>
      )}
      {groups.map((group) => (
        <section key={group.title}>
          <p className="mb-2 px-1 text-[10px] font-bold tracking-[0.16em] text-muted uppercase">{group.title}</p>
          <div className="grid grid-cols-3 gap-2">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3 text-center ring-1 transition active:scale-95",
                    active ? "bg-iris-500 text-white ring-iris-500" : "bg-white text-ink-soft ring-line/80",
                  )}
                >
                  <Icon className={cn("h-[22px] w-[22px]", active ? "text-white" : "text-iris-500")} />
                  <span className="text-[12px] leading-tight font-semibold">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
