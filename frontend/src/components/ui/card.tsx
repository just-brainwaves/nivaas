"use client"

import { motion, type HTMLMotionProps } from "motion/react"
import type { ReactNode } from "react"
import { cn } from "@/lib/cn"

type CardProps = HTMLMotionProps<"div"> & { interactive?: boolean; padded?: boolean }

export function Card({ interactive, padded = true, className, children, ...rest }: CardProps) {
  return (
    <motion.div
      whileHover={interactive ? { y: -3, boxShadow: "var(--shadow-lift)" } : undefined}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={cn("glass relative rounded-[var(--radius-card)]", padded && "p-5", interactive && "cursor-pointer", className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

export function CardHeader({ title, hint, action, icon }: { title: ReactNode; hint?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
        {icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-iris-50 text-iris-600">{icon}</span>}
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold tracking-tight text-ink">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
