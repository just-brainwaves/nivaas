"use client"

import { Mic, SendHorizontal, Square } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/cn"

export function Composer({ onSend, onMic, recording, interim, busy, level }: { onSend: (text: string) => void; onMic: () => void; recording: boolean; interim: string; busy: boolean; level: number }) {
  const [text, setText] = useState("")
  const submit = () => {
    if (!text.trim() || busy) return
    onSend(text.trim())
    setText("")
  }
  return (
    <div className="glass-strong flex items-end gap-2 rounded-[26px] p-2 shadow-[var(--shadow-lift)]">
      <button
        onClick={onMic}
        aria-label={recording ? "Stop" : "Speak"}
        className={cn("relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition", recording ? "bg-coral-500 text-white" : "bg-iris-50 text-iris-600 hover:bg-iris-100")}
      >
        {recording && <span className="absolute inset-0 rounded-full bg-coral-500/40" style={{ transform: `scale(${1 + level * 0.8})`, transition: "transform 80ms" }} />}
        {recording ? <Square className="relative h-4 w-4 fill-white" /> : <Mic className="relative h-5 w-5" />}
      </button>
      <textarea
        rows={1}
        value={recording ? interim || "Listening..." : text}
        readOnly={recording}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit() } }}
        placeholder="Ask in Gujarati, Hindi or English"
        className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-2 py-3 text-[15px] focus:outline-none"
      />
      <Button size="icon" className="rounded-full" loading={busy} disabled={!text.trim() || recording} onClick={submit} aria-label="Send"><SendHorizontal className="h-4 w-4" /></Button>
    </div>
  )
}
