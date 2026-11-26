"use client"

import { onlineManager, useQueryClient } from "@tanstack/react-query"
import { useEffect, useSyncExternalStore } from "react"
import { flush, useOutbox } from "./outbox"

export function useOnline() {
  return useSyncExternalStore(
    (notify) => onlineManager.subscribe(notify),
    () => onlineManager.isOnline(),
    () => true,
  )
}

/** Replays queued writes whenever the browser is back online, then refreshes affected screens. */
export function useOutboxSync() {
  const client = useQueryClient()
  const online = useOnline()

  useEffect(() => {
    useOutbox.getState().hydrate()
  }, [])

  useEffect(() => {
    if (!online) return
    const run = () =>
      flush((keys) => {
        if (keys.length) keys.forEach((key) => client.invalidateQueries({ queryKey: [key] }))
        else client.invalidateQueries()
      })
    run()
    const timer = window.setInterval(run, 20_000)
    return () => window.clearInterval(timer)
  }, [online, client])
}
