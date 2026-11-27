"use client"

import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import { ArrowRight, LockKeyhole, Mail } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Logo } from "@/components/brand/logo"
import { Aurora } from "@/components/shell/aurora"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { request } from "@/lib/api/client"
import type { Me } from "@/types/api"
import { HeroShowcase } from "./hero-showcase"
import { useAuth } from "./store"

const DEMO = [
  { label: "Owner", email: "owner@nivaas.app" },
  { label: "Manager", email: "priya@nivaas.app" },
  { label: "Sales", email: "rohan@nivaas.app" },
  { label: "Accounts", email: "accounts@nivaas.app" },
]

export function LoginView() {
  const router = useRouter()
  const signIn = useAuth((s) => s.signIn)
  const [email, setEmail] = useState("owner@nivaas.app")
  const [password, setPassword] = useState("nivaas123")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError("")
    try {
      const result = await request<{ token: string; user: Me }>("/auth/login", { method: "POST", body: { email, password } })
      signIn(result.token, result.user)
      router.replace("/")
    } catch (err) {
      setError((err as Error).message)
      setLoading(false)
    }
  }

  return (
    <div className="relative grid min-h-dvh grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
      <Aurora />
      <section className="relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <Logo />
        <div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="max-w-xl text-[54px] leading-[1.02] font-semibold tracking-[-0.035em]"
          >
            Run every deal in Vadodara from <span className="font-display font-normal italic text-gradient">one calm place.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-5 max-w-md text-[15px] text-ink-soft">
            Inventory, buyers, smart matching, site visits, brokerage and a Gujarati, Hindi and English voice assistant, all connected.
          </motion.p>
        </div>
        <HeroShowcase />
      </section>

      <section className="flex items-center justify-center p-5 md:p-10">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 26 }}
          className="glass w-full max-w-[440px] rounded-[30px] p-7 md:p-9"
        >
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
          <p className="mt-1.5 text-sm text-muted">Sign in to your workspace to pick up where the team left off.</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <Field label="Work email">
              <Input leading={<Mail className="h-4 w-4" />} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </Field>
            <Field label="Password">
              <Input leading={<LockKeyhole className="h-4 w-4" />} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </Field>
            {error && (
              <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">
                {error}
              </motion.p>
            )}
            <Button type="submit" size="lg" loading={loading} className="w-full justify-center">
              Sign in <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-7 border-t border-line pt-5">
            <p className="mb-2.5 text-xs font-semibold text-muted">Explore the demo as</p>
            <div className="grid grid-cols-4 gap-2">
              {DEMO.map((demo) => (
                <button
                  key={demo.email}
                  onClick={() => setEmail(demo.email)}
                  className={`rounded-xl py-2 text-xs font-semibold transition ${email === demo.email ? "bg-iris-500 text-white" : "bg-white/70 text-ink-soft ring-1 ring-line hover:bg-white"}`}
                >
                  {demo.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-muted">Every demo account uses the password nivaas123</p>
          </div>
        </motion.div>
      </section>
    </div>
  )
}
