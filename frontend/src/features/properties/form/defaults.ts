import type { Property } from "@/types/api"

export const AMENITIES = ["Gym", "Clubhouse", "Swimming pool", "Garden", "Security", "Power backup", "Kids play area", "Lift", "CCTV", "Jogging track", "Gas pipeline", "Visitor parking"]

export type PropertyDraft = {
  title: string
  description: string
  category_id: string
  transaction: string
  source: string
  owner_id: string
  bhk: string
  bathrooms: string
  carpet_area: string
  builtup_area: string
  plot_area: string
  floor: string
  total_floors: string
  furnishing: string
  parking: string
  lift: boolean
  amenities: string[]
  age_years: string
  construction: string
  facing: string
  asking_price: string
  expected_price: string
  floor_price: string
  rent: string
  deposit: string
  maintenance: string
  brokerage_terms: string
  locality_id: string
  society: string
  address: string
  pincode: string
  landmarks: string
  status: string
  images: string[]
}

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v))

export function toDraft(p?: Property): PropertyDraft {
  return {
    title: text(p?.title), description: text(p?.description), category_id: text(p?.category_id), transaction: p?.transaction ?? "sale",
    source: p?.source ?? "owner", owner_id: text(p?.owner_id), bhk: text(p?.bhk), bathrooms: text(p?.bathrooms),
    carpet_area: text(p?.carpet_area), builtup_area: text(p?.builtup_area), plot_area: text(p?.plot_area), floor: text(p?.floor),
    total_floors: text(p?.total_floors), furnishing: p?.furnishing ?? "unfurnished", parking: text(p?.parking ?? 0), lift: p?.lift ?? false,
    amenities: p?.amenities ?? [], age_years: text(p?.age_years), construction: p?.construction ?? "ready", facing: text(p?.facing),
    asking_price: text(p?.asking_price), expected_price: text(p?.expected_price), floor_price: text(p?.floor_price), rent: text(p?.rent),
    deposit: text(p?.deposit), maintenance: text(p?.maintenance), brokerage_terms: text(p?.brokerage_terms), locality_id: text(p?.locality_id),
    society: text(p?.society), address: text(p?.address), pincode: text(p?.pincode), landmarks: text(p?.landmarks), status: p?.status ?? "available",
    images: p?.images ?? [],
  }
}

const NUMERIC = ["bhk", "bathrooms", "carpet_area", "builtup_area", "plot_area", "floor", "total_floors", "parking", "age_years", "asking_price", "expected_price", "floor_price", "rent", "deposit", "maintenance", "category_id", "owner_id", "locality_id"]

export function toPayload(draft: PropertyDraft) {
  const payload: Record<string, unknown> = { ...draft }
  for (const key of NUMERIC) {
    const raw = draft[key as keyof PropertyDraft] as string
    payload[key] = raw === "" ? null : Number(raw)
  }
  payload.parking = payload.parking ?? 0
  payload.asking_price = payload.asking_price ?? 0
  return payload
}
