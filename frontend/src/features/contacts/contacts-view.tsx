"use client"

import { Plus, Users } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Empty, ErrorState, Skeleton } from "@/components/ui/feedback"
import { Chips, SearchBox } from "@/components/ui/filters"
import { Select } from "@/components/ui/field"
import { PageHeader } from "@/components/ui/page-header"
import { useCan } from "@/features/auth/store"
import { useTeam } from "@/features/masters/hooks"
import { useApi } from "@/lib/api/hooks"
import { SOURCES } from "@/lib/labels"
import { useUrlState } from "@/lib/use-url-state"
import type { Contact, Page } from "@/types/api"
import { ContactRow } from "./contact-row"
import { ContactSheet } from "./contact-sheet"

type Role = "buyer" | "seller" | "partner"

const COPY: Record<Role, { title: string; accent: string; description: string }> = {
  buyer: { title: "Buyers and", accent: "enquiries", description: "Every customer looking to buy or rent, with their requirements and history." },
  seller: { title: "Sellers and", accent: "owners", description: "Property owners and the listings they have given you." },
  partner: { title: "Channel", accent: "partners", description: "Brokers and partners who share stock and split commission." },
}

export function ContactsView({ role }: { role: Role }) {
  const url = useUrlState()
  const [size, setSize] = useState(40)
  const canSeeAll = useCan("contacts.view_all")
  const canEdit = useCan("contacts.edit")
  const [editing, setEditing] = useState<Contact | null>(null)
  const { active } = useTeam()
  const adding = url.get("new") === "1"

  const filters = { role, q: url.get("q"), priority: url.get("priority"), status: url.get("status"), source: url.get("source"), assigned_to_id: url.get("owner"), size }
  const { data, error, refetch, isFetching } = useApi<Page<Contact>>(["contacts"], "/contacts", filters, { placeholderData: (prev) => prev })
  const copy = COPY[role]

  return (
    <>
      <PageHeader
        eyebrow="People"
        title={copy.title}
        accent={copy.accent}
        description={data ? `${data.total} ${role}s. ${copy.description}` : copy.description}
        actions={canEdit && <Button icon={<Plus className="h-4 w-4" />} onClick={() => url.set({ new: "1" })}>Add {role}</Button>}
      />

      <div className="glass mb-5 flex flex-col gap-3 rounded-[var(--radius-card)] p-3 md:p-4 lg:flex-row lg:items-center">
        <SearchBox value={filters.q} onChange={(q) => url.set({ q })} placeholder="Search name, phone or code" className="lg:w-80" />
        {role === "buyer" && (
          <Chips value={filters.priority} onChange={(priority) => url.set({ priority })} options={[{ value: "hot", label: "Hot" }, { value: "warm", label: "Warm" }, { value: "cold", label: "Cold" }]} allLabel="Every priority" />
        )}
        <div className="grid grid-cols-2 gap-2 lg:ml-auto lg:w-[420px]">
          <Select value={filters.source} onChange={(e) => url.set({ source: e.target.value })} aria-label="Source">
            <option value="">Every source</option>
            {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          {canSeeAll ? (
            <Select value={filters.assigned_to_id} onChange={(e) => url.set({ owner: e.target.value })} aria-label="Owner">
              <option value="">Whole team</option>
              {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          ) : (
            <Select value={filters.status} onChange={(e) => url.set({ status: e.target.value })} aria-label="Status">
              <option value="">Any status</option>
              <option value="new,active">Open</option>
              <option value="converted">Converted</option>
              <option value="lost">Lost</option>
            </Select>
          )}
        </div>
      </div>

      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : !data ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : data.items.length === 0 ? (
        <Empty icon={<Users className="h-7 w-7" />} title={`No ${role}s found`} body="Try a different search or clear the filters." />
      ) : (
        <div className="glass rounded-[var(--radius-card)] p-1.5 md:p-2">
          <ul className="divide-y divide-line/50">
            {data.items.map((c, i) => <ContactRow key={c.id} contact={c} index={i} onEdit={canEdit ? setEditing : undefined} />)}
          </ul>
          {data.total > data.items.length && (
            <div className="flex justify-center p-3">
              <Button variant="soft" loading={isFetching} onClick={() => setSize((s) => s + 40)}>Load more</Button>
            </div>
          )}
        </div>
      )}

      <ContactSheet open={!!editing} role={role} initial={editing ?? undefined} onClose={() => setEditing(null)} />
      <ContactSheet open={adding} role={role} onClose={() => url.set({ new: null })} />
    </>
  )
}
