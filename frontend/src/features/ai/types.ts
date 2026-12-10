export type Unit = "number" | "money" | "percent" | "sqft"

export type PropertyCardData = {
  id: number; code: string; title: string; category: string; locality: string; zone: string; transaction: string
  price: number; bhk: number | null; area: number | null; status: string; furnishing: string; society: string
  image: string | null; link: string; score?: number; tier?: string; images?: string[]; facts?: Record<string, unknown>
}

export type PersonData = {
  id: number; code: string; name: string; phone: string; roles: string[]; priority: string; status: string
  source: string; assigned_to: string | null; link: string
}

export type RecordItem = { title: string; subtitle?: string; value?: number; unit?: string; money?: boolean; link?: string }

export type Block =
  | { type: "properties"; title: string; total: number; items: PropertyCardData[]; filters?: Record<string, unknown> }
  | { type: "property"; item: PropertyCardData }
  | { type: "people"; title: string; total: number; items: PersonData[] }
  | { type: "records"; title: string; items: RecordItem[]; source?: string }
  | { type: "chart"; kind: "bar" | "line" | "area" | "pie" | "donut" | "funnel"; title: string; unit: Unit; caption?: string
      data: Record<string, string | number>[]; series: { key: string; label: string }[] }
  | { type: "stats"; title: string; items: { label: string; value: number | null; unit?: Unit; delta?: number; hint?: string }[] }
  | { type: "table"; title: string; columns: string[]; rows: (string | number | null)[][] }
  | { type: "action"; id: number; intent: string; summary: string; status: string; draft?: string; details?: Record<string, unknown>; result?: Record<string, unknown> }
  | { type: "questions"; intro: string; allow_skip: boolean; skip_label: string; submit_label: string
      questions: { id: string; label: string; kind: "single" | "multi" | "number" | "text"; options?: string[]; unit?: string; placeholder?: string }[] }
  | { type: "listing_draft"; draft: Record<string, unknown>; missing: string[] }

export type ToolStep = { id: string; name: string; label: string; status: "running" | "done" | "error" }

export type Part = { kind: "text"; text: string } | { kind: "block"; block: Block }

export type Turn =
  | { id: string | number; role: "user"; text: string }
  | { id: string | number; role: "assistant"; parts: Part[]; tools: ToolStep[]; streaming?: boolean; error?: string }

export type Conversation = { id: number; title: string; pinned: boolean; updated_at: string }

export type StreamEvent =
  | { type: "conversation"; id: number; title: string }
  | { type: "text"; delta: string }
  | { type: "break" }
  | { type: "tool"; id: string; name: string; label?: string; status: ToolStep["status"] }
  | { type: "block"; block: Block }
  | { type: "error"; message: string }
  | { type: "done" }
