"use client"

import Link from "next/link"
import { ArrowLeft, CalendarPlus, CheckCircle2, MapPin, Pencil, ShieldCheck, Sparkles, UserRound } from "lucide-react"
import { AnimatePresence } from "motion/react"
import { useState } from "react"
import { Reveal } from "@/components/motion/reveal"
import { Avatar } from "@/components/ui/avatar"
import { MetaBadge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader } from "@/components/ui/card"
import { Empty, ErrorState, Skeleton } from "@/components/ui/feedback"
import { Select } from "@/components/ui/field"
import { Sheet } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { MatchCard } from "@/features/matching/match-card"
import { ScheduleVisitSheet } from "@/features/visits/schedule-sheet"
import { useApi, useWrite } from "@/lib/api/hooks"
import { PROPERTY_STATUS, TRANSACTIONS } from "@/lib/labels"
import { day, inr } from "@/lib/format"
import { formatPhone } from "@/lib/validate"
import type { Match, Property } from "@/types/api"
import { PropertyCover } from "../cover"
import { Gallery } from "./gallery"
import { PropertyForm } from "../form/property-form"
import { PropertyMap } from "../map"
import { priceOf } from "../price"
import { Facts } from "./facts"
import { PriceHistory } from "./history"

export function PropertyDetailView({ id }: { id: number }) {
  const { data: p, error, refetch } = useApi<Property>(["properties", id], `/properties/${id}`)
  const matches = useApi<Match[]>(["matching", "property", id], `/matching/properties/${id}`)
  const canEdit = useCan("properties.edit")
  const [editing, setEditing] = useState(false)
  const [visit, setVisit] = useState(false)
  const status = useWrite<{ status: string }>({ path: `/properties/${id}/status`, invalidate: ["properties", "dashboard"], success: "Status updated" })
  const reconfirm = useWrite({ path: `/properties/${id}/reconfirm`, invalidate: ["properties"], success: "Marked as reconfirmed", body: () => ({}) })

  if (error && !p) return <ErrorState message={error.message} onRetry={refetch} />
  if (!p) return <Skeleton className="h-[520px] rounded-[var(--radius-card)]" />

  return (
    <div className="space-y-5">
      <Link href="/properties" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All properties
      </Link>

      <Reveal>
        <section className="glass overflow-hidden rounded-[30px]">
          <div className="relative flex min-h-64 items-end md:min-h-72">
            <div className="absolute inset-0"><PropertyCover id={p.id} group={p.category.group} src={p.images[0]} label={p.title} wide className="h-full" /></div>
            <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/15 to-transparent" />
            <div className="relative flex w-full flex-col gap-4 p-5 pt-24 text-white md:flex-row md:items-end md:justify-between md:p-7 md:pt-28">
              <div>
                <div className="mb-2 flex flex-wrap gap-2">
                  <MetaBadge map={PROPERTY_STATUS} value={p.status} />
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur">{TRANSACTIONS[p.transaction]} · {p.category.name}</span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[11px] backdrop-blur">{p.code}</span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-4xl">{p.title}</h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-white/80"><MapPin className="h-4 w-4" /> {p.society && `${p.society}, `}{p.locality.name}, {p.locality.zone} Vadodara</p>
              </div>
              <div className="md:text-right">
                <p className="text-3xl font-semibold tracking-tight md:text-4xl">{priceOf(p)}</p>
                {p.transaction === "sale" && p.carpet_area ? <p className="text-sm text-white/75">₹{Math.round(p.asking_price / p.carpet_area).toLocaleString("en-IN")} per sq ft carpet</p> : null}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 p-4 md:flex md:flex-wrap md:items-center md:px-7">
            <Button className="col-span-2 md:order-last md:ml-auto" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setVisit(true)}>Plan site visit</Button>
            {canEdit && (
              <>
                <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>Edit</Button>
                <div className="md:w-44">
                  <Select value={p.status} onChange={(e) => status.mutate({ status: e.target.value })} aria-label="Change status">
                    {Object.entries(PROPERTY_STATUS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                  </Select>
                </div>
                <Button variant="secondary" className="col-span-2 md:col-auto" icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => reconfirm.mutate(undefined)}>Reconfirm availability</Button>
              </>
            )}
          </div>
        </section>
      </Reveal>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Reveal delay={0.05}><Facts p={p} /></Reveal>
          {p.images.length > 0 && <Reveal delay={0.08}><Gallery images={p.images} title={p.title} /></Reveal>}
          {(p.description || p.amenities.length > 0) && (
            <Reveal delay={0.1}>
              <Card>
                {p.description && <p className="text-[15px] leading-relaxed text-ink-soft">{p.description}</p>}
                {p.amenities.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {p.amenities.map((a) => <span key={a} className="rounded-full bg-iris-50 px-3 py-1 text-xs font-semibold text-iris-600">{a}</span>)}
                  </div>
                )}
              </Card>
            </Reveal>
          )}
          <Reveal delay={0.15}>
            <Card>
              <CardHeader
                title="Buyers who fit"
                hint="Scored live against every active requirement"
                icon={<Sparkles className="h-4 w-4" />}
                action={<span className="text-xs font-semibold text-muted">{matches.data?.length ?? 0} matches</span>}
              />
              {matches.data?.length ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <AnimatePresence>
                    {matches.data.slice(0, 10).map((m, i) => <MatchCard key={m.requirement_id} match={m} perspective="buyer" index={i} />)}
                  </AnimatePresence>
                </div>
              ) : (
                <Empty icon={<Sparkles className="h-7 w-7" />} title="No buyer fits yet" body="New requirements are checked against this listing automatically." />
              )}
            </Card>
          </Reveal>
        </div>

        <div className="space-y-5">
          <Reveal delay={0.1}>
            <Card>
              <CardHeader title="Pricing" />
              <dl className="space-y-2.5 text-sm">
                {p.transaction === "sale" ? (
                  <>
                    <Row k="Asking price" v={inr(p.asking_price, { compact: false })} />
                    {p.expected_price && <Row k="Expected" v={inr(p.expected_price, { compact: false })} />}
                    {p.floor_price && <Row k="Lowest acceptable" v={inr(p.floor_price, { compact: false })} accent />}
                  </>
                ) : (
                  <>
                    <Row k="Monthly rent" v={inr(p.rent, { compact: false })} />
                    {p.deposit && <Row k="Deposit" v={inr(p.deposit, { compact: false })} />}
                  </>
                )}
                {p.maintenance && <Row k="Maintenance" v={`${inr(p.maintenance, { compact: false })} per month`} />}
                {p.brokerage_terms && <Row k="Brokerage" v={p.brokerage_terms} />}
              </dl>
            </Card>
          </Reveal>
          {(p.owner || p.seller_hidden) && (
            <Reveal delay={0.15}>
              <Card>
                <CardHeader title="Owner" icon={<UserRound className="h-4 w-4" />} />
                {p.seller_hidden ? (
                  <div className="flex items-start gap-3 rounded-2xl bg-iris-50/70 p-3">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-iris-500" />
                    <p className="text-xs leading-relaxed text-ink-soft">Owner details and the exact address are visible only to {p.added_by.name}, who handles this seller, and to managers. Ask them to arrange visits and negotiation.</p>
                  </div>
                ) : p.owner && (
                  <Link href={`/contacts/${p.owner.id}`} className="flex items-center gap-3">
                    <Avatar name={p.owner.name} size={40} />
                    <div>
                      <p className="text-sm font-semibold">{p.owner.name}</p>
                      <p className="text-xs text-muted">{formatPhone(p.owner.phone)}</p>
                    </div>
                  </Link>
                )}
                <p className="mt-4 text-xs text-muted">Listed by {p.added_by.name} on {day(p.created_at)}</p>
              </Card>
            </Reveal>
          )}
          {p.lat && p.lng && (
            <Reveal delay={0.2}>
              {p.seller_hidden && <p className="mb-2 text-xs text-muted">Pin shows the locality, not the exact building.</p>}
              <PropertyMap height={240} pins={[{ id: p.id, code: p.code, title: p.title, lat: p.lat, lng: p.lng, price: p.transaction === "sale" ? p.asking_price : p.rent ?? 0, transaction: p.transaction, bhk: p.bhk, locality: p.locality.name, status: p.status }]} />
            </Reveal>
          )}
          <Reveal delay={0.25}><PriceHistory id={p.id} /></Reveal>
        </div>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit property" wide>
        <PropertyForm initial={p} onSaved={() => { setEditing(false); refetch() }} />
      </Sheet>
      <ScheduleVisitSheet open={visit} onClose={() => setVisit(false)} propertyId={p.id} />
    </div>
  )
}

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{k}</dt>
      <dd className={accent ? "font-semibold text-coral-600" : "font-semibold"}>{v}</dd>
    </div>
  )
}
