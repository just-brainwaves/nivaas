"use client"

/**
 * Offline write queue.
 *
 * Every change gets an idempotency key before it leaves the browser. If the
 * network is down the change is parked here in IndexedDB with that same key.
 * When the connection returns the queue replays in order, and the server
 * applies each change exactly once even if a request had partly gone through.
 */

import { get as idbGet, set as idbSet } from "idb-keyval"
import { create } from "zustand"
import { ApiError, NetworkError, request } from "@/lib/api/client"

export type QueuedWrite = {
  key: string
  method: string
  path: string
  body?: unknown
  label: string
  at: number
  invalidate: string[]
}

const STORE_KEY = "nivaas.outbox"

type OutboxState = {
  items: QueuedWrite[]
  syncing: boolean
  failed: { label: string; reason: string }[]
  hydrate: () => Promise<void>
}

export const useOutbox = create<OutboxState>((set) => ({
  items: [],
  syncing: false,
  failed: [],
  hydrate: async () => set({ items: (await idbGet<QueuedWrite[]>(STORE_KEY)) ?? [] }),
}))

async function save(items: QueuedWrite[]) {
  useOutbox.setState({ items })
  await idbSet(STORE_KEY, items)
}

export async function enqueue(write: QueuedWrite) {
  await save([...useOutbox.getState().items, write])
}

export type SendResult<T> = { queued: false; data: T } | { queued: true; data: null }

export async function send<T>(
  method: string,
  path: string,
  body?: unknown,
  opts: { label?: string; queueable?: boolean; invalidate?: string[] } = {},
): Promise<SendResult<T>> {
  const key = crypto.randomUUID()
  const queueable = opts.queueable ?? true
  const park = async () => {
    await enqueue({ key, method, path, body, label: opts.label ?? "Change", at: Date.now(), invalidate: opts.invalidate ?? [] })
    return { queued: true as const, data: null }
  }
  if (queueable && typeof navigator !== "undefined" && !navigator.onLine) return park()
  try {
    return { queued: false, data: await request<T>(path, { method, body, idempotencyKey: key }) }
  } catch (error) {
    if (queueable && error instanceof NetworkError) return park()
    throw error
  }
}

export async function flush(onSynced: (invalidate: string[]) => void) {
  const state = useOutbox.getState()
  if (state.syncing || !state.items.length || !navigator.onLine) return
  useOutbox.setState({ syncing: true })
  try {
    for (const item of [...useOutbox.getState().items]) {
      try {
        await request(item.path, { method: item.method, body: item.body, idempotencyKey: item.key })
        onSynced(item.invalidate)
      } catch (error) {
        if (error instanceof NetworkError) break
        const reason = error instanceof ApiError ? error.message : "Rejected by server"
        useOutbox.setState((s) => ({ failed: [...s.failed, { label: item.label, reason }] }))
      }
      await save(useOutbox.getState().items.filter((queued) => queued.key !== item.key))
    }
  } finally {
    useOutbox.setState({ syncing: false })
  }
}
