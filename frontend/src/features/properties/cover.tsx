"use client"

import { useState } from "react"
import { cn } from "@/lib/cn"
import { isVideo } from "@/lib/validate"

const SKIES = [
  ["#c9c2ff", "#ffe1d3"],
  ["#bfe9dc", "#e6f0ff"],
  ["#ffd9c7", "#fff4d6"],
  ["#d6e8ff", "#efe6ff"],
  ["#ffe0ea", "#e8e4ff"],
  ["#d9f5ec", "#fff1dc"],
]

const BUILDING = ["#5b4cf0", "#3d2fb2", "#7c5cf5", "#f47230", "#00967a", "#257de0"]

function seeded(seed: number) {
  let value = seed * 9301 + 49297
  return () => {
    value = (value * 9301 + 49297) % 233280
    return value / 233280
  }
}

/**
 * Generated artwork for a listing. Every property gets its own skyline,
 * so the grid looks alive without depending on uploaded photos or a network.
 */
type CoverProps = { id: number; group?: string; className?: string; label?: string; wide?: boolean; src?: string | null }

/** Shows the listing photo when there is one, and falls back to generated art if it is missing or fails to load. */
export function PropertyCover(props: CoverProps) {
  const [failed, setFailed] = useState<string | null>(null)
  const { src, className, label } = props
  if (src && failed !== src && isVideo(src)) {
    return (
      <div className={cn("relative overflow-hidden bg-ink", className)}>
        <video src={`${src}#t=0.5`} muted playsInline preload="metadata" onError={() => setFailed(src)} className="absolute inset-0 h-full w-full object-cover" aria-label={label} />
      </div>
    )
  }
  if (src && failed !== src) {
    return (
      <div className={cn("relative overflow-hidden bg-iris-50", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={label ?? ""} loading="lazy" decoding="async" onError={() => setFailed(src)} className="absolute inset-0 h-full w-full object-cover" />
      </div>
    )
  }
  return <SkylineArt {...props} />
}

function SkylineArt({ id, group, className, label, wide }: CoverProps) {
  const rand = seeded(id)
  const [top, bottom] = SKIES[id % SKIES.length]
  const tone = BUILDING[(id * 7) % BUILDING.length]
  const W = wide ? 760 : 360
  const base = group === "land" ? 0 : group === "commercial" ? 5 : 4
  const towers = wide ? base * 2 + 1 : base
  const blocks = Array.from({ length: towers }, (_, i) => {
    const width = 26 + rand() * 30
    const height = 50 + rand() * (group === "commercial" ? 90 : 70)
    return { x: 18 + i * ((W - 60) / Math.max(towers, 1)) + rand() * 20, width, height, shade: 0.55 + rand() * 0.45 }
  })

  return (
    <div className={cn("relative overflow-hidden", className)} aria-label={label}>
      <svg viewBox={`0 0 ${W} 200`} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={top} />
            <stop offset="1" stopColor={bottom} />
          </linearGradient>
          <linearGradient id={`tower-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={tone} />
            <stop offset="1" stopColor={tone} stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <rect width={W} height="200" fill={`url(#sky-${id})`} />
        <circle cx={60 + rand() * (W - 120)} cy={44 + rand() * 20} r={22 + rand() * 10} fill="#fff" opacity="0.65" />
        <path d={`M0 ${150 + rand() * 10} Q 90 ${120 + rand() * 20} 180 ${145} T ${W} ${135 + rand() * 15} V200 H0 Z`} fill="#fff" opacity="0.5" />
        {blocks.map((b, i) => (
          <g key={i} opacity={b.shade}>
            <rect x={b.x} y={185 - b.height} width={b.width} height={b.height} rx="5" fill={`url(#tower-${id})`} />
            {Array.from({ length: Math.floor(b.height / 16) }).map((_, row) => (
              <g key={row}>
                <rect x={b.x + 6} y={192 - b.height + row * 16} width={b.width / 2 - 9} height="6" rx="1.5" fill="#fff" opacity="0.55" />
                <rect x={b.x + b.width / 2 + 3} y={192 - b.height + row * 16} width={b.width / 2 - 9} height="6" rx="1.5" fill="#fff" opacity="0.35" />
              </g>
            ))}
          </g>
        ))}
        {group === "land" && (
          <g>
            <path d={`M0 170 Q 120 140 240 160 T ${W} 150 V200 H0Z`} fill="#00b894" opacity="0.35" />
            <path d={`M0 185 Q 140 160 260 178 T ${W} 172 V200 H0Z`} fill="#00967a" opacity="0.4" />
          </g>
        )}
        <rect y="184" width={W} height="16" fill="#fff" opacity="0.6" />
      </svg>
    </div>
  )
}
