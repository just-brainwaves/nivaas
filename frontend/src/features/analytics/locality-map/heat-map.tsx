"use client"

import "leaflet/dist/leaflet.css"
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet"
import { RAMP } from "@/components/charts/theme"
import { inr } from "@/lib/format"
import type { LocalityRow } from "../types"
import { ATTRIBUTION, BASE_TILES, LABEL_TILES } from "@/lib/map/tiles"
import { plural } from "@/lib/format"

export type HeatMetric = "demand" | "supply" | "gap"

function shade(value: number, max: number) {
  const index = Math.min(RAMP.length - 1, Math.floor((value / Math.max(max, 1)) * (RAMP.length - 1)))
  return RAMP[Math.max(index, 1)]
}

/** Each locality is a bubble: size and depth of colour follow the chosen metric. */
export default function HeatMap({ rows, metric }: { rows: LocalityRow[]; metric: HeatMetric }) {
  const values = rows.map((r) => Math.max(metric === "gap" ? r.gap : r[metric], 0))
  const max = Math.max(...values, 1)
  return (
    <div className="h-[420px] overflow-hidden rounded-2xl ring-1 ring-white">
      <MapContainer center={[22.305, 73.175]} zoom={12} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer attribution={ATTRIBUTION} url={BASE_TILES} />
        <TileLayer url={LABEL_TILES} />
        {rows.filter((r) => r.lat && r.lng).map((r, i) => {
          const value = values[i]
          return (
            <CircleMarker
              key={r.id}
              center={[r.lat as number, r.lng as number]}
              radius={8 + (value / max) * 22}
              pathOptions={{ color: "#ffffff", weight: 2, fillColor: shade(value, max), fillOpacity: 0.85 }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                <div className="font-sans text-xs">
                  <p className="font-semibold">{r.name}</p>
                  <p>{plural(r.demand, "buyer")} · {plural(r.supply, "listing")}</p>
                  {r.median_price && <p>Median {inr(r.median_price)}{r.price_per_sqft ? ` · ₹${r.price_per_sqft}/sq ft` : ""}</p>}
                </div>
              </Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
