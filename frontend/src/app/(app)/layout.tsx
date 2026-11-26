import { AppGate } from "@/components/shell/app-gate"

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <AppGate>{children}</AppGate>
}
