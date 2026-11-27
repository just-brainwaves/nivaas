"use client"

import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { Bell, CheckCheck, Handshake, Sparkles, TriangleAlert, UserPlus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useApi, useWrite } from "@/lib/api/hooks"
import { ago } from "@/lib/format"
import type { Notification } from "@/types/api"

const ICONS: Record<string, React.ReactNode> = {
  match: <Sparkles className="h-4 w-4 text-iris-500" />,
  lead: <UserPlus className="h-4 w-4 text-sky-500" />,
  deal: <Handshake className="h-4 w-4 text-mint-600" />,
  alert: <TriangleAlert className="h-4 w-4 text-coral-500" />,
}

export function Notifications() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { data } = useApi<{ unread: number; items: Notification[] }>(["notifications"], "/notifications", undefined, { refetchInterval: 45_000 })
  const markRead = useWrite({ path: "/notifications/read", invalidate: ["notifications"], success: false, queueable: false, body: () => ({}) })

  useEffect(() => {
    const close = (event: MouseEvent) => box.current && !box.current.contains(event.target as Node) && setOpen(false)
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [])

  return (
    <div className="sm:relative" ref={box}>
      <button onClick={() => setOpen((v) => !v)} className="glass relative grid h-10 w-10 place-items-center rounded-xl" aria-label="Notifications">
        <Bell className="h-[18px] w-[18px] text-ink-soft" />
        {!!data?.unread && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-coral-500 px-1 text-[10px] font-bold text-white ring-2 ring-canvas">
            {data.unread}
          </motion.span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            className="absolute inset-x-3 top-full z-50 origin-top overflow-hidden rounded-2xl border border-line/80 bg-white shadow-2xl sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[360px] sm:origin-top-right"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-semibold">Notifications</p>
              <button onClick={() => markRead.mutate(undefined)} className="flex items-center gap-1 text-xs font-semibold text-iris-600">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            </div>
            <ul className="max-h-[min(60vh,520px)] divide-y divide-line/50 overflow-y-auto overscroll-contain">
              {data?.items.length ? (
                data.items.map((n) => (
                  <li key={n.id}>
                    <Link href={n.link || "/"} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 transition hover:bg-iris-50/50">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white ring-1 ring-line">{ICONS[n.kind] ?? <Bell className="h-4 w-4 text-muted" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-semibold">{n.title}</span>
                          {!n.is_read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-iris-500" />}
                        </span>
                        {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{n.body}</span>}
                        <span className="mt-1 block text-[10px] text-muted/80">{ago(n.at)}</span>
                      </span>
                    </Link>
                  </li>
                ))
              ) : (
                <li className="px-4 py-10 text-center text-sm text-muted">You are all caught up</li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
