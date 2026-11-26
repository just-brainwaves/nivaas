"use client"

import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query"
import { toast } from "sonner"
import { ApiError, get } from "./client"
import { send } from "@/lib/offline/outbox"

/** Read hook. Query keys start with the resource name so writes can refresh them precisely. */
export function useApi<T>(
  key: unknown[],
  path: string | null,
  params?: Record<string, unknown>,
  options: Partial<UseQueryOptions<T>> = {},
) {
  return useQuery<T>({
    queryKey: [...key, params ?? {}],
    queryFn: () => get<T>(path as string, params),
    enabled: path !== null,
    ...options,
  })
}

type WriteOptions<TVars> = {
  method?: "POST" | "PUT" | "PATCH" | "DELETE"
  path: string | ((vars: TVars) => string)
  invalidate?: string[]
  success?: string | false
  label?: string
  queueable?: boolean
  body?: (vars: TVars) => unknown
}

/** Write hook with optimistic friendly offline behaviour and consistent toasts. */
export function useWrite<TVars = unknown, TResult = unknown>(options: WriteOptions<TVars>) {
  const client = useQueryClient()
  const invalidate = options.invalidate ?? []

  return useMutation({
    mutationFn: (vars: TVars) => {
      const path = typeof options.path === "function" ? options.path(vars) : options.path
      const body = options.body ? options.body(vars) : vars
      return send<TResult>(options.method ?? "POST", path, body, {
        label: options.label ?? (options.success || "Change"),
        queueable: options.queueable,
        invalidate,
      })
    },
    networkMode: "always",
    onSuccess: (result) => {
      if (result.queued) {
        toast("Saved offline", { description: "It will sync automatically once you are back online." })
      } else if (options.success !== false) {
        toast.success(options.success ?? "Saved")
      }
      invalidate.forEach((key) => client.invalidateQueries({ queryKey: [key] }))
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) return
      toast.error(error.message)
    },
  })
}
