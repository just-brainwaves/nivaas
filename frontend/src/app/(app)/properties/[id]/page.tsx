"use client"

import { useParams } from "next/navigation"
import { PropertyDetailView } from "@/features/properties/detail/property-detail-view"

export default function PropertyPage() {
  const { id } = useParams<{ id: string }>()
  return <PropertyDetailView id={Number(id)} />
}
