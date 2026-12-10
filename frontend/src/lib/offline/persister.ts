"use client"

import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister"
import { del, get, set } from "idb-keyval"

/** Read cache lives in IndexedDB so every screen opens instantly, even offline. */
export const persister = createAsyncStoragePersister({
  key: "nivaas.cache",
  throttleTime: 1500,
  storage: {
    getItem: (key) => get<string>(key).then((value) => value ?? null),
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
})

export const CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7
export const CACHE_BUSTER = "nivaas-v2-clean-start"
