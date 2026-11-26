import { cn } from "@/lib/cn"
import { initials } from "@/lib/format"

const PALETTE = ["#5b4cf0", "#f47230", "#00b894", "#e5486b", "#257de0", "#c98700", "#9b6cf7", "#0ea5a4"]

function colorFor(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

export function Avatar({ name, color, size = 36, className }: { name: string; color?: string; size?: number; className?: string }) {
  const tint = color ?? colorFor(name)
  return (
    <span
      title={name}
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-white", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(140deg, ${tint}, color-mix(in oklab, ${tint} 65%, white))`,
      }}
    >
      {initials(name)}
    </span>
  )
}
