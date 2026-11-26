import { inr } from "@/lib/format"
import type { Property, PropertyBrief } from "@/types/api"

export function priceOf(p: Pick<Property | PropertyBrief, "transaction" | "asking_price" | "rent">) {
  return p.transaction === "sale" ? inr(p.asking_price) : `${inr(p.rent)}/mo`
}

export function specLine(p: Pick<Property, "bhk" | "carpet_area" | "category" | "furnishing">) {
  return [p.bhk ? `${p.bhk} BHK` : p.category.name, p.carpet_area ? `${Math.round(p.carpet_area)} sq ft` : null, p.furnishing?.replace("_", " ")]
    .filter(Boolean)
    .join(" · ")
}
