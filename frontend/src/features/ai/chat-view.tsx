"use client"

import { useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeft, ArrowUp, Check, History, Loader2, MessageSquarePlus, Mic, Pencil, Pin, PinOff, Search, Square, Trash2, Volume2, X } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { toast } from "sonner"
import { VaastuMark } from "@/components/brand/vaastu-mark"
import { Sheet } from "@/components/ui/sheet"
import { useAuth } from "@/features/auth/store"
import { useSpeech } from "@/features/assistant/use-speech"
import { request } from "@/lib/api/client"
import { useApi } from "@/lib/api/hooks"
import { cn } from "@/lib/cn"
import { shortDay } from "@/lib/format"
import { useDictation, VOICE_LANGS } from "@/lib/voice/use-dictation"
import { BlockView } from "./blocks"
import { ChatContext } from "./chat-context"
import { Markdown } from "./markdown"
import { streamChat } from "./stream"
import type { Conversation, Part, StreamEvent, ToolStep, Turn } from "./types"

type Lang = "auto" | "en" | "hi" | "gu"
const LANGS: { value: Lang; label: string }[] = [{ value: "auto", label: "Auto" }, { value: "en", label: "EN" }, { value: "hi", label: "हिं" }, { value: "gu", label: "ગુ" }]

const IDEAS = [
  { title: "How is business this month?", hint: "KPIs, trends and a chart" },
  { title: "Show 3 BHK flats under 80 lakh", hint: "Property cards" },
  { title: "Which areas do buyers want most?", hint: "Demand chart" },
  { title: "Compare this month with last month", hint: "Side by side" },
  { title: "मेरे overdue follow ups दिखाओ", hint: "Hindi works too" },
  { title: "આ અઠવાડિયાની સાઇટ વિઝિટ બતાવો", hint: "ગુજરાતી પણ" },
  { title: "List a 2 BHK in Gotri for 45 lakh, 1100 sq ft, semi furnished", hint: "Drafts a listing" },
  { title: "Who are my hot buyers and what fits them?", hint: "People and matches" },
]

