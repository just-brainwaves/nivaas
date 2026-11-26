export type Kpis = {
  total_properties: number
  available_properties: number
  total_buyers: number
  total_sellers: number
  active_leads: number
  hot_leads: number
  upcoming_visits: number
  active_negotiations: number
  deals_closed: number
  closed_value: number
  expected_commission: number
  received_commission: number
  pending_commission: number
  lead_conversion: number
  overdue_followups: number
  deltas: { deals_closed: number | null; buyers: number | null; properties: number | null }
  this_month: { deals_closed: number; buyers: number; properties: number }
}

export type TrendPoint = {
  month: string
  properties: number
  buyers: number
  leads: number
  visits: number
  deals: number
  brokerage: number
  received: number
  volume: number
}

export type LocalityRow = {
  id: number
  name: string
  zone: string
  lat: number | null
  lng: number | null
  supply: number
  demand: number
  deals: number
  visits: number
  median_price: number | null
  price_per_sqft: number | null
  gap: number
  heat: number
}

export type ZoneRow = { zone: string; supply: number; demand: number; deals: number; visits: number; localities: number }
export type FunnelStep = { stage: string; count: number; rate: number }

export type Scorecard = {
  id: number
  name: string
  title: string
  accent: string
  role: string
  target: number
  buyers: number
  properties: number
  followups_done: number
  followups_overdue: number
  visits_scheduled: number
  visits_done: number
  deals_closed: number
  deals_this_month: number
  brokerage: number
  calls: number
  achievement: number
  score: number
}

export type Dashboard = {
  kpis: Kpis
  trend: TrendPoint[]
  funnel: FunnelStep[]
  zones: ZoneRow[]
  leaders: Scorecard[]
  visits: { id: number; at: string; status: string; buyer: string; property: string; locality: string; employee: string }[]
  followups: { id: number; due_at: string; channel: string; note: string; contact: string; contact_id: number; overdue: boolean; employee: string }[]
  hot_leads: { id: number; contact_id: number; name: string; stage: string; employee: string | null; updated_at: string }[]
}

export type Analytics = {
  range: { from: string; to: string }
  kpis: Kpis
  trend: TrendPoint[]
  localities: LocalityRow[]
  zones: ZoneRow[]
  budgets: { band: string; demand: number; supply: number }[]
  categories: { category: string; demand: number; supply: number }[]
  configurations: { bhk: string; demand: number; supply: number }[]
  funnel: FunnelStep[]
  sources: { source: string; leads: number; converted: number; rate: number }[]
  visits: { by_status: { status: string; count: number }[]; completed: number; conversion: number; avg_interest: number | null }
  people: Scorecard[]
}

export type AnalyticsFilters = {
  date_from?: string
  date_to?: string
  zone?: string
  locality_id?: number
  category_id?: number
  user_id?: number
  transaction?: string
}
