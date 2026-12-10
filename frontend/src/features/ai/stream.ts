"use client"

import { useAuth } from "@/features/auth/store"
import { API_BASE } from "@/lib/api/client"
import type { StreamEvent } from "./types"

/** Posts a chat message and calls onEvent for every Server Sent Event as it arrives. */
export async function streamChat(body: { message: string; conversation_id?: number | null; lang?: string | null }, onEvent: (event: StreamEvent) => void, signal?: AbortSignal) {
  const { token, signOut } = useAuth.getState()
  const response = await fetch(`${API_BASE}/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal,
  })
  if (response.status === 401) signOut()
  if (!response.ok || !response.body) {
    let detail = "Vaastu AI could not answer right now"
    try { detail = (await response.json()).detail ?? detail } catch {}
    throw new Error(typeof detail === "string" ? detail : "Vaastu AI could not answer right now")
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let cut: number
    while ((cut = buffer.indexOf("\n\n")) >= 0) {
      const chunk = buffer.slice(0, cut)
      buffer = buffer.slice(cut + 2)
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data:")) {
          try { onEvent(JSON.parse(line.slice(5).trim())) } catch {}
        }
      }
    }
  }
}
