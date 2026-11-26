"use client"

import { motion } from "motion/react"
import type { ReactNode } from "react"
import { cn } from "@/lib/cn"

export function FormSection({ title, hint, icon, children, index = 0 }: { title: string; hint?: string; icon?: ReactNode; children: ReactNode; index?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="glass rounded-[var(--radius-card)] p-5 md:p-6"
    >
      <div className="mb-5 flex items-center gap-3">
        {icon && <span className="grid h-9 w-9 place-items-center rounded-xl bg-iris-50 text-iris-600">{icon}</span>}
        <div>
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </motion.section>
  )
}

export function Grid({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  return <div className={cn("grid gap-4", cols !== 4 && "grid-cols-1", cols === 2 && "sm:grid-cols-2", cols === 3 && "sm:grid-cols-2 lg:grid-cols-3", cols === 4 && "grid-cols-2 lg:grid-cols-4")}>{children}</div>
}

export function PickChips({ options, value, onChange }: { options: string[]; value: string[]; onChange: (value: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option)
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(on ? value.filter((v) => v !== option) : [...value, option])}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
              on ? "bg-iris-500 text-white shadow-[0_6px_14px_-8px_var(--color-iris-500)]" : "bg-white/70 text-ink-soft ring-1 ring-line hover:bg-white",
            )}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}
