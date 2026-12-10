import type { ReactNode } from "react"
import { cn } from "@/lib/cn"

export function Panel({ title, aside, children, className }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("glass rounded-[20px] p-3 sm:p-4 md:p-5", className)}>
      {(title || aside) && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h3 className="text-sm font-semibold tracking-tight text-ink">{title}</h3>}
          {aside}
        </header>
      )}
      {children}
    </section>
  )
}
