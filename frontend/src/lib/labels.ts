export type Tone = "iris" | "coral" | "mint" | "sun" | "rose" | "sky" | "slate"

type Meta = { label: string; tone: Tone }

export const LEAD_STAGES: Record<string, Meta> = {
  new: { label: "New enquiry", tone: "sky" },
  assigned: { label: "Assigned", tone: "slate" },
  contacted: { label: "Contacted", tone: "iris" },
  qualified: { label: "Requirement confirmed", tone: "iris" },
  shared: { label: "Property shared", tone: "sun" },
  visit: { label: "Site visit", tone: "coral" },
  negotiation: { label: "Negotiation", tone: "coral" },
  converted: { label: "Converted", tone: "mint" },
  lost: { label: "Lost", tone: "rose" },
}

export const DEAL_STAGES: Record<string, Meta> = {
  interested: { label: "Interested", tone: "slate" },
  shared: { label: "Property shared", tone: "sky" },
  visited: { label: "Visit completed", tone: "iris" },
  negotiation: { label: "Negotiation", tone: "sun" },
  token: { label: "Token received", tone: "coral" },
  booked: { label: "Booking confirmed", tone: "coral" },
  closed: { label: "Deal closed", tone: "mint" },
  lost: { label: "Deal lost", tone: "rose" },
}

export const PROPERTY_STATUS: Record<string, Meta> = {
  available: { label: "Available", tone: "mint" },
  on_hold: { label: "On hold", tone: "sun" },
  negotiation: { label: "Under negotiation", tone: "coral" },
  sold: { label: "Sold", tone: "iris" },
  rented: { label: "Rented", tone: "iris" },
  inactive: { label: "Inactive", tone: "slate" },
  expired: { label: "Reconfirm", tone: "rose" },
}

export const VISIT_STATUS: Record<string, Meta> = {
  scheduled: { label: "Scheduled", tone: "sky" },
  confirmed: { label: "Confirmed", tone: "iris" },
  completed: { label: "Completed", tone: "mint" },
  cancelled: { label: "Cancelled", tone: "slate" },
  rescheduled: { label: "Rescheduled", tone: "sun" },
  no_show: { label: "Did not arrive", tone: "rose" },
}

export const PRIORITY: Record<string, Meta> = {
  hot: { label: "Hot", tone: "coral" },
  warm: { label: "Warm", tone: "sun" },
  cold: { label: "Cold", tone: "sky" },
}

export const SOURCES: Record<string, string> = {
  walk_in: "Walk in",
  referral: "Referral",
  property_portal: "Property portal",
  whatsapp: "WhatsApp",
  social_media: "Social media",
  website: "Website",
  hoarding: "Hoarding",
  channel_partner: "Channel partner",
  repeat_client: "Repeat client",
}

export const TRANSACTIONS: Record<string, string> = { sale: "Sale", rent: "Rent", lease: "Lease" }

export const FURNISHING: Record<string, string> = {
  any: "Any",
  unfurnished: "Unfurnished",
  semi_furnished: "Semi furnished",
  furnished: "Fully furnished",
}

export const MATCH_TIERS: Record<string, Meta> = {
  excellent: { label: "Excellent", tone: "mint" },
  good: { label: "Good", tone: "iris" },
  partial: { label: "Partial", tone: "sun" },
}

export const ZONES = ["Central", "West", "North", "East", "South"]

export function label(map: Record<string, Meta | string>, key: string | null | undefined) {
  if (!key) return ""
  const entry = map[key]
  if (!entry) return key.replaceAll("_", " ")
  return typeof entry === "string" ? entry : entry.label
}
