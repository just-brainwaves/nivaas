"use client"

import { motion } from "motion/react"
import type { ReactNode } from "react"
import { cn } from "@/lib/cn"

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />
}

export function SkeletonGrid({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-56 rounded-[var(--radius-card)]" />
      ))}
    </div>
  )
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center px-6 py-14 text-center"
    >
      <div className="relative mb-5">
        <div className="absolute inset-0 rounded-3xl bg-iris-200 blur-2xl" />
        <div className="relative grid h-16 w-16 place-items-center rounded-3xl bg-white text-iris-500 shadow-[var(--shadow-lift)]">{icon}</div>
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-rose-100 bg-rose-50/70 px-5 py-4 text-sm text-rose-600">
      {message}
      {onRetry && (
        <button onClick={onRetry} className="ml-3 font-semibold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  )
}
