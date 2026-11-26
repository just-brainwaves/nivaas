"use client"

import Link from "next/link"
import { Sparkles } from "lucide-react"
import { LogoMark } from "@/components/brand/logo"
import { Avatar } from "@/components/ui/avatar"
import { useAuth, useCan } from "@/features/auth/store"
import { NetworkPill } from "./network-pill"
import { Notifications } from "./notifications"

export function Topbar() {
  const user = useAuth((s) => s.user)
  const canAsk = useCan("assistant.use")
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 px-4 pt-4 pb-2 md:px-8 lg:pt-6">
      <Link href="/" className="lg:hidden">
        <LogoMark size={34} />
      </Link>
      <div className="flex-1" />
      <NetworkPill />
      {canAsk && (
        <Link
          href="/assistant"
          className="hidden items-center gap-2 rounded-xl bg-ink px-3.5 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_-12px_rgb(22_21_29/0.8)] transition hover:bg-ink/90 sm:flex"
        >
          <Sparkles className="h-3.5 w-3.5 text-iris-300" /> Ask Nivaas
        </Link>
      )}
      <Notifications />
      {user && (
        <span className="lg:hidden">
          <Avatar name={user.name} color={user.accent} size={38} />
        </span>
      )}
    </header>
  )
}
