"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion } from "motion/react"
import { LogOut } from "lucide-react"
import { useState } from "react"
import { Logo } from "@/components/brand/logo"
import { Avatar } from "@/components/ui/avatar"
import { useAuth } from "@/features/auth/store"
import { ProfileSheet } from "@/features/auth/profile-sheet"
import { cn } from "@/lib/cn"
import { NAV, isActive } from "./nav"

const NONE: string[] = []

export function useVisibleNav() {
  const permissions = useAuth((s) => s.user?.role.permissions) ?? NONE
  return NAV.map((group) => ({ ...group, items: group.items.filter((i) => !i.permission || permissions.includes(i.permission)) })).filter(
    (group) => group.items.length,
  )
}

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const groups = useVisibleNav()
  return (
    <nav className="space-y-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.16em] text-muted/80 uppercase">{group.title}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href)
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors",
                      active ? "text-ink" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_2px_rgb(0_0_0/0.05),0_8px_20px_-10px_rgb(91_76_240/0.45)]"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <Icon className={cn("relative h-[18px] w-[18px] transition-colors", active ? "text-iris-500" : "text-muted group-hover:text-ink-soft")} />
                    <span className="relative">{item.label}</span>
                    {item.href === "/assistant" && (
                      <span className="relative ml-auto rounded-full bg-gradient-to-r from-iris-500 to-coral-500 px-1.5 py-px text-[9px] font-bold text-white">Voice</span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function Sidebar() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState(false)
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col px-4 py-5 lg:flex">
      <div className="glass flex h-full flex-col rounded-[26px] px-3 py-5">
        <div className="px-3 pb-6">
          <Logo />
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto px-0.5">
          <NavLinks />
        </div>
        {user && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/70 p-2.5 ring-1 ring-line/70">
            <button type="button" onClick={() => setProfile(true)} title="Edit my profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left">
              <Avatar name={user.name} color={user.accent} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{user.name}</span>
                <span className="block truncate text-[11px] text-muted">{user.role.name} · Edit</span>
              </span>
            </button>
            <button onClick={signOut} className="rounded-lg p-1.5 text-muted transition hover:bg-rose-50 hover:text-rose-600" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      <ProfileSheet open={profile} onClose={() => setProfile(false)} />
    </aside>
  )
}
