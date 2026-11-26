"use client"

import { motion } from "motion/react"
import type { ReactNode } from "react"

/** Page title with an italic serif accent, for example: Smart *matching*. */
export function PageHeader({ eyebrow, title, accent, description, actions }: { eyebrow?: string; title: string; accent?: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between"
    >
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-[11px] font-bold tracking-[0.18em] text-iris-500 uppercase">{eyebrow}</p>}
        <h1 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.025em] text-ink md:text-[38px]">
          {title}
          {accent && <span className="font-display ml-2 font-normal italic text-gradient">{accent}</span>}
        </h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted md:text-[15px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </motion.header>
  )
}
