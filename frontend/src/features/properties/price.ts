import { inr } from "@/lib/format"
import type { Property, PropertyBrief } from "@/types/api"

export function priceOf(p: Pick<Property | PropertyBrief, "transaction" | "asking_price" | "rent">) {
  if (p.transaction === "sale") return p.asking_price ? inr(p.asking_price) : "Price on request"
  return p.rent ? `${inr(p.rent)}/mo` : "Rent on request"
}

export function specLine(p: Pick<Property, "bhk" | "carpet_area" | "category" | "furnishing">) {
  return [p.bhk ? `${p.bhk} BHK` : p.category.name, p.carpet_area ? `${Math.round(p.carpet_area)} sq ft` : null, p.furnishing?.replace("_", " ")]
    .filter(Boolean)
    .join(" · ")
}
