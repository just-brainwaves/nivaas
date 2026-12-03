"use client"

import { Search, X } from "lucide-react"
import { useEffect, useState } from "react"
import { cn } from "@/lib/cn"

export function SearchBox({ value, onChange, placeholder = "Search", className, autoFocus }: { autoFocus?: boolean; value: string; onChange: (value: string) => void; placeholder?: string; className?: string }) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  useEffect(() => {
    const timer = setTimeout(() => draft !== value && onChange(draft), 280)
    return () => clearTimeout(timer)
  }, [draft, value, onChange])

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        autoFocus={autoFocus}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        className="glass h-11 w-full rounded-2xl pr-9 pl-10 text-sm placeholder:text-muted focus:ring-4 focus:ring-iris-100 focus:outline-none"
      />
      {draft && (
        <button onClick={() => setDraft("")} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-ink/5" aria-label="Clear search">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

type ChipOption = { value: string; label: string }

export function Chips({ options, value, onChange, allLabel = "All" }: { options: ChipOption[]; value: string; onChange: (value: string) => void; allLabel?: string }) {
  const all = [{ value: "", label: allLabel }, ...options]
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5">
      {all.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value || "all"}
            onClick={() => onChange(option.value)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
              active ? "bg-ink text-white shadow-[0_6px_16px_-8px_rgb(22_21_29/0.6)]" : "bg-white/70 text-ink-soft ring-1 ring-line hover:bg-white",
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
