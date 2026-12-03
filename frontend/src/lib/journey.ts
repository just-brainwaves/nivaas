import { Eye, Handshake, MessagesSquare, Sparkles, Trophy, type LucideIcon } from "lucide-react"
import type { Tone } from "./labels"

export type Phase = { key: string; label: string; todo: string; stages: string[]; tone: Tone; icon: LucideIcon }

/** The nine lead stages grouped into five steps anyone can follow at a glance. Lost sits outside the path. */
export const PHASES: Phase[] = [
  { key: "new", label: "New lead", todo: "Call within a day", stages: ["new", "assigned"], tone: "sky", icon: Sparkles },
  { key: "talking", label: "Talking", todo: "Understand what they need", stages: ["contacted", "qualified"], tone: "iris", icon: MessagesSquare },
  { key: "showing", label: "Showing", todo: "Share options, plan visits", stages: ["shared", "visit"], tone: "sun", icon: Eye },
  { key: "closing", label: "Negotiating", todo: "Agree on the price", stages: ["negotiation"], tone: "coral", icon: Handshake },
  { key: "won", label: "Converted", todo: "Ask for a referral", stages: ["converted"], tone: "mint", icon: Trophy },
]

export const PATH = PHASES.flatMap((p) => p.stages)

/** Button copy for moving a lead on from its current stage. */
const NEXT: Record<string, { stage: string; label: string }> = {
  new: { stage: "contacted", label: "I have talked to them" },
  assigned: { stage: "contacted", label: "I have talked to them" },
  contacted: { stage: "qualified", label: "Needs confirmed" },
  qualified: { stage: "shared", label: "Properties shared" },
  shared: { stage: "visit", label: "Site visit planned" },
  visit: { stage: "negotiation", label: "Start negotiating" },
  negotiation: { stage: "converted", label: "Mark as converted" },
}

export const nextStep = (stage: string) => NEXT[stage]
export const phaseIndex = (stage: string) => PHASES.findIndex((p) => p.stages.includes(stage))
