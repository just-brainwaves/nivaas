"use client"

import { useAuth } from "@/features/auth/store"

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "/api"

export class ApiError extends Error {
  constructor(public status: number, public detail: unknown) {
    super(readable(detail))
  }
}

export class NetworkError extends Error {
  constructor() {
    super("You appear to be offline")
  }
}

function readable(detail: unknown): string {
  if (typeof detail === "string") return detail
  if (Array.isArray(detail)) {
    const lines = detail.map((d) => {
      const msg = String(d?.msg ?? "Invalid value").replace(/^Value error, /, "")
      const field = Array.isArray(d?.loc) ? d.loc[d.loc.length - 1] : null
      const name = typeof field === "string" && field !== "body" ? field.replaceAll("_", " ") : ""
      return name && !msg.toLowerCase().startsWith(name) ? `${name[0].toUpperCase()}${name.slice(1)}: ${msg}` : msg
    })
    return [...new Set(lines)].join(". ")
  }
  if (detail && typeof detail === "object" && "message" in detail) return String((detail as { message: string }).message)
  return "Something went wrong"
}

type RequestOptions = {
  method?: string
  body?: unknown
  idempotencyKey?: string
  signal?: AbortSignal
  form?: FormData
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, signOut } = useAuth.getState()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey
  if (options.body !== undefined) headers["Content-Type"] = "application/json"

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      signal: options.signal,
    })
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error
    throw new NetworkError()
  }

  if (response.status === 401 && token) signOut()
  if (response.status >= 502 && response.status <= 504) throw new NetworkError()

  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (!response.ok) throw new ApiError(response.status, data?.detail ?? data)
  return data as T
}

export function get<T>(path: string, params?: Record<string, unknown>) {
  return request<T>(path + query(params))
}

export function query(params?: Record<string, unknown>) {
  if (!params) return ""
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ""
}
