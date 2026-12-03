"use client"

import { usePathname, useRouter } from "next/navigation"
import { motion } from "motion/react"
import { Suspense, use, useEffect, type ReactNode } from "react"
import { browser } from "react-dom"
import { LogoMark } from "@/components/brand/logo"
import { useAuth } from "@/features/auth/store"
import { get } from "@/lib/api/client"
import { useOutboxSync } from "@/lib/offline/use-network"
import type { Me } from "@/types/api"
import { Aurora } from "./aurora"
import { MobileNav } from "./mobile-nav"
import { Sidebar } from "./sidebar"
import { Topbar } from "./topbar"

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Aurora />
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4">
        <div className="relative">
          <span className="absolute inset-0 animate-pulse-ring rounded-2xl bg-iris-300" />
          <LogoMark size={56} />
        </div>
        <p className="text-sm font-medium text-muted">Opening your workspace</p>
      </motion.div>
    </div>
  )
}

function Shell({ children }: { children: ReactNode }) {
  use(browser("The workspace reads the signed in session and offline cache from this device."))
  const token = useAuth((s) => s.token)
  const router = useRouter()
  const pathname = usePathname()
  useOutboxSync()

  useEffect(() => {
    if (!token) router.replace("/login")
  }, [token, router])

  // Roles can change after sign in, so refresh what this person may do each time the app opens
  useEffect(() => {
    if (!token) return
    get<Me>("/auth/me").then((user) => { if (useAuth.getState().token === token) useAuth.getState().setUser(user) }).catch(() => {})
  }, [token])

  if (!token) return <Splash />

  return (
    <div className="flex min-h-dvh">
      <Aurora />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-2 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:px-8 lg:pb-12"
        >
          {children}
        </motion.main>
      </div>
      <MobileNav />
    </div>
  )
}

export function AppGate({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Splash />}>
      <Shell>{children}</Shell>
    </Suspense>
  )
}
