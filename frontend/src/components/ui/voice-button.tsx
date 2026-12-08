"use client"

import { Loader2, Mic, Square } from "lucide-react"
import { useSyncExternalStore } from "react"
import { toast } from "sonner"
import { cn } from "@/lib/cn"
import { useDictation, VOICE_LANGS } from "@/lib/voice/use-dictation"

const noop = () => () => undefined

/** Mic plus language switch. Each finished phrase is handed to onText. */
export function VoiceButton({ onText, className }: { onText: (text: string) => void; className?: string }) {
  const d = useDictation(onText, (m) => toast(m))
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  if (!mounted || !d.supported) return null
  const current = VOICE_LANGS.find((l) => l.value === d.lang)!
  const next = VOICE_LANGS[(VOICE_LANGS.indexOf(current) + 1) % VOICE_LANGS.length]

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {d.interim && <span className="max-w-[12rem] truncate rounded-lg bg-white/90 px-2 py-1 text-[11px] text-muted italic shadow-sm">{d.interim}</span>}
      <button type="button" disabled={d.listening} onClick={() => d.setLang(next.value)} title={`Speaking ${current.label}. Tap for ${next.label}`}
        className="grid h-7 min-w-7 place-items-center rounded-lg bg-white/90 px-1.5 text-[11px] font-bold text-ink-soft shadow-sm ring-1 ring-line hover:text-iris-600 disabled:opacity-50">
        {current.short}
      </button>
      <button type="button" onClick={d.listening ? d.stop : d.start} disabled={d.busy}
        aria-label={d.listening ? "Stop voice typing" : "Voice typing"} title={d.listening ? "Stop" : "Speak instead of typing"}
        className={cn("relative grid h-7 w-7 place-items-center rounded-lg shadow-sm transition",
          d.listening ? "bg-rose-500 text-white" : "bg-iris-500 text-white hover:bg-iris-600")}>
        {d.listening && <span className="absolute inset-0 animate-ping rounded-lg bg-rose-400/60" />}
        {d.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : d.listening ? <Square className="relative h-3 w-3 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

/** Appends spoken text to a controlled input or textarea so React's onChange fires as if typed. */
export function appendTo(el: HTMLTextAreaElement | HTMLInputElement | null, text: string) {
  if (!el || !text) return
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set
  const before = el.value
  const joined = before && !/\s$/.test(before) ? `${before} ${text}` : before + text
  const capped = el.maxLength > 0 ? joined.slice(0, el.maxLength) : joined
  const value = before ? capped : capped.charAt(0).toUpperCase() + capped.slice(1)
  setter?.call(el, value)
  el.dispatchEvent(new Event("input", { bubbles: true }))
}
