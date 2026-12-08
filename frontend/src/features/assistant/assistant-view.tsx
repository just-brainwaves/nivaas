"use client"

import { AnimatePresence, motion } from "motion/react"
import { ShieldCheck, Trash2, Volume2, VolumeX } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { useAuth } from "@/features/auth/store"
import { request } from "@/lib/api/client"
import { useApi } from "@/lib/api/hooks"
import { Composer } from "./composer"
import { Orb } from "./orb"
import { ReplyCard } from "./reply-card"
import { LANGS, type AssistantReply, type ChatEntry, type Lang } from "./types"
import { useRecorder } from "./use-recorder"
import { useSpeech } from "./use-speech"

type Status = { voice: boolean; suggestions: Record<Lang, string[]> }
type HistoryRow = { id: number; role: "user" | "assistant"; text: string; lang: Lang; intent: string } & Partial<AssistantReply>

const GREETING: Record<Lang, string> = { gu: "નમસ્તે, હું વાસ્તુ AI છું", hi: "नमस्ते, मैं वास्तु AI हूँ", en: "Hello, I am Vaastu AI" }
const uid = () => Math.random().toString(36).slice(2)

export function AssistantView() {
  const name = useAuth((s) => s.user?.name.split(" ")[0])
  const status = useApi<Status>(["assistant", "status"], "/assistant/status")
  const history = useApi<HistoryRow[]>(["assistant", "history"], "/assistant/history", undefined, { staleTime: Infinity })
  const [live, setChat] = useState<ChatEntry[] | null>(null)
  const [lang, setLang] = useState<Lang | "auto">("auto")
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const serverVoice = Boolean(status.data?.voice)
  const speech = useSpeech(serverVoice)

  const past: ChatEntry[] = (history.data ?? []).map((h) => h.role === "user"
      ? { id: `h${h.id}`, role: "user", text: h.text, lang: h.lang }
      : { id: `h${h.id}`, role: "assistant", reply: h.text, lang: h.lang, intent: h.intent, records: h.records ?? [], source: h.source ?? "", chart: h.chart ?? null, action: h.action ?? null, draft: h.draft ?? null, suggestions: [], resolved: h.action ? ("earlier" as const) : undefined })
  const chat = live ?? past

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [chat.length, busy])

  const receive = (reply: AssistantReply) => {
    setChat((c) => [...(c ?? past), { id: uid(), role: "assistant", ...reply }])
    speech.speak(reply.reply, reply.lang)
  }

  const ask = async (text: string) => {
    setChat((c) => [...(c ?? past), { id: uid(), role: "user", text }])
    setBusy(true)
    try {
      receive(await request<AssistantReply>("/assistant/ask", { method: "POST", body: { text, lang: lang === "auto" ? null : lang } }))
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const sendAudio = async (blob: Blob) => {
    setBusy(true)
    const form = new FormData()
    form.append("audio", blob, "voice.webm")
    if (lang !== "auto") form.append("lang", lang)
    try {
      const reply = await request<AssistantReply>("/assistant/voice", { method: "POST", form })
      if (reply.error) { toast(reply.error); return }
      if (reply.transcript) setChat((c) => [...(c ?? past), { id: uid(), role: "user", text: reply.transcript as string }])
      receive(reply)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const recorder = useRecorder(serverVoice, lang, { onAudio: sendAudio, onText: ask, onError: (m) => toast(m) })
  const toggleMic = () => (recorder.recording ? recorder.stop() : (speech.stop(), recorder.start()))

  const resolve = async (entry: Extract<ChatEntry, { role: "assistant" }>, confirm: boolean, body?: string) => {
    if (!entry.action) return
    const path = `/assistant/actions/${entry.action.id}/${confirm ? "confirm" : "cancel"}`
    try {
      const result = await request<{ reply: string }>(path, { method: "POST", body: { lang: entry.lang, body } })
      const resolved = confirm ? ("confirmed" as const) : ("cancelled" as const)
      setChat((c) => (c ?? past).map((x) => (x.id === entry.id && x.role === "assistant" ? { ...x, resolved } : x)))
      receive({ reply: result.reply, lang: entry.lang, intent: "action", records: [], source: "", chart: null, action: null, draft: null, suggestions: [] })
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const clear = async () => {
    await request("/assistant/history", { method: "DELETE" })
    setChat([])
    toast.success("Conversation history cleared")
  }

  const shownLang: Lang = lang === "auto" ? "gu" : lang
  const suggestions = status.data?.suggestions?.[shownLang] ?? []
  const orbState = recorder.recording ? "listening" : busy ? "thinking" : speech.speaking ? "speaking" : "idle"

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-140px)] max-w-4xl flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented size="sm" value={lang} onChange={setLang} options={LANGS.map((l) => ({ value: l.value, label: l.label }))} />
        <span className="hidden items-center gap-1 text-[11px] font-semibold text-muted sm:flex"><ShieldCheck className="h-3.5 w-3.5 text-mint-600" /> Reads data through permission checked functions only</span>
        <div className="ml-auto flex gap-1">
          <Button size="icon" variant="ghost" onClick={() => speech.setMuted(!speech.muted)} aria-label={speech.muted ? "Unmute" : "Mute"}>{speech.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</Button>
          {chat.length > 0 && <Button size="icon" variant="ghost" onClick={clear} aria-label="Clear history"><Trash2 className="h-4 w-4" /></Button>}
        </div>
      </div>

      <div className="flex-1 space-y-5 pb-6">
        <AnimatePresence mode="popLayout">
          {chat.length === 0 && (
            <motion.div key="hero" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="flex flex-col items-center pt-4 text-center">
              <Orb state={orbState} level={recorder.level} onPress={toggleMic} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/vaastu-ai.png" alt="Vaastu AI" width={120} height={120} className="mt-2 h-28 w-28 rounded-3xl bg-[#fdf8ef] object-contain shadow-[var(--shadow-lift)] ring-1 ring-sun-100" />
              <p className="mt-3 text-xs font-bold tracking-[0.2em] text-iris-500 uppercase">Vaastu AI</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">
                {name ? `${name}, ` : ""}<span className="font-display font-normal italic text-gradient">ask me anything</span>
              </h1>
              <p className="mt-2 text-sm text-muted">{GREETING.gu} · {GREETING.hi} · {GREETING.en}</p>
              <p className="mt-1 text-xs text-muted">{serverVoice ? "Voice by Sarvam AI" : "Voice uses your browser until Sarvam is configured"}</p>
              <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                {suggestions.concat(status.data?.suggestions?.en.slice(0, 2) ?? []).map((s) => (
                  <motion.button key={s} whileHover={{ y: -2 }} onClick={() => ask(s)} className="glass rounded-full px-4 py-2 text-[13px] font-medium text-ink-soft hover:text-iris-600">{s}</motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {chat.map((entry) =>
          entry.role === "user" ? (
            <motion.div key={entry.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
              <p className="max-w-[80%] rounded-3xl rounded-tr-lg bg-ink px-4 py-2.5 text-[15px] text-white shadow-[0_10px_24px_-14px_rgb(22_21_29/0.8)]">{entry.text}</p>
            </motion.div>
          ) : (
            <ReplyCard key={entry.id} entry={entry} onReplay={() => speech.speak(entry.reply, entry.lang, true)} onConfirm={(body) => resolve(entry, true, body)} onCancel={() => resolve(entry, false)} />
          ),
        )}
        {busy && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3">
            <span className="h-8 w-8 animate-spin rounded-full bg-[conic-gradient(from_0deg,#5b4cf0,#f47230,#00b894,#5b4cf0)] p-[3px]"><span className="block h-full w-full rounded-full bg-canvas" /></span>
            <span className="text-sm text-muted">Looking through your records</span>
          </motion.div>
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 bg-[linear-gradient(to_top,var(--color-canvas)_78%,transparent)] px-4 pt-8 lg:bottom-0 lg:mx-0 lg:px-0 lg:pb-4">
        {chat.length > 0 && suggestions.length > 0 && !busy && (
          <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto">
            {suggestions.map((s) => <button key={s} onClick={() => ask(s)} className="glass shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-ink-soft hover:text-iris-600">{s}</button>)}
          </div>
        )}
        <Composer onSend={ask} onMic={toggleMic} recording={recorder.recording} interim={recorder.interim} busy={busy} level={recorder.level} />
      </div>
    </div>
  )
}