const uid = () => Math.random().toString(36).slice(2)
const noop = () => () => undefined
const plainText = (parts: Part[]) => parts.filter((p) => p.kind === "text").map((p) => (p as { text: string }).text).join("\n").replace(/[*#`_]/g, "")

function groupLabel(iso: string) {
  const day = shortDay(iso)
  if (day === "Today" || day === "Yesterday") return day
  const age = (Date.now() - new Date(iso).getTime()) / 864e5
  return age < 7 ? "This week" : age < 31 ? "This month" : "Older"
}

export function ChatView() {
  const router = useRouter()
  const params = useSearchParams()
  const qc = useQueryClient()
  const name = useAuth((s) => s.user?.name.split(" ")[0])
  const status = useApi<{ enabled: boolean; model: string }>(["ai", "status"], "/ai/status", undefined, { staleTime: 60_000 })
  const list = useApi<Conversation[]>(["ai", "conversations"], "/ai/conversations")
  const [activeId, setActiveId] = useState<number | null>(() => Number(params.get("c")) || null)
  const [turns, setTurns] = useState<Turn[]>([])
  const [loadingConvo, setLoadingConvo] = useState(false)
  const [input, setInput] = useState("")
  const [lang, setLang] = useState<Lang>("auto")
  const [streaming, setStreaming] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const stick = useRef(true)
  const speech = useSpeech(false)
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  const dictation = useDictation((text) => setInput((v) => (v ? `${v} ${text}` : text)), (m) => toast(m))

  const scrollDown = useCallback((force = false) => {
    const el = scroller.current
    if (el && (force || stick.current)) el.scrollTo({ top: el.scrollHeight, behavior: force ? "auto" : "smooth" })
  }, [])

  useEffect(() => { scrollDown() }, [turns, scrollDown])

  const open = useCallback(async (id: number | null) => {
    abort.current?.abort()
    setActiveId(id)
    setDrawer(false)
    router.replace(id ? `/assistant?c=${id}` : "/assistant", { scroll: false })
    if (!id) { setTurns([]); return }
    setLoadingConvo(true)
    try {
      const data = await request<{ turns: Turn[] }>(`/ai/conversations/${id}`)
      setTurns(data.turns)
      stick.current = true
      requestAnimationFrame(() => scrollDown(true))
    } catch (error) {
      toast.error((error as Error).message)
      setTurns([])
    } finally {
      setLoadingConvo(false)
    }
  }, [router, scrollDown])

  // Open a chat from the URL once, on first load
  const booted = useRef(false)
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    const id = Number(params.get("c")) || null
    const q = params.get("q")
    if (id) void open(id)
    else if (q) void send(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const patchLast = (fn: (turn: Extract<Turn, { role: "assistant" }>) => Extract<Turn, { role: "assistant" }>) =>
    setTurns((all) => {
      const copy = [...all]
      const last = copy[copy.length - 1]
      if (last?.role === "assistant") copy[copy.length - 1] = fn(last)
      return copy
    })

  async function send(raw?: string) {
    const message = (raw ?? input).trim()
    if (!message || streaming) return
    if (dictation.listening) dictation.stop()
    setInput("")
    if (box.current) box.current.style.height = ""
    stick.current = true
    setTurns((t) => [...t, { id: uid(), role: "user", text: message }, { id: uid(), role: "assistant", parts: [], tools: [], streaming: true }])
    setStreaming(true)
    const controller = new AbortController()
    abort.current = controller
    let convoId = activeId
    const onEvent = (e: StreamEvent) => {
      if (e.type === "conversation") {
        if (convoId !== e.id) {
          convoId = e.id
          setActiveId(e.id)
          router.replace(`/assistant?c=${e.id}`, { scroll: false })
        }
        qc.invalidateQueries({ queryKey: ["ai", "conversations"] })
      } else if (e.type === "text") {
        patchLast((t) => {
          const parts = [...t.parts]
          const last = parts[parts.length - 1]
          if (last?.kind === "text") parts[parts.length - 1] = { kind: "text", text: last.text + e.delta }
          else parts.push({ kind: "text", text: e.delta })
          return { ...t, parts }
        })
      } else if (e.type === "break") {
        patchLast((t) => ({ ...t, parts: [...t.parts, { kind: "text", text: "" }] }))
      } else if (e.type === "tool") {
        patchLast((t) => {
          const exists = t.tools.find((s) => s.id === e.id)
          const tools: ToolStep[] = exists ? t.tools.map((s) => (s.id === e.id ? { ...s, status: e.status } : s)) : [...t.tools, { id: e.id, name: e.name, label: e.label ?? e.name, status: e.status }]
          return { ...t, tools }
        })
      } else if (e.type === "block") {
        patchLast((t) => ({ ...t, parts: [...t.parts.filter((p) => p.kind !== "text" || p.text), { kind: "block", block: e.block }] }))
      } else if (e.type === "error") {
        patchLast((t) => ({ ...t, error: e.message }))
      }
    }
    try {
      await streamChat({ message, conversation_id: convoId, lang: lang === "auto" ? null : lang }, onEvent, controller.signal)
    } catch (error) {
      if ((error as Error).name !== "AbortError") patchLast((t) => ({ ...t, error: (error as Error).message }))
    } finally {
      patchLast((t) => ({ ...t, streaming: false, parts: t.parts.filter((p) => p.kind !== "text" || p.text.trim()) }))
      setStreaming(false)
      qc.invalidateQueries({ queryKey: ["ai", "conversations"] })
      box.current?.focus()
    }
  }

  const stop = () => { abort.current?.abort(); setStreaming(false) }

  const rename = async (c: Conversation) => {
    const title = window.prompt("Rename chat", c.title)?.trim()
    if (!title || title === c.title) return
    await request(`/ai/conversations/${c.id}`, { method: "PATCH", body: { title } })
    qc.invalidateQueries({ queryKey: ["ai", "conversations"] })
  }
  const pin = async (c: Conversation) => {
    await request(`/ai/conversations/${c.id}`, { method: "PATCH", body: { pinned: !c.pinned } })
    qc.invalidateQueries({ queryKey: ["ai", "conversations"] })
  }
  const remove = async (c: Conversation) => {
    await request(`/ai/conversations/${c.id}`, { method: "DELETE" })
    qc.invalidateQueries({ queryKey: ["ai", "conversations"] })
    if (c.id === activeId) void open(null)
    toast.success("Chat deleted")
  }

  const history = <HistoryList items={list.data ?? []} loading={list.isLoading} activeId={activeId} onOpen={open} onRename={rename} onPin={pin} onDelete={remove} />
  const disabled = status.data && !status.data.enabled

  const title = (list.data ?? []).find((c) => c.id === activeId)?.title
  const langPicker = (
    <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Reply language"
      className="h-9 rounded-xl bg-white/80 px-2 text-xs font-semibold text-ink-soft ring-1 ring-line outline-none">
      {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
    </select>
  )

  return (
    // Phones get a full screen chat like a native app; desktop keeps the two pane layout inside the shell
    <div className="fixed inset-0 z-50 flex bg-canvas lg:static lg:z-auto lg:h-[calc(100dvh-6.5rem)] lg:gap-4 lg:bg-transparent">
      <aside className="glass hidden w-72 shrink-0 flex-col overflow-hidden rounded-[24px] lg:flex">
        <div className="p-3"><NewChat onClick={() => open(null)} /></div>
        {history}
      </aside>
      <Sheet open={drawer} onClose={() => setDrawer(false)} title="Your chats">
        <div className="-mx-2 space-y-3"><NewChat onClick={() => open(null)} />{history}</div>
      </Sheet>

      <section className="relative flex h-dvh min-w-0 flex-1 flex-col lg:h-auto">
        <header className="flex shrink-0 items-center gap-1.5 border-b border-line/70 bg-white/85 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-xl lg:border-0 lg:bg-transparent lg:px-1 lg:pt-0 lg:backdrop-blur-none">
          <button onClick={() => router.push("/")} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft active:bg-ink/5 lg:hidden" aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
          <VaastuMark className="h-8 w-8 shrink-0" />
          <div className="min-w-0 flex-1 pl-1">
            <p className="truncate text-[15px] leading-tight font-semibold">{title ?? "Vaastu AI"}</p>
            <p className="truncate text-[11px] leading-tight text-muted">{disabled ? "Not set up yet" : streaming ? "Working…" : "Online · English, हिन्दी, ગુજરાતી"}</p>
          </div>
          <div className="hidden lg:block">{langPicker}</div>
          <button onClick={() => setDrawer(true)} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft active:bg-ink/5 lg:hidden" aria-label="Chat history"><History className="h-5 w-5" /></button>
          <button onClick={() => open(null)} className="grid h-10 w-10 place-items-center rounded-full text-ink-soft active:bg-ink/5 lg:hidden" aria-label="New chat"><MessageSquarePlus className="h-5 w-5" /></button>
        </header>

        <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120 }} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 sm:px-4 lg:px-1">
          <div className="mx-auto max-w-3xl space-y-5 pt-4 pb-6">
            {loadingConvo && <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-iris-400" /></div>}
            {!loadingConvo && turns.length === 0 && <Hero name={name} disabled={!!disabled} onPick={(t) => send(t)} />}
            {turns.map((turn) => turn.role === "user" ? (
              <motion.div key={turn.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
                <p className="max-w-[85%] rounded-[20px] rounded-br-md bg-ink px-3.5 py-2 text-[15px] leading-snug whitespace-pre-wrap text-white">{turn.text}</p>
              </motion.div>
            ) : (
              <ChatContext.Provider key={turn.id} value={{ send: (t) => void send(t), busy: streaming, latest: turn.id === turns[turns.length - 1]?.id }}>
                <AssistantTurn turn={turn} onSpeak={(text) => speech.speak(text, lang === "auto" ? "en" : lang, true)} />
              </ChatContext.Provider>
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-line/60 bg-white/90 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:border-0 lg:bg-transparent lg:px-1 lg:pb-1 lg:backdrop-blur-none">
          <div className="mx-auto max-w-3xl">
            {dictation.interim && <p className="mb-1 truncate px-3 text-xs text-muted italic">{dictation.interim}</p>}
            <div className="flex items-end gap-1.5">
              <div className="flex min-w-0 flex-1 items-end rounded-[22px] bg-white px-1.5 ring-1 ring-line shadow-sm focus-within:ring-2 focus-within:ring-iris-300">
                <div className="py-1.5 lg:hidden">
                  <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Reply language" className="h-8 appearance-none rounded-full bg-iris-50 px-2.5 text-[11px] font-bold text-iris-600 outline-none">
                    {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                  </select>
                </div>
                <textarea
                  ref={box}
                  value={input}
                  onChange={(e) => { setInput(e.target.value); const el = e.currentTarget; el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 128)}px` }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() } }}
                  rows={1}
                  enterKeyHint="send"
                  placeholder={dictation.listening ? "Listening…" : "Ask Vaastu AI"}
                  className="block h-11 max-h-32 w-0 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-2.5 text-base leading-6 outline-none placeholder:truncate placeholder:text-muted"
                />
                {mounted && dictation.supported && (
                  <button type="button" onClick={dictation.listening ? dictation.stop : dictation.start} disabled={dictation.busy} aria-label="Speak"
                    onContextMenu={(e) => { e.preventDefault(); const i = VOICE_LANGS.findIndex((l) => l.value === dictation.lang); dictation.setLang(VOICE_LANGS[(i + 1) % VOICE_LANGS.length].value); toast(`Voice: ${VOICE_LANGS[(i + 1) % VOICE_LANGS.length].label}`) }}
                    className={cn("relative my-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-full transition", dictation.listening ? "bg-rose-500 text-white" : "text-ink-soft hover:bg-ink/5")}>
                    {dictation.listening && <span className="absolute inset-0 animate-ping rounded-full bg-rose-400/50" />}
                    {dictation.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : dictation.listening ? <Square className="relative h-3 w-3 fill-current" /> : <Mic className="h-[18px] w-[18px]" />}
                  </button>
                )}
              </div>
              {streaming ? (
                <button onClick={stop} aria-label="Stop" className="mb-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white"><Square className="h-3.5 w-3.5 fill-current" /></button>
              ) : (
                <button onClick={() => send()} disabled={!input.trim()} aria-label="Send" className="mb-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--color-iris-500),#9b6cf7)] text-white shadow-[var(--shadow-glow)] transition active:scale-95 disabled:opacity-40 disabled:shadow-none"><ArrowUp className="h-5 w-5" /></button>
              )}
            </div>
            <p className="mt-1.5 hidden text-center text-[11px] text-muted lg:block">Vaastu AI reads your data through permission checks. Changes happen only when you press Confirm.</p>
          </div>
        </div>
      </section>
    </div>
  )
}

function NewChat({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--color-iris-500),#9b6cf7)] px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] hover:brightness-110">
      <MessageSquarePlus className="h-4 w-4" /> New chat
    </button>
  )
}

function HistoryList({ items, loading, activeId, onOpen, onRename, onPin, onDelete }: {
  items: Conversation[]; loading: boolean; activeId: number | null
  onOpen: (id: number) => void; onRename: (c: Conversation) => void; onPin: (c: Conversation) => void; onDelete: (c: Conversation) => void
}) {
  const [q, setQ] = useState("")
  const [confirming, setConfirming] = useState<number | null>(null)
  const shown = items.filter((c) => c.title.toLowerCase().includes(q.toLowerCase()))
  const groups: [string, Conversation[]][] = []
  for (const c of shown) {
    const label = c.pinned ? "Pinned" : groupLabel(c.updated_at)
    const g = groups.find(([l]) => l === label)
    if (g) g[1].push(c)
    else groups.push([label, [c]])
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pb-2">
        <label className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 ring-1 ring-line/70">
          <Search className="h-3.5 w-3.5 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" className="w-full bg-transparent text-sm outline-none" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {loading && <p className="px-3 py-4 text-xs text-muted">Loading…</p>}
        {!loading && shown.length === 0 && <p className="px-3 py-4 text-xs text-muted">{q ? "No chats match." : "Your chats will be saved here."}</p>}
        {groups.map(([label, rows]) => (
          <div key={label} className="mb-2">
            <p className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-[0.14em] text-muted uppercase">{label}</p>
            {rows.map((c) => (
              <div key={c.id} className={cn("group flex items-center rounded-xl pr-1 transition", c.id === activeId ? "bg-iris-50 text-iris-700" : "hover:bg-white/70")}>
                <button onClick={() => onOpen(c.id)} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-[13px] font-medium">{c.title}</button>
                {confirming === c.id ? (
                  <span className="flex gap-0.5">
                    <button onClick={() => { setConfirming(null); onDelete(c) }} className="grid h-7 w-7 place-items-center rounded-lg text-rose-600 hover:bg-rose-50" aria-label="Confirm delete"><Check className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setConfirming(null)} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-ink/5" aria-label="Keep"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ) : (
                  <span className="flex gap-0.5 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                    <button onClick={() => onPin(c)} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label={c.pinned ? "Unpin" : "Pin"}>{c.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}</button>
                    <button onClick={() => onRename(c)} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label="Rename"><Pencil className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setConfirming(c.id)} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-rose-50 hover:text-rose-600" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function Hero({ name, disabled, onPick }: { name?: string; disabled: boolean; onPick: (text: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center pt-2 text-center md:pt-12">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/vaastu-ai.png" alt="Vaastu AI" width={96} height={96} className="h-16 w-16 rounded-2xl bg-[#fdf8ef] object-contain shadow-[var(--shadow-lift)] ring-1 ring-sun-100 md:h-24 md:w-24 md:rounded-3xl" />
      <h1 className="mt-3 text-[22px] leading-tight font-semibold tracking-tight md:mt-4 md:text-4xl">
        {name ? `${name}, ` : ""}<span className="font-display font-normal italic text-gradient">what should we look at?</span>
      </h1>
      <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted md:text-sm">Ask in English, हिन्दी or ગુજરાતી. I search your listings and buyers, draw charts, draft listings and messages, and set reminders.</p>
      {disabled && <p className="mt-3 rounded-xl bg-sun-50 px-3 py-2 text-xs font-medium text-sun-600">Vaastu AI needs an OpenAI key on the server before it can answer.</p>}
      <div className="mt-5 grid w-full gap-2 sm:grid-cols-2 md:mt-7">
        {IDEAS.map((idea, i) => (
          <motion.button key={idea.title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }} whileHover={{ y: -2 }} onClick={() => onPick(idea.title)}
            className={cn("rounded-2xl bg-white/80 px-3.5 py-2.5 text-left ring-1 ring-line/70 transition hover:ring-iris-200 active:scale-[0.98]", i > 5 && "hidden sm:block")}>
            <p className="text-[13px] font-semibold text-ink">{idea.title}</p>
            <p className="text-[11px] text-muted">{idea.hint}</p>
          </motion.button>
        ))}
      </div>
    </motion.div>
  )
}

function AssistantTurn({ turn, onSpeak }: { turn: Extract<Turn, { role: "assistant" }>; onSpeak: (text: string) => void }) {
  const thinking = turn.streaming && turn.parts.length === 0 && turn.tools.every((t) => t.status !== "running")
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 sm:gap-3">
      <VaastuMark className="mt-0.5 h-6 w-6 shrink-0 sm:h-8 sm:w-8" />
      <div className="min-w-0 flex-1 space-y-3">
        {turn.tools.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <AnimatePresence initial={false}>
              {turn.tools.map((t) => (
                <motion.span key={t.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                  className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1",
                    t.status === "running" ? "bg-iris-50 text-iris-600 ring-iris-100" : t.status === "error" ? "bg-rose-50 text-rose-600 ring-rose-100" : "bg-white/70 text-muted ring-line/70")}>
                  {t.status === "running" ? <Loader2 className="h-3 w-3 animate-spin" /> : t.status === "error" ? <X className="h-3 w-3" /> : <Check className="h-3 w-3 text-mint-600" />}
                  {t.label}
                </motion.span>
              ))}
            </AnimatePresence>
          </div>
        )}
        {thinking && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="flex gap-1">{[0, 1, 2].map((i) => <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-iris-400" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />)}</span>
            Thinking
          </div>
        )}
        {turn.parts.map((p, i) => p.kind === "text"
          ? (p.text ? <Markdown key={i} text={p.text} /> : null)
          : <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><BlockView block={p.block} /></motion.div>)}
        {turn.streaming && turn.parts.some((p) => p.kind === "text") && <span className="inline-block h-4 w-1.5 animate-pulse rounded-sm bg-iris-400 align-middle" />}
        {turn.error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">{turn.error}</p>}
        {!turn.streaming && plainText(turn.parts) && (
          <button onClick={() => onSpeak(plainText(turn.parts))} className="flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-iris-600"><Volume2 className="h-3.5 w-3.5" /> Read aloud</button>
        )}
      </div>
    </motion.div>
  )
}
