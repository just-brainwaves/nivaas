"use client"

import { useRouter } from "next/navigation"
import { AnimatePresence } from "motion/react"
import { ArrowLeft, Building2, CalendarRange, Sparkles } from "lucide-react"
import { useState } from "react"
import { Reveal } from "@/components/motion/reveal"
import { MetaBadge } from "@/components/ui/badge"
import { Card, CardHeader } from "@/components/ui/card"
import { Empty, ErrorState, Skeleton } from "@/components/ui/feedback"
import { Segmented } from "@/components/ui/segmented"
import { EditButton } from "@/components/ui/edit-button"
import { ContactSheet } from "@/features/contacts/contact-sheet"
import { DealSheet } from "@/features/deals/deal-sheet"
import { FollowUpSheet } from "@/features/followups/followup-sheet"
import { MatchCard } from "@/features/matching/match-card"
import { PropertyCard } from "@/features/properties/property-card"
import { ScheduleVisitSheet } from "@/features/visits/schedule-sheet"
import { VisitSheet } from "@/features/visits/outcome-sheet"
import { ComposeSheet } from "@/features/whatsapp/compose-sheet"
import { useApi } from "@/lib/api/hooks"
import { VISIT_STATUS } from "@/lib/labels"
import { when } from "@/lib/format"
import type { Contact, Match, Property, Visit } from "@/types/api"
import { ContactHeader, type HeaderAction } from "./contact-header"
import { Journey } from "./journey"
import { Requirements } from "./requirements"
import { Timeline } from "./timeline"

export function ContactDetailView({ id }: { id: number }) {
  const router = useRouter()
  const { data: c, error, refetch } = useApi<Contact>(["contacts", id], `/contacts/${id}`)
  const [sheet, setSheet] = useState<HeaderAction | null>(null)
  const [visit, setVisit] = useState<Visit | null>(null)
  const [filter, setFilter] = useState("all")
  const matches = useApi<Match[]>(["matching", "buyer", id], c?.is_buyer ? `/matching/buyers/${id}` : null)
  const owned = useApi<Property[]>(["properties", "owned", id], c && (c.is_seller || c.is_partner) ? `/contacts/${id}/properties` : null)
  const visits = useApi<Visit[]>(["visits", "contact", id], `/visits`, { contact_id: id })

  if (error && !c) return <ErrorState message={error.message} onRetry={refetch} />
  if (!c) return <Skeleton className="h-80 rounded-[30px]" />

  const shown = (matches.data ?? []).filter((m) => filter === "all" || m.tier === filter || m.state === filter)

  return (
    <div className="space-y-5">
      <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back</button>
      <ContactHeader contact={c} onAction={setSheet} />
      {c.is_buyer && <Journey contactId={id} />}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          {c.is_buyer && <Reveal delay={0.05}><Requirements contactId={id} /></Reveal>}
          {c.is_buyer && (
            <Reveal delay={0.1}>
              <Card>
                <CardHeader
                  title="Matching properties"
                  hint="Ranked by fit. Open a card to see exactly why."
                  icon={<Sparkles className="h-4 w-4" />}
                  action={<Segmented size="sm" value={filter} onChange={setFilter} options={[{ value: "all", label: "All", count: matches.data?.length }, { value: "excellent", label: "Excellent" }, { value: "shortlisted", label: "Shortlist" }]} />}
                />
                {matches.isPending ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
                ) : shown.length ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <AnimatePresence>{shown.slice(0, 12).map((m, i) => <MatchCard key={`${m.requirement_id}-${m.property.id}`} match={m} perspective="property" index={i} />)}</AnimatePresence>
                  </div>
                ) : (
                  <Empty icon={<Sparkles className="h-7 w-7" />} title="No matches yet" body="Add or widen a requirement. New listings are checked automatically." />
                )}
              </Card>
            </Reveal>
          )}
          {owned.data && owned.data.length > 0 && (
            <Reveal delay={0.1}>
              <Card>
                <CardHeader title="Listed properties" icon={<Building2 className="h-4 w-4" />} />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{owned.data.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}</div>
              </Card>
            </Reveal>
          )}
        </div>
        <div className="space-y-5">
          <Reveal delay={0.1}>
            <Card>
              <CardHeader title="Site visits" icon={<CalendarRange className="h-4 w-4" />} />
              {visits.data?.length ? (
                <ul className="space-y-2">
                  {visits.data.slice(-6).reverse().map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 px-3 py-2.5 ring-1 ring-line/60">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold">{v.property.title}</p>
                        <p className="text-xs text-muted">{when(v.scheduled_at)}{v.interest ? ` · interest ${v.interest}/5` : ""}</p>
                      </div>
                      <span className="flex items-center gap-1"><MetaBadge map={VISIT_STATUS} value={v.status} /><EditButton label="Edit visit" onClick={() => setVisit(v)} /></span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No visits yet.</p>
              )}
            </Card>
          </Reveal>
          <Reveal delay={0.15}><Timeline contactId={id} /></Reveal>
        </div>
      </div>

      <ContactSheet open={sheet === "edit"} onClose={() => setSheet(null)} role={c.is_buyer ? "buyer" : c.is_seller ? "seller" : "partner"} initial={c} />
      <VisitSheet visit={visit} onClose={() => setVisit(null)} />
      <FollowUpSheet open={sheet === "followup"} onClose={() => setSheet(null)} contactId={id} name={c.name} />
      <ScheduleVisitSheet open={sheet === "visit"} onClose={() => setSheet(null)} contactId={id} />
      <ComposeSheet open={sheet === "whatsapp"} onClose={() => setSheet(null)} contactId={id} name={c.name} optedIn={c.whatsapp_opt_in} />
      <DealSheet open={sheet === "deal"} onClose={() => setSheet(null)} buyerId={id} />
    </div>
  )
}
