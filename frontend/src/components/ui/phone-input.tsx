"use client"

import { Phone } from "lucide-react"
import { digitsOnly } from "@/lib/validate"
import { cn } from "@/lib/cn"

/** Ten digit Indian mobile. Paste "+91 98250-12345" and it keeps the 10 digits. */
export function PhoneInput({ value, onChange, placeholder = "98250 12345", invalid, ...rest }: { value: string; onChange: (v: string) => void; placeholder?: string; invalid?: boolean; autoFocus?: boolean; disabled?: boolean }) {
  return (
    <div className={cn("flex h-10 items-center rounded-xl border bg-white/80 text-sm transition focus-within:border-iris-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-iris-100", invalid ? "border-rose-300" : "border-line")}>
      <span className="flex items-center gap-1.5 border-r border-line px-3 text-muted"><Phone className="h-3.5 w-3.5" />+91</span>
      <input
        {...rest}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(digitsOnly(e.target.value))}
        className="h-full w-full min-w-0 bg-transparent px-3 tabular text-ink placeholder:text-muted/70 focus:outline-none"
      />
    </div>
  )
}
