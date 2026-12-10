"use client"

import { QueryClient } from "@tanstack/react-query"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"
import { MotionConfig } from "motion/react"
import { Toaster } from "sonner"
import { useEffect, useState, type ReactNode } from "react"
import { useAuth } from "@/features/auth/store"
import { CACHE_BUSTER, CACHE_MAX_AGE, persister } from "@/lib/offline/persister"

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: CACHE_MAX_AGE,
        networkMode: "offlineFirst",
        retry: 1,
        refetchOnWindowFocus: true,
      },
    },
  })
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient)
  // A different person (or a sign out) must never see the previous session's cached records
  useEffect(() => useAuth.subscribe((state, prev) => { if (state.token !== prev.token) client.clear() }), [client])
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister,
        maxAge: CACHE_MAX_AGE,
        buster: CACHE_BUSTER,
        dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" },
      }}
    >
      <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 320, damping: 32 }}>
        {children}
      </MotionConfig>
      <Toaster
        position="top-center"
        toastOptions={{ className: "!rounded-2xl !border-line !shadow-[var(--shadow-lift)] !font-sans" }}
      />
    </PersistQueryClientProvider>
  )
}
