"use client"

import Link from "next/link"
import { ArrowUpRight, BedDouble, ChevronRight, MapPin, Phone, Ruler, TrendingDown, TrendingUp } from "lucide-react"
import { motion } from "motion/react"
import { MetaBadge } from "@/components/ui/badge"
import { PropertyCover as Cover } from "@/features/properties/cover"
import { inr, number } from "@/lib/format"
import { PRIORITY, PROPERTY_STATUS } from "@/lib/labels"
import type { Block, PropertyCardData } from "../types"
import { fmt } from "./chart-block"
import { Panel } from "./panel"

const price = (p: PropertyCardData) => (p.transaction === "sale" ? inr(p.price) : `${inr(p.price)}/mo`)

function PropertyTile({ p, i }: { p: PropertyCardData; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <Link href={p.link} className="group block w-64 shrink-0 overflow-hidden rounded-2xl bg-white/80 ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] sm:w-auto">
        <div className="relative aspect-[16/10]">
          <Cover id={p.id} src={p.image} label={p.category} className="h-full w-full" />
          {p.score != null && <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-iris-600">{Math.round(p.score)}% match</span>}
          <span className="absolute right-2 bottom-2 rounded-lg bg-ink/75 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">{price(p)}</span>
        </div>
        <div className="space-y-1 p-3">
          <p className="line-clamp-1 text-sm font-semibold text-ink group-hover:text-iris-600">{p.title}</p>
          <p className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" /> {p.locality}{p.society ? ` · ${p.society}` : ""}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-ink-soft">
            {p.bhk ? <span className="flex items-center gap-1"><BedDouble className="h-3 w-3" /> {p.bhk} BHK</span> : <span>{p.category}</span>}
            {p.area ? <span className="flex items-center gap-1"><Ruler className="h-3 w-3" /> {number(Math.round(p.area))} sq ft</span> : null}
            <span className="ml-auto text-[10px] font-semibold text-muted">{p.code}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

export function PropertiesBlock({ block }: { block: Extract<Block, { type: "properties" }> }) {
  const qs = new URLSearchParams()
  const f = block.filters ?? {}
  if (typeof f.text === "string") qs.set("q", f.text)
  if (typeof f.transaction === "string") qs.set("transaction", f.transaction)
  if (typeof f.zone === "string") qs.set("zone", f.zone)
  return (
    <Panel title={block.title} aside={<span className="text-xs text-muted">{block.total > block.items.length ? `Showing ${block.items.length} of ${block.total}` : `${block.total} found`}</span>}>
      <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
        {block.items.map((p, i) => <PropertyTile key={p.id} p={p} i={i} />)}
      </div>
      {block.total > block.items.length && (
        <Link href={`/properties?${qs}`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-iris-600">Open all in Properties <ChevronRight className="h-3.5 w-3.5" /></Link>
      )}
    </Panel>
  )
}

export function PropertyBlock({ block }: { block: Extract<Block, { type: "property" }> }) {
  const p = block.item
  const facts = (p.facts ?? {}) as Record<string, unknown>
  const rows: [string, string][] = []
  if (p.bhk) rows.push(["Layout", `${p.bhk} BHK${facts.bathrooms ? `, ${facts.bathrooms} bath` : ""}`])
  if (p.area) rows.push(["Area", `${number(Math.round(p.area))} sq ft`])
  if (facts.floor != null) rows.push(["Floor", `${facts.floor}${facts.total_floors ? ` of ${facts.total_floors}` : ""}`])
  if (facts.furnishing) rows.push(["Furnishing", String(facts.furnishing).replace("_", " ")])
  if (facts.facing) rows.push(["Facing", String(facts.facing)])
  if (facts.parking) rows.push(["Parking", String(facts.parking)])
  if (facts.age_years != null) rows.push(["Age", `${facts.age_years} yrs`])
  const seller = facts.seller as { name: string; phone: string } | undefined
  return (
    <Panel>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-2xl">
          <Cover id={p.id} src={p.images?.[0] ?? p.image} label={p.category} className="col-span-3 aspect-[16/9]" />
          {(p.images ?? []).slice(1, 4).map((src) => <Cover key={src} id={p.id} src={src} className="aspect-square" />)}
        </div>
        <div className="space-y-3">
          <div>
            <div className="flex items-center gap-2"><span className="text-[11px] font-bold text-muted">{p.code}</span><MetaBadge map={PROPERTY_STATUS} value={p.status} /></div>
            <h3 className="mt-1 text-lg font-semibold tracking-tight">{p.title}</h3>
            <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" /> {p.locality}{p.society ? ` · ${p.society}` : ""}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-gradient">{price(p)}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-2 border-b border-line/50 pb-1"><dt className="text-muted">{k}</dt><dd className="font-medium capitalize">{v}</dd></div>)}
          </dl>
          {seller && <p className="flex items-center gap-1.5 text-xs text-ink-soft"><Phone className="h-3.5 w-3.5" /> Seller: {seller.name}, {seller.phone}</p>}
          <Link href={p.link} className="inline-flex items-center gap-1 text-sm font-semibold text-iris-600">Open listing <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </Panel>
  )
}

export function PeopleBlock({ block }: { block: Extract<Block, { type: "people" }> }) {
  return (
    <Panel title={block.items.length > 1 ? block.title : undefined} aside={block.items.length > 1 ? <span className="text-xs text-muted">{block.total} found</span> : undefined}>
      <ul className="divide-y divide-line/60">
        {block.items.map((c) => (
          <li key={c.id}>
            <Link href={c.link} className="flex items-center gap-3 py-2.5 transition hover:text-iris-600">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#ece9ff,#ffe8db)] text-sm font-semibold text-iris-600">{c.name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{c.name}</span>
                <span className="block truncate text-xs text-muted">{c.roles.join(", ")} · {c.phone}{c.assigned_to ? ` · ${c.assigned_to}` : ""}</span>
              </span>
              <MetaBadge map={PRIORITY} value={c.priority} />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function RecordsBlock({ block }: { block: Extract<Block, { type: "records" }> }) {
  return (
    <Panel title={block.title} aside={block.source ? <span className="max-w-[60%] truncate text-[11px] text-muted" title={block.source}>{block.source}</span> : undefined}>
      <ul className="divide-y divide-line/60">
        {block.items.map((r, i) => {
          const body = (
            <>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{r.title}</span>{r.subtitle && <span className="block truncate text-xs text-muted">{r.subtitle}</span>}</span>
              {r.value != null && <span className="text-sm font-semibold tabular">{r.money || (r.value > 9999 && !r.unit) ? inr(r.value) : `${number(r.value)}${r.unit ? ` ${r.unit}` : ""}`}</span>}
            </>
          )
          return <li key={i}>{r.link ? <Link href={r.link} className="flex items-center gap-3 py-2 hover:text-iris-600">{body}</Link> : <div className="flex items-center gap-3 py-2">{body}</div>}</li>
        })}
      </ul>
    </Panel>
  )
}

export function StatsBlock({ block }: { block: Extract<Block, { type: "stats" }> }) {
  return (
    <Panel title={block.title}>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {block.items.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }} className="rounded-2xl bg-white/80 p-3 ring-1 ring-line/60">
            <p className="text-[11px] font-medium text-muted">{s.label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular">{s.value == null ? "–" : fmt(s.unit)(s.value)}</p>
            {s.delta != null && (
              <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-semibold ${s.delta >= 0 ? "text-mint-600" : "text-rose-600"}`}>
                {s.delta >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{Math.abs(Math.round(s.delta))}%
              </p>
            )}
            {s.hint && <p className="mt-0.5 text-[11px] text-muted">{s.hint}</p>}
          </motion.div>
        ))}
      </div>
    </Panel>
  )
}

export function TableBlock({ block }: { block: Extract<Block, { type: "table" }> }) {
  return (
    <Panel title={block.title}>
      <div className="no-scrollbar overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{block.columns.map((c) => <th key={c} className="border-b border-line px-2 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase">{c}</th>)}</tr></thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i} className="odd:bg-white/50">
                {row.map((cell, j) => <td key={j} className={`px-2 py-2 ${typeof cell === "number" ? "text-right tabular" : ""}`}>{typeof cell === "number" ? number(cell) : (cell ?? "–")}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}


