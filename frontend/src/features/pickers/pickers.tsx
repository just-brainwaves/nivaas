"use client"

import { Check, Search } from "lucide-react"
import { useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { useApi } from "@/lib/api/hooks"
import { cn } from "@/lib/cn"
import type { Contact, Page, Property } from "@/types/api"
import { priceOf } from "@/features/properties/price"
import { formatPhone } from "@/lib/validate"

function PickerShell({ query, setQuery, placeholder, children }: { query: string; setQuery: (v: string) => void; placeholder: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white/80">
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search className="h-4 w-4 text-muted" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} className="h-10 flex-1 bg-transparent text-sm focus:outline-none" />
      </div>
      <ul className="max-h-52 overflow-y-auto p-1">{children}</ul>
    </div>
  )
}

export function ContactPicker({ role = "buyer", value, onChange }: { role?: string; value: number | null; onChange: (contact: Contact) => void }) {
  const [query, setQuery] = useState("")
  const { data } = useApi<Page<Contact>>(["contacts"], "/contacts", { role, q: query, size: 30 })
  return (
    <PickerShell query={query} setQuery={setQuery} placeholder={`Search ${role}s by name or phone`}>
      {data?.items.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => onChange(c)} className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition", value === c.id ? "bg-iris-50" : "hover:bg-ink/[0.03]")}>
            <Avatar name={c.name} size={28} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{c.name}</span>
              <span className="block text-xs text-muted">{formatPhone(c.phone)}</span>
            </span>
            {value === c.id && <Check className="h-4 w-4 text-iris-500" />}
          </button>
        </li>
      ))}
    </PickerShell>
  )
}

export function PropertyPicker({ value, onChange }: { value: number | null; onChange: (property: Property) => void }) {
  const [query, setQuery] = useState("")
  const { data } = useApi<Page<Property>>(["properties"], "/properties", { q: query, size: 30, status: "available,on_hold,negotiation" })
  return (
    <PickerShell query={query} setQuery={setQuery} placeholder="Search listings by title, code or area">
      {data?.items.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onChange(p)} className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition", value === p.id ? "bg-iris-50" : "hover:bg-ink/[0.03]")}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{p.title}</span>
              <span className="block text-xs text-muted">{p.code} · {p.locality.name} · {priceOf(p)}</span>
            </span>
            {value === p.id && <Check className="h-4 w-4 text-iris-500" />}
          </button>
        </li>
      ))}
    </PickerShell>
  )
}
