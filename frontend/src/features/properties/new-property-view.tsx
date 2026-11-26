"use client"

import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/ui/page-header"
import { PropertyForm } from "./form/property-form"

export function NewPropertyView() {
  const router = useRouter()
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Inventory"
        title="List a new"
        accent="property"
        description="As soon as you save, the matching engine checks every active buyer and alerts their owner about strong fits."
      />
      <PropertyForm onSaved={(p) => router.push(p ? `/properties/${p.id}` : "/properties")} />
    </div>
  )
}
