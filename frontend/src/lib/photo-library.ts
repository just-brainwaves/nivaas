import library from "./photo-library.json"

type Library = { kinds: Record<string, string[]>; credits: Record<string, { artist: string; license: string; page: string }> }
const lib = library as Library

const KIND: Record<string, string> = {
  "Residential Apartment": "apartment", "Builder Floor": "apartment", "Independent House": "house", "Villa / Bungalow": "villa",
  "Residential Plot": "land", "Agricultural Land": "land", "Commercial Shop": "shop", "Office Space": "office",
  "Showroom": "showroom", "Commercial Building": "office", "Industrial Property": "industrial",
}

const INSIDE: Record<string, string[]> = {
  apartment: ["living", "bedroom", "kitchen", "bathroom"], house: ["living", "bedroom", "kitchen"], villa: ["living", "bedroom", "kitchen", "bathroom"],
  office: ["office_interior", "office_interior"], shop: ["showroom"], showroom: ["showroom"], industrial: ["industrial"], land: ["land"],
}

/** A ready made set for a property type: one fitting exterior followed by a few rooms. */
export function samplePhotos(category: string | undefined, seed: number): string[] {
  const kind = KIND[category ?? ""] ?? "apartment"
  const pick = (pool: string[] | undefined, offset: number) => {
    if (!pool?.length) return undefined
    const mixed = (Math.imul(seed, 2654435761 | 0) + Math.imul(offset, 40503)) >>> 0
    return pool[(mixed >>> 7) % pool.length]
  }
  const chosen = [pick(lib.kinds[kind] ?? lib.kinds.apartment, 0), ...INSIDE[kind].map((room, i) => pick(lib.kinds[room], i + 1))]
  return [...new Set(chosen.filter((p): p is string => Boolean(p)))]
}

export function creditFor(src: string) {
  return lib.credits[src] ?? null
}
