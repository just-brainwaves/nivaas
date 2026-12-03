"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Me } from "@/types/api"

type AuthState = {
  token: string | null
  user: Me | null
  signIn: (token: string, user: Me) => void
  setUser: (user: Me) => void
  signOut: () => void
  can: (permission: string) => boolean
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      signIn: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      signOut: () => set({ token: null, user: null }),
      can: (permission) => Boolean(get().user?.role.permissions.includes(permission)),
    }),
    { name: "nivaas.auth" },
  ),
)

export function useCan(permission: string) {
  return useAuth((state) => Boolean(state.user?.role.permissions.includes(permission)))
}
