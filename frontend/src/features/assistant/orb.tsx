"use client"

import { motion } from "motion/react"
import { Mic, Square } from "lucide-react"
import { cn } from "@/lib/cn"

type OrbState = "idle" | "listening" | "thinking" | "speaking"

/** The living centrepiece of the assistant. It breathes, listens and thinks. */
export function Orb({ state, level, onPress, size = 168 }: { state: OrbState; level: number; onPress: () => void; size?: number }) {
  const scale = state === "listening" ? 1 + level * 0.22 : 1
  return (
    <div className="relative grid place-items-center" style={{ width: size * 1.6, height: size * 1.6 }}>
      {[0, 1, 2].map((ring) => (
        <motion.span
          key={ring}
          className="absolute rounded-full border border-iris-300/50"
          style={{ width: size, height: size }}
          animate={state === "idle" ? { scale: [1, 1.18 + ring * 0.12], opacity: [0.5, 0] } : state === "listening" ? { scale: 1.1 + level * (0.5 + ring * 0.2), opacity: 0.35 - ring * 0.1 } : { scale: 1, opacity: 0 }}
          transition={state === "idle" ? { duration: 3.2, repeat: Infinity, delay: ring * 0.9, ease: "easeOut" } : { duration: 0.12 }}
        />
      ))}
      <motion.button
        onClick={onPress}
        aria-label={state === "listening" ? "Stop listening" : "Start speaking"}
        animate={{ scale, rotate: state === "thinking" ? 360 : 0 }}
        transition={state === "thinking" ? { rotate: { duration: 2.4, repeat: Infinity, ease: "linear" } } : { type: "spring", stiffness: 300, damping: 18 }}
        whileHover={{ scale: scale * 1.04 }}
        whileTap={{ scale: 0.94 }}
        className="relative overflow-hidden rounded-full shadow-[0_30px_80px_-20px_rgba(91,76,240,0.75)]"
        style={{ width: size, height: size }}
      >
        <span className="absolute inset-0 bg-[conic-gradient(from_180deg,#5b4cf0,#9b6cf7,#f47230,#ffb38a,#00b894,#5b4cf0)]" />
        <motion.span
          className="absolute inset-[-30%] bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.85),transparent_45%)]"
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
        />
        <span className="absolute inset-[6px] rounded-full bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.35),rgba(61,47,178,0.25)_70%)] backdrop-blur-sm" />
        <span className={cn("relative grid h-full w-full place-items-center text-white transition", state === "thinking" && "opacity-0")}>
          {state === "listening" ? <Square className="h-9 w-9 fill-white" /> : <Mic className="h-10 w-10" />}
        </span>
      </motion.button>
    </div>
  )
}
