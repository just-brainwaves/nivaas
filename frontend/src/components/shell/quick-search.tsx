"use client"

import { useRouter } from "next/navigation"
import { Building2, Search } from "lucide-react"
import { formatPhone } from "@/lib/validate"
import { useEffect, useState } from "react"
import { Avatar } from "@/components/ui/avatar"
import { SearchBox } from "@/components/ui/filters"
import { Sheet } from "@/components/ui/sheet"
import { useCan } from "@/features/auth/store"
import { useApi } from "@/lib/api/hooks"
import type { Contact, Page, Property } from "@/types/api"

/** Find any customer or listing from anywhere. Opens with Ctrl K or Cmd K. */
export function QuickSearch() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Search" className="glass flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-medium text-muted transition hover:text-ink">
        <Search className="h-4 w-4" /> <span className="hidden md:inline">Search</span> <kbd className="hidden rounded-md bg-ink/5 px-1.5 py-0.5 text-[10px] lg:inline">Ctrl K</kbd>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Search" description="Customers by name or phone, listings by title, code or area.">
        <Results onClose={() => setOpen(false)} />
      </Sheet>
    </>
  )
}

function Results({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const canProperties = useCan("properties.view")
  const [q, setQ] = useState("")
  const ready = q.trim().length > 1
  const people = useApi<Page<Contact>>(["contacts", "search"], ready ? "/contacts" : null, { q: q.trim(), size: 8 })
  const listings = useApi<Page<Property>>(["properties", "search"], ready && canProperties ? "/properties" : null, { q: q.trim(), size: 8 })
  const go = (href: string) => { onClose(); router.push(href) }
  const row = "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-iris-50 focus-visible:bg-iris-50 focus-visible:outline-none"
  const loaded = people.data && (!canProperties || listings.data)

  return (
    <div className="space-y-5">
      <SearchBox autoFocus value={q} onChange={setQ} placeholder="Start typing" />
      {!!people.data?.items.length && ready && (
        <section>
          <h3 className="mb-1 px-2.5 text-xs font-semibold text-muted">People</h3>
          {people.data.items.map((c) => (
            <button key={c.id} type="button" className={row} onClick={() => go(`/contacts/${c.id}`)}>
              <Avatar name={c.name} size={32} />
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{c.name}</span><span className="block text-xs text-muted">{formatPhone(c.phone)}</span></span>
            </button>
          ))}
        </section>
      )}
      {!!listings.data?.items.length && ready && (
        <section>
          <h3 className="mb-1 px-2.5 text-xs font-semibold text-muted">Properties</h3>
          {listings.data.items.map((p) => (
            <button key={p.id} type="button" className={row} onClick={() => go(`/properties/${p.id}`)}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-iris-50 text-iris-600"><Building2 className="h-4 w-4" /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{p.title}</span><span className="block truncate text-xs text-muted">{p.code} · {p.locality.name}</span></span>
            </button>
          ))}
        </section>
      )}
      {ready && loaded && !people.data?.items.length && !listings.data?.items.length && <p className="py-8 text-center text-sm text-muted">Nothing matches that search.</p>}
    </div>
  )
}
