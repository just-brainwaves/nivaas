"use client"

import { forwardRef, useImperativeHandle, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/cn"
import { appendTo, VoiceButton } from "./voice-button"

const control =
  "w-full rounded-xl border border-line bg-white/80 px-3.5 text-sm text-ink placeholder:text-muted/70 transition " +
  "focus:border-iris-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-iris-100 disabled:opacity-60"

export function Field({ label, hint, error, children, className }: { label?: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      {label && <span className="mb-1.5 block text-xs font-semibold text-ink-soft">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-rose-600">{error}</span> : hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { leading?: ReactNode; voice?: boolean }>(
  function Input({ className, leading, voice, ...rest }, ref) {
    const inner = useRef<HTMLInputElement>(null)
    useImperativeHandle(ref, () => inner.current as HTMLInputElement)
    const mic = voice && !rest.disabled ? <VoiceButton className="absolute top-1/2 right-1.5 -translate-y-1/2" onText={(t) => appendTo(inner.current, t)} /> : null
    if (!leading && !mic) return <input ref={inner} className={cn(control, "h-10", className)} {...rest} />
    return (
      <div className="relative">
        {leading && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">{leading}</span>}
        <input ref={inner} className={cn(control, "h-10", leading && "pl-9", mic && "pr-20", className)} {...rest} />
        {mic}
      </div>
    )
  },
)

/** Every multi line field gets voice typing. Pass voice={false} to turn it off. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { voice?: boolean }>(function Textarea({ className, voice = true, ...rest }, ref) {
  const inner = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => inner.current as HTMLTextAreaElement)
  if (!voice || rest.disabled || rest.readOnly) return <textarea ref={inner} className={cn(control, "min-h-24 py-2.5 leading-relaxed", className)} {...rest} />
  return (
    <div className="relative">
      <textarea ref={inner} className={cn(control, "min-h-24 py-2.5 pb-10 leading-relaxed", className)} {...rest} />
      <VoiceButton className="absolute right-2 bottom-2" onText={(t) => appendTo(inner.current, t)} />
    </div>
  )
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, "h-10 appearance-none pr-9", className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  )
})

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3 text-sm text-ink-soft">
      <span className={cn("relative h-6 w-10 rounded-full transition", checked ? "bg-iris-500" : "bg-ink/15")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  )
}
