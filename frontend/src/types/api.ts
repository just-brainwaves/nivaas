export type Page<T> = { items: T[]; total: number }

export type Role = { id: number; key: string; name: string; description: string; permissions: string[] }

export type UserBrief = { id: number; name: string; accent: string; title?: string }

export type User = {
  id: number
  name: string
  email: string
  phone: string
  title: string
  role: Role
  manager: UserBrief | null
  is_active: boolean
  accent: string
  monthly_target: number
  last_login_at: string | null
  created_at: string
}

export type Me = { id: number; name: string; email: string; phone?: string; title: string; accent: string; role: Role }

export type ContactBrief = { id: number; code: string; name: string; phone: string; priority: string }

export type Locality = {
  id: number
  city_id: number
  parent_id: number | null
  name: string
  zone: string
  pincode: string
  lat: number | null
  lng: number | null
  aliases: string[]
  is_active: boolean
  neighbor_ids: number[]
}

export type Category = { id: number; name: string; group: string; has_bhk: boolean; is_active: boolean }

export type Property = {
  id: number
  code: string
  title: string
  description: string
  category_id: number
  category: { id: number; name: string; group: string }
  transaction: "sale" | "rent" | "lease"
  source: string
  owner_id: number | null
  owner: ContactBrief | null
  partner_id: number | null
  bhk: number | null
  bathrooms: number | null
  balconies: number | null
  carpet_area: number | null
  builtup_area: number | null
  super_area: number | null
  plot_area: number | null
  floor: number | null
  total_floors: number | null
  furnishing: string
  parking: number
  lift: boolean
  amenities: string[]
  age_years: number | null
  construction: string
  facing: string
  road_width_ft: number | null
  asking_price: number
  expected_price: number | null
  floor_price: number | null
  rent: number | null
  deposit: number | null
  maintenance: number | null
  brokerage_terms: string
  city_id: number
  locality_id: number
  locality: { id: number; name: string; zone: string }
  society: string
  address: string
  pincode: string
  lat: number | null
  lng: number | null
  landmarks: string
  status: string
  images: string[]
  added_by: UserBrief
  reconfirmed_at: string | null
  created_at: string
  updated_at: string
  match_count: number | null
  seller_hidden?: boolean
}

export type PropertyBrief = Pick<Property, "id" | "code" | "title" | "asking_price" | "rent" | "transaction" | "bhk" | "status" | "images" | "locality_id">

export type Contact = {
  id: number
  code: string
  name: string
  phone: string
  alt_phone: string
  email: string
  whatsapp: string
  whatsapp_opt_in: boolean
  address: string
  company: string
  source: string
  is_buyer: boolean
  is_seller: boolean
  is_partner: boolean
  status: string
  priority: string
  partner_share_pct: number | null
  notes: string
  assigned_to_id: number | null
  assigned_to: UserBrief | null
  created_at: string
  updated_at: string
  requirement_count: number
  property_count: number
}

export type Requirement = {
  id: number
  contact_id: number
  label: string
  category_id: number | null
  transaction: string
  budget_min: number | null
  budget_max: number | null
  locality_ids: number[]
  bhk_min: number | null
  bhk_max: number | null
  area_min: number | null
  area_max: number | null
  furnishing: string
  parking_required: boolean
  floor_pref: string
  amenities: string[]
  must_have: string[]
  timeline: string
  payment_mode: string
  notes: string
  is_active: boolean
  created_at: string
}

export type Criterion = { key: string; label: string; score: number; note: string; status: "match" | "partial" | "miss" }

export type Match = {
  requirement_id: number
  requirement_label: string
  buyer: ContactBrief
  property: PropertyBrief
  locality: string
  score: number
  tier: string
  state: string
  breakdown: Criterion[]
}

export type Lead = {
  id: number
  contact: ContactBrief
  requirement_id: number | null
  stage: string
  priority: string
  source: string
  assigned_to: UserBrief | null
  lost_reason: string
  next_followup_at: string | null
  created_at: string
  updated_at: string
}

export type Activity = {
  id: number
  contact_id: number | null
  kind: string
  summary: string
  at: string
  user: UserBrief | null
}

export type FollowUp = {
  id: number
  lead_id: number | null
  contact: ContactBrief
  user: UserBrief
  due_at: string
  channel: string
  note: string
  status: string
  outcome: string
  completed_at: string | null
}

export type Visit = {
  id: number
  contact: ContactBrief
  property: PropertyBrief
  user: UserBrief
  scheduled_at: string
  meeting_point: string
  status: string
  interest: number | null
  feedback: string
  objections: string
  next_action: string
  checked_in_at: string | null
}

export type Money = {
  deal_value: number
  expected: number
  received: number
  pending: number
  partner_due: number
  partner_paid: number
  incentive_due: number
  incentive_paid: number
  net: number
  is_earning: boolean
}

export type Deal = {
  id: number
  code: string
  buyer: ContactBrief
  seller: ContactBrief | null
  partner: ContactBrief | null
  property: PropertyBrief
  user: UserBrief
  stage: string
  asking_price: number
  final_amount: number | null
  token_amount: number | null
  booking_amount: number | null
  expected_close: string | null
  closed_at: string | null
  lost_reason: string
  brokerage_mode: string
  brokerage_value: number
  partner_share_pct: number
  incentive_pct: number
  notes: string
  created_at: string
  money: Money | Record<string, never>
}

export type Offer = { id: number; party: "buyer" | "seller"; amount: number; note: string; at: string }

export type Payment = { id: number; deal_id: number; kind: string; amount: number; received_on: string; mode: string; reference: string }

export type Notification = { id: number; kind: string; title: string; body: string; link: string; is_read: boolean; at: string }
