"use client"

import Link from "next/link"
import { Sparkles } from "lucide-react"
import { useEffect, useState } from "react"
import { LogoMark } from "@/components/brand/logo"
import { Avatar } from "@/components/ui/avatar"
import { useAuth, useCan } from "@/features/auth/store"
import { ProfileSheet } from "@/features/auth/profile-sheet"
import { cn } from "@/lib/cn"
import { NetworkPill } from "./network-pill"
import { Notifications } from "./notifications"
import { QuickSearch } from "./quick-search"

/** Becomes a frosted bar once the page scrolls, so content never muddles the icons on a phone. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  return scrolled
}

export function Topbar() {
  const user = useAuth((s) => s.user)
  const canAsk = useCan("assistant.use")
  const scrolled = useScrolled()
  const [profile, setProfile] = useState(false)
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex items-center gap-2.5 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 transition-[background,box-shadow,border-color] duration-300 md:px-8 lg:pt-6 lg:pb-2",
        "border-b border-transparent",
        scrolled && "border-line/70 bg-white/85 shadow-[0_8px_24px_-18px_rgb(22_21_29/0.35)] backdrop-blur-xl lg:border-transparent lg:bg-transparent lg:shadow-none lg:backdrop-blur-none",
      )}
    >
      <Link href="/" className="flex items-center gap-2 lg:hidden" aria-label="Nivaas home">
        <LogoMark size={36} />
        <span className="hidden text-[17px] font-bold min-[440px]:inline tracking-tight text-ink">Nivaas</span>
      </Link>
      <div className="flex-1" />
      <QuickSearch />
      <NetworkPill />
      {canAsk && (
        <Link
          href="/assistant"
          aria-label="Ask Nivaas"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-white shadow-[0_10px_24px_-12px_rgb(22_21_29/0.8)] transition hover:bg-ink/90 sm:flex sm:h-auto sm:w-auto sm:items-center sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-xs sm:font-semibold"
        >
          <Sparkles className="h-4 w-4 text-iris-300 sm:h-3.5 sm:w-3.5" /> <span className="hidden sm:inline">Ask Nivaas</span>
        </Link>
      )}
      <Notifications />
      {user && (
        <span className="lg:hidden">
          <button type="button" onClick={() => setProfile(true)} aria-label="Edit my profile" className="block rounded-full"><Avatar name={user.name} color={user.accent} size={38} /></button>
        </span>
      )}
      <ProfileSheet open={profile} onClose={() => setProfile(false)} />
    </header>
  )
}
