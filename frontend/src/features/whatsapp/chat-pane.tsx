"use client"

import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeft, Check, CheckCheck, CircleAlert, Send } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { VoiceButton } from "@/components/ui/voice-button"
import { Skeleton } from "@/components/ui/feedback"
import { useApi, useWrite } from "@/lib/api/hooks"
import { cn } from "@/lib/cn"
import { shortDay, time } from "@/lib/format"
import type { ChatMessage, Conversation } from "./types"

function Ticks({ status }: { status: string }) {
  if (status === "failed") return <CircleAlert className="h-3 w-3 text-rose-300" />
  if (status === "read") return <CheckCheck className="h-3.5 w-3.5 text-sky-200" />
  if (status === "delivered") return <CheckCheck className="h-3.5 w-3.5 opacity-70" />
  return <Check className="h-3.5 w-3.5 opacity-70" />
}

export function ChatPane({ id, onBack }: { id: number; onBack: () => void }) {
  const { data } = useApi<{ conversation: Conversation; messages: ChatMessage[] }>(["whatsapp", "chat", id], `/whatsapp/conversations/${id}/messages`, undefined, { refetchInterval: 10_000 })
  const [text, setText] = useState("")
  const reply = useWrite<{ body: string }>({ path: `/whatsapp/conversations/${id}/messages`, invalidate: ["whatsapp"], success: false })
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }) }, [data?.messages.length])

  const submit = async () => {
    if (!text.trim()) return
    const body = text
    setText("")
    await reply.mutateAsync({ body })
  }

  if (!data) return <div className="p-6"><Skeleton className="h-full min-h-96" /></div>
  const c = data.conversation

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-line/70 px-4 py-3">
        <button onClick={onBack} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 md:hidden" aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <Avatar name={c.contact?.name ?? c.phone} size={38} />
        <div className="min-w-0 flex-1">
          {c.contact ? <Link href={`/contacts/${c.contact.id}`} className="block truncate text-sm font-semibold hover:text-iris-600">{c.contact.name}</Link> : <p className="text-sm font-semibold">+91 {c.phone}</p>}
          <p className="text-[11px] text-muted">+91 {c.phone}{c.assigned_to && ` · handled by ${c.assigned_to.name}`}</p>
        </div>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto bg-[radial-gradient(rgba(91,76,240,0.06)_1px,transparent_1px)] [background-size:16px_16px] px-4 py-5">
        <AnimatePresence initial={false}>
          {data.messages.map((m, i) => {
            const dayLabel = shortDay(m.at)
            const previous = data.messages[i - 1]
            const showDay = !previous || shortDay(previous.at) !== dayLabel
            const out = m.direction === "out"
            return (
              <div key={m.id}>
                {showDay && <p className="my-3 text-center"><span className="rounded-full bg-white/80 px-3 py-1 text-[10px] font-semibold text-muted ring-1 ring-line">{dayLabel}</span></p>}
                <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className={cn("flex", out ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap shadow-sm",
                    out ? "rounded-br-md bg-gradient-to-br from-iris-500 to-[#7c5cf5] text-white" : "rounded-bl-md bg-white text-ink ring-1 ring-line/60")}>
                    {m.body}
                    <span className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10px]", out ? "text-white/75" : "text-muted")}>
                      {time(m.at)} {out && <Ticks status={m.status} />}
                    </span>
                  </div>
                </motion.div>
              </div>
            )
          })}
        </AnimatePresence>
        <div ref={end} />
      </div>
      <div className="border-t border-line/70 p-3">
        <div className="flex items-end gap-2 rounded-2xl bg-white p-1.5 ring-1 ring-line focus-within:ring-iris-300">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit() } }}
            rows={1}
            placeholder="Type a reply"
            className="max-h-32 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm focus:outline-none"
          />
          <VoiceButton className="mb-1.5" onText={(t) => setText((v) => (v && !/\s$/.test(v) ? `${v} ${t}` : v + t))} />
          <Button size="icon" loading={reply.isPending} onClick={submit} aria-label="Send"><Send className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  )
}
