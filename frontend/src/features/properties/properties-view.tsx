"use client"

import Link from "next/link"
import { Building2, LayoutGrid, Map, Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Empty, ErrorState, SkeletonGrid } from "@/components/ui/feedback"
import { PageHeader } from "@/components/ui/page-header"
import { Segmented } from "@/components/ui/segmented"
import { useCan } from "@/features/auth/store"
import { useApi } from "@/lib/api/hooks"
import { useUrlState } from "@/lib/use-url-state"
import type { Page, Property } from "@/types/api"
import { AiSearch } from "./ai-search"
import { FiltersBar, type PropertyFilters } from "./filters-bar"
import { PropertyMap, type MapPin } from "./map"
import { PropertyCard } from "./property-card"
import { plural } from "@/lib/format"

const PAGE = 24

export function PropertiesView() {
  const url = useUrlState()
  const canEdit = useCan("properties.edit")
  const [mode, setMode] = useState<"grid" | "map">("grid")
  const [size, setSize] = useState(PAGE)

  const filters: PropertyFilters = {
    q: url.get("q"),
    zone: url.get("zone"),
    locality_id: url.get("locality_id"),
    transaction: url.get("transaction"),
    status: url.get("status", "available,on_hold,negotiation"),
    category_id: url.get("category_id"),
    bhk: url.get("bhk"),
    sort: url.get("sort", "newest"),
  }
  const priceMin = url.get("price_min"), priceMax = url.get("price_max")

  const list = useApi<Page<Property>>(["properties"], mode === "grid" ? "/properties" : null, { ...filters, price_min: priceMin || undefined, price_max: priceMax || undefined, size }, { placeholderData: (prev) => prev })
  const map = useApi<MapPin[]>(["properties", "map"], mode === "map" ? "/properties/map" : null, { zone: filters.zone, transaction: filters.transaction, status: filters.status || undefined })

  return (
    <>
      <PageHeader
        eyebrow="Inventory"
        title="Property"
        accent="portfolio"
        description={list.data ? `${plural(list.data.total, "listing")} ${list.data.total === 1 ? "matches" : "match"} your filters across Vadodara.` : "Every listing your team manages, in one place."}
        actions={
          <>
            <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: "grid", label: <><LayoutGrid className="h-3.5 w-3.5" /> Grid</> }, { value: "map", label: <><Map className="h-3.5 w-3.5" /> Map</> }]} />
            {canEdit && (
              <Link href="/properties/new">
                <Button icon={<Plus className="h-4 w-4" />}>Add property</Button>
              </Link>
            )}
          </>
        }
      />
      <AiSearch onFilters={(changes) => { setSize(PAGE); url.set(changes) }} />
      <FiltersBar value={filters} onChange={(changes) => { setSize(PAGE); url.set(changes) }} />

      {mode === "map" ? (
        <PropertyMap pins={map.data ?? []} />
      ) : list.error && !list.data ? (
        <ErrorState message={list.error.message} onRetry={list.refetch} />
      ) : !list.data ? (
        <SkeletonGrid count={9} />
      ) : list.data.items.length === 0 ? (
        <Empty icon={<Building2 className="h-7 w-7" />} title="No properties here yet" body="Try another zone, loosen the filters, or add a new listing." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.data.items.map((p, i) => <PropertyCard key={p.id} property={p} index={i % PAGE} />)}
          </div>
          {list.data.total > list.data.items.length && (
            <div className="mt-8 flex justify-center">
              <Button variant="secondary" loading={list.isFetching} onClick={() => setSize((s) => s + PAGE)}>
                Show more ({list.data.total - list.data.items.length} left)
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}
