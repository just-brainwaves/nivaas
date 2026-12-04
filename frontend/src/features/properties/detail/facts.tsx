import { Bath, BedDouble, Building, Calendar, Car, Compass, Layers, Maximize2, Sofa, Trees } from "lucide-react"
import type { ReactNode } from "react"
import { FURNISHING, label } from "@/lib/labels"
import type { Property } from "@/types/api"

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
  const facts = [
    p.bhk && { icon: <BedDouble className="h-4 w-4" />, title: "Configuration", value: `${p.bhk} BHK` },
    p.bathrooms && { icon: <Bath className="h-4 w-4" />, title: "Bathrooms", value: p.bathrooms },
    p.carpet_area && { icon: <Maximize2 className="h-4 w-4" />, title: "Carpet area", value: `${Math.round(p.carpet_area)} sq ft` },
    p.super_area && { icon: <Layers className="h-4 w-4" />, title: "Super built up", value: `${Math.round(p.super_area)} sq ft` },
    p.plot_area && { icon: <Trees className="h-4 w-4" />, title: "Plot area", value: `${Math.round(p.plot_area)} sq ft` },
    p.floor !== null && { icon: <Building className="h-4 w-4" />, title: "Floor", value: p.floor === 0 ? (p.total_floors ? `Ground of ${p.total_floors}` : "Ground") : p.total_floors ? `${p.floor} of ${p.total_floors}` : `${p.floor}` },
    { icon: <Car className="h-4 w-4" />, title: "Parking", value: p.parking ? `${p.parking} covered` : "None" },
    { icon: <Sofa className="h-4 w-4" />, title: "Furnishing", value: label(FURNISHING, p.furnishing) },
    p.facing && { icon: <Compass className="h-4 w-4" />, title: "Facing", value: p.facing },
    { icon: <Calendar className="h-4 w-4" />, title: "Possession", value: p.construction === "ready" ? `Ready${p.age_years ? `, ${p.age_years} yrs old` : ""}` : "Under construction" },
  ].filter(Boolean) as { icon: ReactNode; title: string; value: ReactNode }[]

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
      {facts.map((f) => <Fact key={f.title} {...f} />)}
    </div>
  )
}
