import {
  BarChart3, Building2, CalendarClock, CalendarRange, Handshake, Home, IndianRupee, KanbanSquare,
  MessageCircle, Settings, Store, UserRound, Users, UsersRound, Wand2,
  type LucideIcon,
} from "lucide-react"
import type { ComponentType } from "react"
import { VaastuMark } from "@/components/brand/vaastu-mark"

export type NavItem = { href: string; label: string; short?: string; icon: LucideIcon | ComponentType<{ className?: string; strokeWidth?: number }>; permission?: string }
export type NavGroup = { title: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/", label: "Dashboard", short: "Home", icon: Home },
      { href: "/analytics", label: "Analytics", icon: BarChart3, permission: "reports.view" },
      { href: "/assistant", label: "Vaastu AI", icon: VaastuMark, permission: "assistant.use" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { href: "/properties", label: "Properties", icon: Building2, permission: "properties.view" },
      { href: "/matching", label: "Smart Matching", icon: Wand2 },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/buyers", label: "Buyers", icon: UserRound },
      { href: "/sellers", label: "Sellers", icon: Store },
      { href: "/partners", label: "Partners", icon: Handshake },
    ],
  },
  {
    title: "Pipeline",
    items: [
      { href: "/leads", label: "Journey", icon: KanbanSquare },
      { href: "/followups", label: "Follow ups", icon: CalendarClock },
      { href: "/visits", label: "Site Visits", icon: CalendarRange },
      { href: "/deals", label: "Deals", icon: UsersRound },
    ],
  },
  {
    title: "Business",
    items: [
      { href: "/finance", label: "Commission", icon: IndianRupee, permission: "finance.view" },
      { href: "/team", label: "Team", icon: Users },
      { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle, permission: "whatsapp.use" },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
]

export const MOBILE_TABS = ["/", "/properties", "/leads", "/followups"]

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}
