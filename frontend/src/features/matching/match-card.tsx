"use client"

import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { Bookmark, ChevronDown, MapPin, Send, X } from "lucide-react"
import { useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { Badge, MetaBadge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useWrite } from "@/lib/api/hooks"
import { MATCH_TIERS } from "@/lib/labels"
import type { Match } from "@/types/api"
import { PropertyCover } from "@/features/properties/cover"
import { priceOf } from "@/features/properties/price"
import { Breakdown } from "./breakdown"
import { ScoreRing } from "./score-ring"

type Perspective = "property" | "buyer" | "both"

/** One match, shown from the side that matters on the current screen. */
export function MatchCard({ match: m, perspective = "both", index = 0 }: { match: Match; perspective?: Perspective; index?: number }) {
  const [open, setOpen] = useState(false)
  const state = useWrite<{ state: string }>({
    path: "/matching/state",
    invalidate: ["matching", "timeline"],
    body: (v) => ({ requirement_id: m.requirement_id, property_id: m.property.id, state: v.state }),
    success: false,
  })
  const share = useWrite({
    path: "/whatsapp/send",
    invalidate: ["matching", "whatsapp"],
    body: () => ({ contact_id: m.buyer.id, property_id: m.property.id }),
    success: "Shared on WhatsApp",
  })

  const shareNow = async () => {
    await share.mutateAsync(undefined)
    state.mutate({ state: "shared" })
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ delay: Math.min(index, 10) * 0.04 }}
      className="glass overflow-hidden rounded-[var(--radius-card)]"
    >
      <div className="flex items-center gap-3 p-3.5">
        {perspective !== "buyer" ? (
          <PropertyCover id={m.property.id} src={m.property.images?.[0]} label={m.property.title} className="h-14 w-16 shrink-0 rounded-xl" />
        ) : (
          <Avatar name={m.buyer.name} size={44} />
        )}
        <div className="min-w-0 flex-1">
          {perspective === "buyer" ? (
            <Link href={`/buyers/${m.buyer.id}`} className="block truncate text-sm font-semibold hover:text-iris-600">{m.buyer.name}</Link>
          ) : (
            <Link href={`/properties/${m.property.id}`} className="block truncate text-sm font-semibold hover:text-iris-600">{m.property.title}</Link>
          )}
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
            {perspective === "buyer" ? (
              m.requirement_label
            ) : (
              <>
                <MapPin className="h-3 w-3" /> {m.locality} · {priceOf(m.property)}
              </>
            )}
          </p>
          {perspective === "both" && (
            <p className="mt-0.5 truncate text-xs text-ink-soft">
              for <Link href={`/buyers/${m.buyer.id}`} className="font-semibold hover:text-iris-600">{m.buyer.name}</Link>
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <MetaBadge map={MATCH_TIERS} value={m.tier} />
            {m.state !== "suggested" && <Badge tone={m.state === "shared" ? "mint" : "iris"}>{m.state}</Badge>}
          </div>
        </div>
        <ScoreRing score={m.score} tier={m.tier} />
      </div>

      <div className="flex items-center gap-1 border-t border-line/60 px-2 py-1.5">
        <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-ink-soft hover:bg-ink/5">
          Why this match <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <div className="ml-auto flex gap-1">
          <Button size="iconSm" variant="ghost" title="Dismiss" onClick={() => state.mutate({ state: "dismissed" })}><X className="h-4 w-4" /></Button>
          <Button size="iconSm" variant={m.state === "shortlisted" ? "soft" : "ghost"} title="Shortlist" onClick={() => state.mutate({ state: "shortlisted" })}><Bookmark className="h-4 w-4" /></Button>
          <Button size="sm" variant="soft" loading={share.isPending} icon={<Send className="h-3.5 w-3.5" />} onClick={shareNow}>Share</Button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="px-3.5 pb-3.5">
              <Breakdown items={m.breakdown} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
