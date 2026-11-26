export type Conversation = {
  id: number
  phone: string
  unread: number
  last_message_at: string
  last_preview: string
  contact: { id: number; name: string; code: string; priority: string } | null
  assigned_to: { id: number; name: string; accent: string } | null
}

export type ChatMessage = { id: number; direction: "in" | "out"; body: string; status: string; at: string }

export type WaStats = {
  sent: number
  delivered: number
  read: number
  failed: number
  replies: number
  pending_conversations: number
  whatsapp_leads: number
  by_employee: { name: string; sent: number }[]
}
