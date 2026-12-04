import { format, formatDistanceToNowStrict, isToday, isTomorrow, isYesterday, parseISO } from "date-fns"

export function inr(value: number | null | undefined, opts: { compact?: boolean } = {}) {
  const amount = value ?? 0
  const compact = opts.compact ?? true
  if (compact && Math.abs(amount) >= 1e7) return `₹${trim(amount / 1e7, 2)} Cr`
  if (compact && Math.abs(amount) >= 1e5) return `₹${trim(amount / 1e5, 1)} L`
  if (compact && Math.abs(amount) >= 1e3) return `₹${trim(amount / 1e3, 1)}k`
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

export function inrFull(value: number | null | undefined) {
  return `₹${Math.round(value ?? 0).toLocaleString("en-IN")}`
}

function trim(value: number, digits: number) {
  return Number(value.toFixed(digits)).toString()
}

export function number(value: number | null | undefined) {
  return (value ?? 0).toLocaleString("en-IN")
}

export function toDate(value: string | Date) {
  return typeof value === "string" ? parseISO(value) : value
}

export function day(value: string | Date | null | undefined) {
  if (!value) return ""
  return format(toDate(value), "d MMM yyyy")
}

export function shortDay(value: string | Date | null | undefined) {
  if (!value) return ""
  const date = toDate(value)
  if (isToday(date)) return "Today"
  if (isTomorrow(date)) return "Tomorrow"
  if (isYesterday(date)) return "Yesterday"
  return format(date, "d MMM")
}

export function time(value: string | Date | null | undefined) {
  if (!value) return ""
  return format(toDate(value), "h:mm a")
}

export function when(value: string | Date | null | undefined) {
  if (!value) return ""
  return `${shortDay(value)}, ${time(value)}`
}

export function ago(value: string | Date | null | undefined) {
  if (!value) return ""
  return formatDistanceToNowStrict(toDate(value), { addSuffix: true })
}

export function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number)
  return format(new Date(year, month - 1, 1), "MMM yy")
}

export function area(value: number | null | undefined) {
  return value ? `${Math.round(value).toLocaleString("en-IN")} sq ft` : ""
}

export function initials(name: string) {
  return name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()
}

export function pct(value: number | null | undefined, digits = 0) {
  return `${(value ?? 0).toFixed(digits)}%`
}

export function toLocalInput(date: Date) {
  return format(date, "yyyy-MM-dd'T'HH:mm")
}

/** "1 listing", "3 listings". Pass the plural when it is irregular. */
export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`
}
