"use client"

import { Sparkles, Wand2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/field"
import { request } from "@/lib/api/client"
import type { PropertyDraft } from "./defaults"

export const LISTING_DRAFT_KEY = "vaastu.listing-draft"

/** Copies AI fields onto the form draft. Numbers become strings because the form keeps text inputs. */
export function mergeAi(base: PropertyDraft, ai: Record<string, unknown>): PropertyDraft {
  const next = { ...base } as Record<string, unknown>
  for (const [key, value] of Object.entries(ai)) {
    if (!(key in base) || value === null || value === undefined || value === "") continue
    if (Array.isArray(base[key as keyof PropertyDraft])) next[key] = value
    else if (typeof base[key as keyof PropertyDraft] === "boolean") next[key] = Boolean(value)
    else next[key] = String(value)
  }
  return next as PropertyDraft
}

export function AiFill({ onFill }: { onFill: (ai: Record<string, unknown>) => void }) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const res = await request<{ draft: Record<string, unknown>; missing: string[] }>("/ai/listing/parse", { method: "POST", body: { text } })
      onFill(res.draft)
      toast.success(res.missing.length ? `Filled. Still needed: ${res.missing.join(", ")}` : "Form filled. Check it, add photos and save.")
      setText("")
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="glass rounded-[var(--radius-card)] p-4 ring-1 ring-iris-100">
      <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-iris-500" /> Fill with Vaastu AI</p>
      <p className="mt-0.5 text-xs text-muted">Type or speak the details in any language, for example &quot;3 BHK in Alkapuri, 1450 sq ft, 6th floor, semi furnished, 92 lakh&quot;.</p>
      <Textarea className="mt-3" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Describe the property…" />
      <div className="mt-2 flex justify-end"><Button size="sm" icon={<Wand2 className="h-3.5 w-3.5" />} loading={busy} disabled={text.trim().length < 5} onClick={run}>Fill the form</Button></div>
    </div>
  )
}

export function AiWrite({ draft, category, locality, onWrite }: { draft: PropertyDraft; category?: string; locality?: string; onWrite: (title: string, description: string) => void }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const facts = { ...draft, images: undefined, category, locality }
      const res = await request<{ title: string; description: string }>("/ai/listing/write", { method: "POST", body: { facts } })
      onWrite(res.title, res.description)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" onClick={run} disabled={busy} className="inline-flex items-center gap-1 rounded-lg bg-iris-50 px-2 py-0.5 text-[11px] font-semibold text-iris-600 hover:bg-iris-100 disabled:opacity-60">
      <Sparkles className={busy ? "h-3 w-3 animate-spin" : "h-3 w-3"} /> {busy ? "Writing…" : "Write with AI"}
    </button>
  )
}
