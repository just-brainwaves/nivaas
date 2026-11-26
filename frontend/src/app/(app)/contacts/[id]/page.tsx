"use client"

import { useParams } from "next/navigation"
import { ContactDetailView } from "@/features/contacts/detail/contact-detail-view"

export default function ContactPage() {
  const { id } = useParams<{ id: string }>()
  return <ContactDetailView id={Number(id)} />
}
