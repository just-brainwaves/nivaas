"use client"

import { Check, ShieldCheck } from "lucide-react"
import { Card, CardHeader } from "@/components/ui/card"
import { useCan } from "@/features/auth/store"
import { useApi, useWrite } from "@/lib/api/hooks"
import { cn } from "@/lib/cn"
import type { Role } from "@/types/api"

type Permission = { key: string; label: string }

/** Permission matrix. Every tick is enforced by the backend, not just hidden in the UI. */
export function RolesPanel() {
  const roles = useApi<Role[]>(["roles"], "/roles")
  const perms = useApi<Permission[]>(["permissions"], "/permissions")
  const canEdit = useCan("team.manage")
  const update = useWrite<{ id: number; permissions: string[] }>({ method: "PUT", path: (v) => `/roles/${v.id}`, invalidate: ["roles"], success: "Permissions updated", queueable: false, body: (v) => ({ permissions: v.permissions }) })

  const toggle = (role: Role, key: string) => {
    if (!canEdit || role.key === "owner") return
    const next = role.permissions.includes(key) ? role.permissions.filter((p) => p !== key) : [...role.permissions, key]
    update.mutate({ id: role.id, permissions: next })
  }

  return (
    <Card>
      <CardHeader title="Roles and permissions" hint="Owner always keeps full access" icon={<ShieldCheck className="h-4 w-4" />} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr><th className="py-2 text-left text-xs font-semibold text-muted">Permission</th>{roles.data?.map((r) => <th key={r.id} className="px-2 text-center text-xs font-semibold">{r.name}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {perms.data?.map((p) => (
              <tr key={p.key} className="hover:bg-white/50">
                <td className="py-2.5 pr-3"><p className="font-medium">{p.label}</p><p className="font-mono text-[10px] text-muted">{p.key}</p></td>
                {roles.data?.map((r) => {
                  const on = r.permissions.includes(p.key)
                  return (
                    <td key={r.id} className="px-2 text-center">
                      <button onClick={() => toggle(r, p.key)} disabled={!canEdit || r.key === "owner"} aria-label={`${r.name} ${p.label}`}
                        className={cn("mx-auto grid h-7 w-7 place-items-center rounded-lg transition", on ? "bg-iris-500 text-white shadow-[0_6px_14px_-8px_var(--color-iris-500)]" : "bg-ink/5 text-transparent hover:bg-ink/10")}>
                        <Check className="h-4 w-4" />
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
