"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, BellRing, Check, FileEdit, MessageCircle, UserPlus, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/field"
import { request } from "@/lib/api/client"
import { inr, number } from "@/lib/format"
import type { Block } from "../types"
import { Panel } from "./panel"

import { LISTING_DRAFT_KEY } from "@/features/properties/form/ai-assist"

const ICONS: Record<string, React.ReactNode> = {
  create_reminder: <BellRing className="h-4 w-4" />,
  draft_whatsapp: <MessageCircle className="h-4 w-4" />,
  create_buyer: <UserPlus className="h-4 w-4" />,
}

export function ActionBlock({ block }: { block: Extract<Block, { type: "action" }> }) {
  const [status, setStatus] = useState(block.status)
  const [result, setResult] = useState(block.result)
  const [body, setBody] = useState(block.draft ?? "")
  const [busy, setBusy] = useState(false)

  const act = async (confirm: boolean) => {
    setBusy(true)
    try {
      const res = await request<{ status: string; result?: Record<string, unknown> }>(`/ai/actions/${block.id}/${confirm ? "confirm" : "cancel"}`, { method: "POST", body: confirm ? { body: block.draft ? body : null } : {} })
      setStatus(res.status)
      setResult(res.result)
      if (confirm) toast.success("Done")
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const link = typeof result?.link === "string" ? result.link : null
  return (
    <Panel className="border-iris-200/70 ring-1 ring-iris-100">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-iris-50 text-iris-600">{ICONS[block.intent] ?? <AlertCircle className="h-4 w-4" />}</span>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-semibold">{block.summary}</p>
          {block.details && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {Object.entries(block.details).filter(([, v]) => v != null && v !== "").map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="truncate font-medium">{k === "Budget" && typeof v === "number" ? inr(v) : String(v)}</dd></div>
              ))}
            </dl>
          )}
          {block.draft && (status === "pending"
            ? <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} className="text-sm" />
            : <p className="rounded-xl bg-white/70 p-3 text-sm whitespace-pre-line text-ink-soft">{body}</p>)}
          {status === "pending" ? (
            <div className="flex gap-2 pt-1">
              <Button size="sm" icon={<Check className="h-3.5 w-3.5" />} loading={busy} onClick={() => act(true)}>Confirm</Button>
              <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5" />} disabled={busy} onClick={() => act(false)}>Cancel</Button>
            </div>
          ) : (
            <p className={`flex items-center gap-1.5 text-xs font-semibold ${status === "executed" ? "text-mint-600" : "text-muted"}`}>
              {status === "executed" ? <><Check className="h-3.5 w-3.5" /> Done</> : <><X className="h-3.5 w-3.5" /> Cancelled</>}
              {link && <Link href={link} className="ml-2 text-iris-600 underline">Open</Link>}
            </p>
          )}
        </div>
      </div>
    </Panel>
  )
}

const LABELS: Record<string, string> = {
  category_name: "Type", locality_name: "Locality", transaction: "For", bhk: "BHK", carpet_area: "Carpet area", plot_area: "Plot area",
  asking_price: "Price", rent: "Rent", furnishing: "Furnishing", floor: "Floor", society: "Society", parking: "Parking", facing: "Facing",
}

export function ListingDraftBlock({ block }: { block: Extract<Block, { type: "listing_draft" }> }) {
  const router = useRouter()
  const d = block.draft
  const open = () => {
    sessionStorage.setItem(LISTING_DRAFT_KEY, JSON.stringify(d))
    router.push("/properties/new?from=ai")
  }
  const show = (k: string, v: unknown) => {
    if (k === "asking_price" || k === "rent") return inr(Number(v))
    if (k.endsWith("_area")) return `${number(Number(v))} sq ft`
    return String(v).replace("_", " ")
  }
  return (
    <Panel className="ring-1 ring-sun-100">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sun-50 text-sun-600"><FileEdit className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-[11px] font-bold tracking-wide text-muted uppercase">Listing draft</p>
          <p className="text-base font-semibold">{String(d.title ?? "New listing")}</p>
          {d.description ? <p className="line-clamp-4 text-sm text-ink-soft">{String(d.description)}</p> : null}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
            {Object.entries(LABELS).filter(([k]) => d[k] != null && d[k] !== "").map(([k, label]) => (
              <div key={k}><dt className="text-muted">{label}</dt><dd className="font-medium capitalize">{show(k, d[k])}</dd></div>
            ))}
          </dl>
          {block.missing.length > 0 && <p className="text-xs text-sun-600">Still needed: {block.missing.join(", ")}. You can fill these in the form.</p>}
          <Button size="sm" icon={<FileEdit className="h-3.5 w-3.5" />} onClick={open}>Open in form, add photos and save</Button>
        </div>
      </div>
    </Panel>
  )
}
