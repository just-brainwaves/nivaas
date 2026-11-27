"use client"

import { AnimatePresence, motion } from "motion/react"
import { X } from "lucide-react"
import { useEffect, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/cn"

type SheetProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}

/** Side panel on desktop, bottom sheet on phones. */
export function Sheet({ open, onClose, title, description, children, footer, wide }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose()
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [open, onClose])

  if (typeof document === "undefined") return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-ink/25 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal
            initial={{ opacity: 0, y: 40, x: 0 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: "spring", stiffness: 340, damping: 34 }}
            className={cn(
              "absolute flex flex-col overflow-hidden border border-line/70 bg-white/[0.98] shadow-2xl backdrop-blur-xl",
              "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[28px]",
              "md:inset-y-3 md:right-3 md:left-auto md:max-h-none md:rounded-[26px]",
              wide ? "md:w-[min(760px,calc(100vw-24px))]" : "md:w-[min(520px,calc(100vw-24px))]",
            )}
          >
            <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-ink/10 md:hidden" />
            <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 pt-4 pb-4 md:px-6 md:pt-5">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
                {description && <p className="mt-1 text-sm text-muted">{description}</p>}
              </div>
              <button onClick={onClose} className="rounded-xl p-2 text-muted transition hover:bg-ink/5 hover:text-ink" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-6">{children}</div>
            {footer && <footer className="flex items-center justify-end gap-2 border-t border-line/70 bg-white/60 px-6 py-4">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Action bar for forms that live inside a sheet body. Sticks to the bottom while scrolling. */
export function SheetActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 mt-6 flex items-center justify-end gap-2 border-t border-line/70 bg-white/95 px-5 py-4 backdrop-blur md:-mx-6 md:px-6">
      {children}
    </div>
  )
}
