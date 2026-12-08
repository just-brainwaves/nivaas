import { cn } from "@/lib/cn"

/** The Vaastu AI emblem. Shaped like a lucide icon so it can sit in the nav lists. */
export function VaastuMark({ className }: { className?: string; strokeWidth?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/vaastu-ai-mark.png" alt="" aria-hidden className={cn("object-contain", className)} />
}
