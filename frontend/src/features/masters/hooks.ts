"use client"

import { useMemo } from "react"
import { useApi } from "@/lib/api/hooks"
import type { Category, Locality, User } from "@/types/api"

const LONG = { staleTime: 10 * 60_000 }

export function useLocalities() {
  const query = useApi<Locality[]>(["localities"], "/localities", undefined, LONG)
  const byId = useMemo(() => new Map((query.data ?? []).map((l) => [l.id, l])), [query.data])
  return { ...query, localities: query.data ?? [], byId }
}

export function useCategories() {
  const query = useApi<Category[]>(["categories"], "/categories", undefined, LONG)
  return { ...query, categories: query.data ?? [] }
}

export function useTeam() {
  const query = useApi<User[]>(["users"], "/users", undefined, LONG)
  const active = useMemo(() => (query.data ?? []).filter((u) => u.is_active), [query.data])
  return { ...query, team: query.data ?? [], active }
}
