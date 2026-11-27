"use client"

import { motion } from "motion/react"
import { Check } from "lucide-react"
import { useEffect, useRef } from "react"
import { DEAL_STAGES } from "@/lib/labels"
import { cn } from "@/lib/cn"

const FLOW = ["interested", "shared", "visited", "negotiation", "token", "booked", "closed"]

export function StageStepper({ stage, onChange, disabled }: { stage: string; onChange: (stage: string) => void; disabled?: boolean }) {
  const current = FLOW.indexOf(stage)
  const list = useRef<HTMLOListElement>(null)
  // On a phone only a few stages fit, so bring the current one into view
  useEffect(() => {
    const box = list.current
    const item = box?.querySelector<HTMLElement>("[data-active]")
    if (box && item) box.scrollTo({ left: item.offsetLeft - box.clientWidth / 2 + item.clientWidth / 2, behavior: "smooth" })
  }, [stage])
  return (
    <ol ref={list} className="no-scrollbar relative flex items-center gap-1 overflow-x-auto">
      {FLOW.map((s, i) => {
        const done = current >= i && stage !== "lost"
        const active = s === stage
        return (
          <li key={s} data-active={active || undefined} className="flex shrink-0 items-center gap-1">
            <button
              disabled={disabled}
              onClick={() => onChange(s)}
              className={cn(
                "relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition",
                done ? "text-white" : "bg-white/70 text-muted ring-1 ring-line hover:text-ink",
              )}
            >
              {done && <motion.span layoutId={active ? "stage-active" : undefined} className={cn("absolute inset-0 rounded-full", active ? "bg-iris-500 shadow-[var(--shadow-glow)]" : "bg-iris-300")} />}
              <span className="relative flex items-center gap-1">{done && !active && <Check className="h-3 w-3" />}{DEAL_STAGES[s].label}</span>
            </button>
            {i < FLOW.length - 1 && <span className={cn("h-px w-4", current > i ? "bg-iris-300" : "bg-line")} />}
          </li>
        )
      })}
    </ol>
  )
}
