/** Client side mirrors of the backend input rules, so mistakes show before saving. */

export function digitsOnly(raw: string) {
  let d = raw.replace(/\D/g, "")
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2)
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1)
  return d.slice(0, 10)
}

export function phoneError(value: string, required = true): string | undefined {
  if (!value) return required ? "Mobile number is required" : undefined
  if (value.length !== 10) return "Enter all 10 digits"
  if (!/^[6-9]/.test(value)) return "Indian mobile numbers start with 6, 7, 8 or 9"
}

export function emailError(value: string): string | undefined {
  if (value && !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(value.trim())) return "Enter a valid email address"
}

export function pincodeError(value: string): string | undefined {
  if (value && !/^[1-9]\d{5}$/.test(value)) return "PIN code must be 6 digits"
}

export function rangeError(min: unknown, max: unknown, what: string): string | undefined {
  const a = min === "" || min == null ? null : Number(min)
  const b = max === "" || max == null ? null : Number(max)
  if (a !== null && a < 0) return `${what} cannot be negative`
  if (b !== null && b < 0) return `${what} cannot be negative`
  if (a !== null && b !== null && a > b) return `Minimum ${what.toLowerCase()} is more than the maximum`
}

/** Value for a datetime-local `min`, so past slots cannot be picked. */
export function nowLocal() {
  const d = new Date()
  d.setSeconds(0, 0)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function isPast(local: string) {
  return !!local && new Date(local).getTime() < Date.now() - 10 * 60 * 1000
}

/** Readable Indian phone, 98250 12345. */
export function formatPhone(p?: string | null) {
  if (!p) return ""
  return p.length === 10 ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : p
}

export const isVideo = (src: string) => /\.(mp4|mov|webm)(\?|#|$)/i.test(src)
