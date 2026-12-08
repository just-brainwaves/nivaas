import { inr } from "@/lib/format"
import type { Property, PropertyBrief } from "@/types/api"
import { has, kindOf } from "./kinds"

export function priceOf(p: Pick<Property | PropertyBrief, "transaction" | "asking_price" | "rent">) {
  if (p.transaction === "sale") return p.asking_price ? inr(p.asking_price) : "Price on request"
  return p.rent ? `${inr(p.rent)}/mo` : "Rent on request"
}

export function specLine(p: Pick<Property, "bhk" | "carpet_area" | "category" | "furnishing"> & Partial<Pick<Property, "plot_area" | "builtup_area">>) {
  const kind = kindOf(p.category)
  const area = has(kind, "carpet_area") && p.carpet_area ? p.carpet_area : has(kind, "builtup_area") && p.builtup_area ? p.builtup_area : p.plot_area
  return [
    has(kind, "bhk") && p.bhk ? `${p.bhk} BHK` : p.category.name,
    area ? `${Math.round(area).toLocaleString("en-IN")} sq ft` : null,
    has(kind, "furnishing") ? p.furnishing?.replace("_", " ") : null,
  ].filter(Boolean).join(" · ")
}
