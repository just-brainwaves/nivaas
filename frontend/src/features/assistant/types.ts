export type Lang = "en" | "hi" | "gu"

export type AssistantRecord = { title: string; subtitle?: string; value?: number; unit?: string; money?: boolean; link?: string }

export type AssistantAction = { id: number; intent: string; summary: string; params: Record<string, unknown> }

export type AssistantReply = {
  reply: string
  lang: Lang
  intent: string
  records: AssistantRecord[]
  source: string
  chart: { type: "bar" | "compare"; data: Record<string, number | string>[] } | null
  action: AssistantAction | null
  draft: string | null
  suggestions: string[]
  transcript?: string
  error?: string
  fallback?: boolean
}

export type ChatEntry =
  | { id: string; role: "user"; text: string; lang?: Lang }
  | ({ id: string; role: "assistant"; resolved?: "confirmed" | "cancelled" | "earlier" } & AssistantReply)

export const LANGS: { value: Lang | "auto"; label: string; locale: string }[] = [
  { value: "auto", label: "Auto", locale: "en-IN" },
  { value: "gu", label: "ગુજરાતી", locale: "gu-IN" },
  { value: "hi", label: "हिन्दी", locale: "hi-IN" },
  { value: "en", label: "English", locale: "en-IN" },
]

export const localeOf = (lang: string) => LANGS.find((l) => l.value === lang)?.locale ?? "en-IN"
