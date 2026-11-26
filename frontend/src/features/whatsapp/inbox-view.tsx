"use client"

import { motion } from "motion/react"
import { CheckCheck, MessageCircle, Send, ShieldCheck, UserPlus, Users } from "lucide-react"
import { useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Empty } from "@/components/ui/feedback"
import { SearchBox } from "@/components/ui/filters"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { useApi } from "@/lib/api/hooks"
import { cn } from "@/lib/cn"
import { ago } from "@/lib/format"
import { ChatPane } from "./chat-pane"
import type { Conversation, WaStats } from "./types"

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint-50 text-mint-600">{icon}</span>
      <div><p className="text-lg font-semibold tabular">{value}</p><p className="text-[11px] text-muted">{label}</p></div>
    </div>
  )
}

export function InboxView() {
  const [q, setQ] = useState("")
  const [mine, setMine] = useState("all")
  const [selected, setSelected] = useState<number | null>(null)
  const status = useApi<{ live: boolean; mode: string }>(["whatsapp", "status"], "/whatsapp/status")
  const stats = useApi<WaStats>(["whatsapp", "stats"], "/whatsapp/stats")
  const { data = [] } = useApi<Conversation[]>(["whatsapp", "conversations"], "/whatsapp/conversations", { q, mine: mine === "mine" || undefined }, { refetchInterval: 15_000 })
  const s = stats.data

  return (
    <>
      <PageHeader eyebrow="Business" title="WhatsApp" accent="inbox"
        description="One company number, shared by the whole team. Every message is linked to the customer's record."
        actions={status.data && <Badge tone={status.data.live ? "mint" : "sun"} dot><ShieldCheck className="h-3 w-3" /> {status.data.live ? "Connected to Meta Cloud API" : "Sandbox mode, add API keys to go live"}</Badge>} />
      {s && (
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi icon={<Send className="h-4 w-4" />} label="Sent, 30 days" value={s.sent} />
          <Kpi icon={<CheckCheck className="h-4 w-4" />} label="Delivered" value={s.delivered} />
          <Kpi icon={<MessageCircle className="h-4 w-4" />} label="Customer replies" value={s.replies} />
          <Kpi icon={<Users className="h-4 w-4" />} label="Awaiting reply" value={s.pending_conversations} />
          <Kpi icon={<UserPlus className="h-4 w-4" />} label="Leads from WhatsApp" value={s.whatsapp_leads} />
        </div>
      )}
      <div className="glass grid grid-cols-1 h-[calc(100dvh-300px)] min-h-[520px] overflow-hidden rounded-[var(--radius-card)] md:grid-cols-[340px_1fr]">
        <aside className={cn("flex min-h-0 flex-col border-r border-line/70", selected !== null && "hidden md:flex")}>
          <div className="space-y-2 border-b border-line/70 p-3">
            <SearchBox value={q} onChange={setQ} placeholder="Search chats" />
            <Segmented size="sm" value={mine} onChange={setMine} options={[{ value: "all", label: "All chats" }, { value: "mine", label: "Assigned to me" }]} />
          </div>
          <ul className="flex-1 overflow-y-auto p-1.5">
            {data.map((c, i) => (
              <motion.li key={c.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                <button onClick={() => setSelected(c.id)} className={cn("flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition", selected === c.id ? "bg-iris-50" : "hover:bg-white/70")}>
                  <Avatar name={c.contact?.name ?? c.phone} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[13px] font-semibold">{c.contact?.name ?? `+91 ${c.phone}`}</p>
                      <span className="shrink-0 text-[10px] text-muted">{ago(c.last_message_at)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn("truncate text-xs", c.unread ? "font-semibold text-ink" : "text-muted")}>{c.last_preview}</p>
                      {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-mint-500 px-1 text-[10px] font-bold text-white">{c.unread}</span>}
                    </div>
                  </div>
                </button>
              </motion.li>
            ))}
          </ul>
        </aside>
        <section className={cn("min-h-0", selected === null && "hidden md:block")}>
          {selected !== null ? (
            <ChatPane key={selected} id={selected} onBack={() => setSelected(null)} />
          ) : (
            <div className="grid h-full place-items-center">
              <Empty icon={<MessageCircle className="h-7 w-7" />} title="Pick a conversation" body="Replies go out from the company number and are logged on the customer timeline." />
            </div>
          )}
        </section>
      </div>
    </>
  )
}
