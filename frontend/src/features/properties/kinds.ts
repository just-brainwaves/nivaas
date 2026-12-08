/**
 * What each type of property actually has. The listing form, the facts panel
 * and the cards all read from here, so agricultural land never asks for
 * bedrooms and a shop never asks for BHK.
 */

export type Kind = "apartment" | "house" | "plot" | "agri" | "unit" | "building" | "industrial"

export type SpecField =
  | "bhk" | "bathrooms" | "carpet_area" | "builtup_area" | "plot_area" | "floor" | "total_floors"
  | "parking" | "furnishing" | "construction" | "age_years" | "facing" | "lift" | "maintenance"

type KindSpec = { fields: SpecField[]; labels?: Partial<Record<SpecField, string>>; amenities: string[]; areaHint?: string }

const HOME_AMENITIES = ["Gym", "Clubhouse", "Swimming pool", "Garden", "Security", "Power backup", "Kids play area", "Lift", "CCTV", "Jogging track", "Gas pipeline", "Visitor parking"]
const WORK_AMENITIES = ["Security", "Power backup", "Lift", "CCTV", "Visitor parking", "Washroom", "Pantry", "Fire safety", "Main road facing", "Loading area"]
const LAND_AMENITIES = ["Boundary wall", "Corner plot", "Gated layout", "Water connection", "Electricity", "Main road facing", "Clear title", "NA approved"]
const FARM_AMENITIES = ["Borewell", "Canal water", "Electricity", "Fencing", "Farm house", "Road access", "Fruit trees", "Clear title"]
const INDUSTRIAL_AMENITIES = ["Three phase power", "Water connection", "Loading area", "Crane", "Security", "Fire safety", "Truck access", "GIDC approved"]

export const KINDS: Record<Kind, KindSpec> = {
  apartment: { fields: ["bhk", "bathrooms", "carpet_area", "builtup_area", "floor", "total_floors", "parking", "furnishing", "construction", "age_years", "facing", "lift", "maintenance"], amenities: HOME_AMENITIES },
  house: { fields: ["bhk", "bathrooms", "carpet_area", "builtup_area", "plot_area", "total_floors", "parking", "furnishing", "construction", "age_years", "facing", "maintenance"], labels: { total_floors: "Storeys" }, amenities: HOME_AMENITIES },
  plot: { fields: ["plot_area", "facing"], amenities: LAND_AMENITIES },
  agri: { fields: ["plot_area"], labels: { plot_area: "Land area (sq ft)" }, amenities: FARM_AMENITIES, areaHint: "1 acre is about 43,560 sq ft, 1 vigha in Gujarat is about 17,424 sq ft" },
  unit: { fields: ["bathrooms", "carpet_area", "builtup_area", "floor", "total_floors", "parking", "furnishing", "construction", "age_years", "facing", "lift", "maintenance"], labels: { bathrooms: "Washrooms" }, amenities: WORK_AMENITIES },
  building: { fields: ["bathrooms", "builtup_area", "plot_area", "total_floors", "parking", "construction", "age_years", "facing", "lift"], labels: { bathrooms: "Washrooms", total_floors: "Floors in building" }, amenities: WORK_AMENITIES },
  industrial: { fields: ["builtup_area", "plot_area", "parking", "construction", "age_years", "facing"], labels: { builtup_area: "Shed or built up area (sq ft)" }, amenities: INDUSTRIAL_AMENITIES },
}

const BASE_LABELS: Record<SpecField, string> = {
  bhk: "BHK", bathrooms: "Bathrooms", carpet_area: "Carpet area (sq ft)", builtup_area: "Built up area (sq ft)", plot_area: "Plot area (sq ft)",
  floor: "Floor", total_floors: "Total floors", parking: "Parking spots", furnishing: "Furnishing", construction: "Construction",
  age_years: "Age (years)", facing: "Facing", lift: "Lift", maintenance: "Maintenance (₹ per month)",
}

export function kindOf(category?: { name: string; group: string } | null): Kind {
  if (!category) return "apartment"
  const name = category.name.toLowerCase()
  if (category.group === "land") return name.includes("agri") || name.includes("farm") ? "agri" : "plot"
  if (category.group === "industrial") return "industrial"
  if (category.group === "commercial") return name.includes("building") ? "building" : "unit"
  return /house|villa|bungalow|row/.test(name) ? "house" : "apartment"
}

export const has = (kind: Kind, field: SpecField) => KINDS[kind].fields.includes(field)
export const labelFor = (kind: Kind, field: SpecField) => KINDS[kind].labels?.[field] ?? BASE_LABELS[field]
export const ALL_SPEC_FIELDS = Object.keys(BASE_LABELS) as SpecField[]
