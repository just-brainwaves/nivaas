"use client"

import { motion } from "motion/react"

const TIER_COLOR: Record<string, string> = { excellent: "#00b894", good: "#5b4cf0", partial: "#f2a600" }

export function ScoreRing({ score, tier, size = 54 }: { score: number; tier: string; size?: number }) {
  const stroke = 5
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const color = TIER_COLOR[tier] ?? "#5b4cf0"
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="#ece9f5" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - score / 100) }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[13px] font-bold tabular" style={{ color }}>
        {Math.round(score)}
      </span>
    </div>
  )
}
