"use client"

import { Sparkles } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { request } from "@/lib/api/client"

/** Plain language search: "2 BHK on rent near Gotri under 20k" becomes real filters. */
export function AiSearch({ onFilters }: { onFilters: (filters: Record<string, string>) => void }) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [explain, setExplain] = useState("")
  const run = async () => {
    if (text.trim().length < 3) return
    setBusy(true)
    try {
      const res = await request<Record<string, string | number>>("/ai/search/properties", { method: "POST", body: { text } })
      const { explain: why, ...rest } = res
      const keys = ["q", "zone", "locality_id", "transaction", "category_id", "bhk", "sort", "price_min", "price_max"]
      onFilters(Object.fromEntries(keys.map((k) => [k, rest[k] != null ? String(rest[k]) : ""])))
      setExplain(String(why ?? ""))
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mb-3">
      <form onSubmit={(e) => { e.preventDefault(); void run() }} className="glass flex items-center gap-2 rounded-2xl px-3 py-2 ring-1 ring-iris-100">
        <Sparkles className={busy ? "h-4 w-4 animate-spin text-iris-500" : "h-4 w-4 text-iris-500"} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder='Ask AI: "3 BHK for sale in Alkapuri under 90 lakh"' className="flex-1 bg-transparent text-sm outline-none" />
        <button type="submit" disabled={busy || text.trim().length < 3} className="rounded-xl bg-iris-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Search</button>
      </form>
      {explain && <p className="mt-1.5 px-2 text-xs text-muted">Showing: {explain}</p>}
    </div>
  )
}
