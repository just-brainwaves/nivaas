"use client"

import { motion } from "motion/react"
import { useId, type ReactNode } from "react"
import { cn } from "@/lib/cn"

type Option<T extends string> = { value: T; label: ReactNode; count?: number }

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
  size?: "sm" | "md"
}) {
  const id = useId()
  return (
    <div className={cn("no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-ink/[0.04] p-1", className)}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "relative shrink-0 rounded-xl font-semibold transition-colors",
              size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
              active ? "text-ink" : "text-muted hover:text-ink-soft",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06),0_4px_12px_-4px_rgb(0_0_0/0.12)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {option.label}
              {option.count !== undefined && (
                <span className={cn("rounded-full px-1.5 text-[10px] tabular", active ? "bg-iris-50 text-iris-600" : "bg-ink/5")}>{option.count}</span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
