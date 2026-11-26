"use client"

import { useParams } from "next/navigation"
import { DealDetailView } from "@/features/deals/detail/deal-detail-view"

export default function DealPage() {
  const { id } = useParams<{ id: string }>()
  return <DealDetailView id={Number(id)} />
}
