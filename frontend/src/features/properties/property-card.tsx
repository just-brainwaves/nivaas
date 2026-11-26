"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { BedDouble, Car, MapPin, Maximize2, Sparkles } from "lucide-react"
import { MetaBadge } from "@/components/ui/badge"
import { PROPERTY_STATUS, TRANSACTIONS } from "@/lib/labels"
import type { Property } from "@/types/api"
import { PropertyCover } from "./cover"
import { priceOf } from "./price"

export function PropertyCard({ property: p, index = 0 }: { property: Property; index?: number }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.035, type: "spring", stiffness: 260, damping: 28 }}
      whileHover={{ y: -4 }}
      className="group"
    >
      <Link href={`/properties/${p.id}`} className="glass block overflow-hidden rounded-[var(--radius-card)] transition-shadow hover:shadow-[var(--shadow-lift)]">
        <div className="relative">
          <PropertyCover id={p.id} group={p.category.group} src={p.images[0]} label={p.title} className="h-40 transition-transform duration-700 group-hover:scale-[1.04]" />
          <div className="absolute inset-x-3 top-3 flex items-center justify-between">
            <MetaBadge map={PROPERTY_STATUS} value={p.status} />
            <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft backdrop-blur">{TRANSACTIONS[p.transaction]}</span>
          </div>
          {!!p.match_count && (
            <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
              <Sparkles className="h-3 w-3 text-iris-300" /> {p.match_count} matching buyers
            </span>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold tracking-tight">{p.title}</p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                <MapPin className="h-3 w-3 shrink-0" /> {p.locality.name} · {p.locality.zone} Vadodara
              </p>
            </div>
            <p className="shrink-0 text-right text-[17px] font-semibold tracking-tight text-iris-600">{priceOf(p)}</p>
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 whitespace-nowrap border-t border-line/70 pt-3 text-xs text-ink-soft">
            {p.bhk && (
              <span className="flex items-center gap-1.5"><BedDouble className="h-3.5 w-3.5 text-muted" /> {p.bhk} BHK</span>
            )}
            {p.carpet_area && (
              <span className="flex items-center gap-1.5"><Maximize2 className="h-3.5 w-3.5 text-muted" /> {Math.round(p.carpet_area)} sq ft</span>
            )}
            <span className="flex items-center gap-1.5"><Car className="h-3.5 w-3.5 text-muted" /> {p.parking || "No"} parking</span>
            <span className="ml-auto font-mono text-[10px] text-muted">{p.code}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}
