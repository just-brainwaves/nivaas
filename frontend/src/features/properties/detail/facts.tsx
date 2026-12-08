import { Bath, BedDouble, Building, Calendar, Car, Compass, Layers, Maximize2, Sofa, Trees } from "lucide-react"
import type { ReactNode } from "react"
import { FURNISHING, label } from "@/lib/labels"
import type { Property } from "@/types/api"
import { has, kindOf, labelFor, type SpecField } from "../kinds"

function Fact({ icon, title, value }: { icon: ReactNode; title: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 ring-1 ring-line/60">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-iris-50 text-iris-500">{icon}</span>
      <div>
        <p className="text-[11px] text-muted">{title}</p>
        <p className="whitespace-nowrap text-sm font-semibold">{value}</p>
      </div>
    </div>
  )
}

export function Facts({ p }: { p: Property }) {
  const kind = kindOf(p.category)
  const on = (f: SpecField) => has(kind, f)
  const sqft = (v: number) => `${Math.round(v).toLocaleString("en-IN")} sq ft`
  const floorText = p.floor === 0 ? (p.total_floors ? `Ground of ${p.total_floors}` : "Ground") : p.total_floors ? `${p.floor} of ${p.total_floors}` : `${p.floor}`
  const facts = [
    on("bhk") && p.bhk && { icon: <BedDouble className="h-4 w-4" />, title: "Configuration", value: `${p.bhk} BHK` },
    on("bathrooms") && p.bathrooms && { icon: <Bath className="h-4 w-4" />, title: labelFor(kind, "bathrooms"), value: p.bathrooms },
    on("carpet_area") && p.carpet_area && { icon: <Maximize2 className="h-4 w-4" />, title: "Carpet area", value: sqft(p.carpet_area) },
    on("builtup_area") && p.builtup_area && { icon: <Layers className="h-4 w-4" />, title: kind === "industrial" ? "Shed area" : "Built up area", value: sqft(p.builtup_area) },
    p.super_area && on("carpet_area") && { icon: <Layers className="h-4 w-4" />, title: "Super built up", value: sqft(p.super_area) },
    on("plot_area") && p.plot_area && { icon: <Trees className="h-4 w-4" />, title: kind === "agri" ? "Land area" : "Plot area", value: kind === "agri" && p.plot_area >= 43560 ? `${(p.plot_area / 43560).toFixed(1)} acres` : sqft(p.plot_area) },
    on("floor") && p.floor !== null && { icon: <Building className="h-4 w-4" />, title: "Floor", value: floorText },
    !on("floor") && on("total_floors") && p.total_floors && { icon: <Building className="h-4 w-4" />, title: labelFor(kind, "total_floors"), value: p.total_floors },
    on("parking") && { icon: <Car className="h-4 w-4" />, title: "Parking", value: p.parking ? `${p.parking} covered` : "None" },
    on("furnishing") && { icon: <Sofa className="h-4 w-4" />, title: "Furnishing", value: label(FURNISHING, p.furnishing) },
    on("facing") && p.facing && { icon: <Compass className="h-4 w-4" />, title: "Facing", value: p.facing },
    on("construction") && { icon: <Calendar className="h-4 w-4" />, title: "Possession", value: p.construction === "ready" ? `Ready${p.age_years ? `, ${p.age_years} ${p.age_years === 1 ? "yr" : "yrs"} old` : ""}` : "Under construction" },
  ].filter(Boolean) as { icon: ReactNode; title: string; value: ReactNode }[]

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
      {facts.map((f) => <Fact key={f.title} {...f} />)}
    </div>
  )
}
