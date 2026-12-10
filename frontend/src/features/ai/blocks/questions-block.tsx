"use client"

import { Check, Send, Sparkles } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/cn"
import { useChat } from "../chat-context"
import type { Block } from "../types"

type Q = Extract<Block, { type: "questions" }>["questions"][number]

function Chips({ q, value, onChange }: { q: Q; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {(q.options ?? []).map((opt) => {
        const on = value.includes(opt)
        return (
          <button key={opt} type="button"
            onClick={() => onChange(q.kind === "multi" ? (on ? value.filter((v) => v !== opt) : [...value, opt]) : on ? [] : [opt])}
            className={cn("min-h-9 rounded-full px-3.5 text-[13px] font-medium ring-1 transition active:scale-95",
              on ? "bg-iris-500 text-white ring-iris-500" : "bg-white text-ink-soft ring-line hover:ring-iris-300")}>
            {on && q.kind === "multi" && <Check className="mr-1 inline h-3.5 w-3.5" />}{opt}
          </button>
        )
      })}
    </div>
  )
}

/** Small question sections the AI asks instead of throwing a whole form into the chat. */
export function QuestionsBlock({ block }: { block: Extract<Block, { type: "questions" }> }) {
  const { send, busy, latest } = useChat()
  const [answers, setAnswers] = useState<Record<string, string[]>>({})
  const [done, setDone] = useState<"sent" | "skipped" | null>(null)
  const locked = !!done || !latest
  const set = (id: string, v: string[]) => setAnswers((a) => ({ ...a, [id]: v }))
  const filled = block.questions.filter((q) => (answers[q.id] ?? []).some((v) => v.trim()))

  const submit = () => {
    const lines = filled.map((q) => `${q.label}: ${answers[q.id].filter(Boolean).join(", ")}${q.unit && q.kind === "number" ? ` ${q.unit}` : ""}`)
    setDone("sent")
    send(lines.join("\n"))
  }
  const skip = () => { setDone("skipped"); send(`${block.skip_label}. Use the details you have.`) }

  return (
    <section className="overflow-hidden rounded-[20px] bg-white/85 ring-1 ring-iris-100 shadow-sm">
      {block.intro && <p className="flex items-center gap-2 border-b border-line/60 px-4 py-3 text-sm font-medium text-ink"><Sparkles className="h-4 w-4 shrink-0 text-iris-500" /> {block.intro}</p>}
      <div className={cn("divide-y divide-line/50", locked && "pointer-events-none opacity-60")}>
        {block.questions.map((q) => (
          <div key={q.id} className="space-y-2 px-4 py-3">
            <p className="text-[13px] font-semibold text-ink">{q.label}</p>
            {q.kind === "single" || q.kind === "multi" ? (
              <Chips q={q} value={answers[q.id] ?? []} onChange={(v) => set(q.id, v)} />
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-line focus-within:ring-2 focus-within:ring-iris-300">
                <input inputMode={q.kind === "number" ? "decimal" : "text"} value={answers[q.id]?.[0] ?? ""} onChange={(e) => set(q.id, [e.target.value])}
                  placeholder={q.placeholder ?? (q.kind === "number" ? "Enter a number" : "Type here")} className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none" />
                {q.unit && <span className="shrink-0 text-xs font-medium text-muted">{q.unit}</span>}
              </div>
            )}
          </div>
        ))}
      </div>
      {done ? (
        <p className="flex items-center gap-1.5 border-t border-line/60 px-4 py-2.5 text-xs font-semibold text-mint-600"><Check className="h-3.5 w-3.5" /> {done === "sent" ? "Details sent" : block.skip_label}</p>
      ) : latest ? (
        <div className="space-y-2 border-t border-line/60 bg-iris-50/40 px-4 py-3">
          <p className="text-xs text-ink-soft">Should I create the listing now, or do you want to fill these in first?</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busy || !filled.length} onClick={submit}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,var(--color-iris-500),#9b6cf7)] text-sm font-semibold text-white disabled:opacity-40">
              <Send className="h-4 w-4" /> {block.submit_label}{filled.length ? ` (${filled.length})` : ""}
            </button>
            {block.allow_skip && (
              <button type="button" disabled={busy} onClick={skip} className="h-10 flex-1 rounded-xl bg-white text-sm font-semibold text-ink ring-1 ring-line disabled:opacity-40">{block.skip_label}</button>
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}
