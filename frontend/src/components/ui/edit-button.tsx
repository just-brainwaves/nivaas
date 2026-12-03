"use client"

import { Pencil } from "lucide-react"
import { cn } from "@/lib/cn"

/** The one pencil used everywhere, so "this can be edited" always looks the same. */
export function EditButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-iris-50 hover:text-iris-600 focus-visible:ring-2 focus-visible:ring-iris-400 focus-visible:outline-none", className)}
    >
      <Pencil className="h-3.5 w-3.5" />
    </button>
  )
}
