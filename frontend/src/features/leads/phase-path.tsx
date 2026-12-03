"use client"

import { motion } from "motion/react"
import { PHASES } from "@/lib/journey"
import { cn } from "@/lib/cn"
import type { Tone } from "@/lib/labels"

const ARROW = "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)"
const ARROW_FIRST = "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)"

const FILL: Record<Tone, string> = {
  sky: "bg-sky-100 text-[#15549c]",
  iris: "bg-iris-200 text-iris-700",
  sun: "bg-sun-100 text-[#7a5200]",
  coral: "bg-coral-100 text-[#a03c0c]",
  mint: "bg-mint-100 text-[#00604e]",
  rose: "bg-rose-100 text-rose-600",
  slate: "bg-ink/10 text-ink-soft",
}

/** The whole sales process as one row of arrows. Below the wide layout it also picks which step is shown. */
export function PhasePath({ counts, selected, onSelect }: { counts: number[]; selected: number; onSelect: (index: number) => void }) {
  return (
    <ol className="no-scrollbar -mx-4 flex overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" aria-label="Sales process">
      {PHASES.map((phase, i) => {
        const Icon = phase.icon
        return (
          <motion.li key={phase.key} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className={cn("min-w-[148px] flex-1", i > 0 && "-ml-2")}>
            <button
              type="button"
              aria-current={selected === i ? "step" : undefined}
              onClick={() => onSelect(i)}
              style={{ clipPath: i === 0 ? ARROW_FIRST : ARROW }}
              className={cn(
                "flex h-[76px] w-full items-center gap-2.5 pr-5 text-left transition xl:cursor-default",
                i === 0 ? "rounded-l-2xl pl-4" : "pl-7",
                FILL[phase.tone],
                selected === i && "max-xl:bg-ink max-xl:text-white",
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="min-w-0">
                <span className="block text-xl leading-none font-semibold tabular">{counts[i]}</span>
                <span className="mt-1 block truncate text-xs font-semibold">{phase.label}</span>
              </span>
            </button>
          </motion.li>
        )
      })}
    </ol>
  )
}
