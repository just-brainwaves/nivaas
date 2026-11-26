"use client"

import { AnimatePresence, motion } from "motion/react"
import { CloudOff, RefreshCw, Wifi } from "lucide-react"
import { useOnline } from "@/lib/offline/use-network"
import { useOutbox } from "@/lib/offline/outbox"
import { cn } from "@/lib/cn"

/** Tells the user whether they are live, offline, or catching up on queued changes. */
export function NetworkPill() {
  const online = useOnline()
  const { items, syncing } = useOutbox()
  const pending = items.length

  const state = !online ? "offline" : pending || syncing ? "syncing" : "online"
  const look = {
    online: { icon: <Wifi className="h-3.5 w-3.5" />, text: "Live", tone: "bg-mint-50 text-mint-600 ring-mint-100" },
    offline: { icon: <CloudOff className="h-3.5 w-3.5" />, text: pending ? `Offline · ${pending} saved` : "Offline", tone: "bg-sun-50 text-sun-600 ring-sun-100" },
    syncing: { icon: <RefreshCw className="h-3.5 w-3.5 animate-spin" />, text: `Syncing ${pending}`, tone: "bg-iris-50 text-iris-600 ring-iris-100" },
  }[state]

  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={state}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset", look.tone)}
      >
        {state === "online" ? (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-mint-500" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-mint-500" />
          </span>
        ) : (
          look.icon
        )}
        {look.text}
      </motion.span>
    </AnimatePresence>
  )
}
