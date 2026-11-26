"use client"

import "leaflet/dist/leaflet.css"
import L from "leaflet"
import Link from "next/link"
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet"
import { inr } from "@/lib/format"
import { ATTRIBUTION, BASE_TILES, LABEL_TILES } from "@/lib/map/tiles"

export type MapPin = { id: number; code: string; title: string; lat: number; lng: number; price: number; transaction: string; bhk: number | null; locality: string; status: string }

const VADODARA: [number, number] = [22.3072, 73.1812]

function pinIcon(pin: MapPin) {
  const price = pin.transaction === "sale" ? inr(pin.price) : `${inr(pin.price)}/mo`
  const tone = pin.status === "available" ? "#5b4cf0" : pin.status === "negotiation" ? "#f47230" : "#c98700"
  return L.divIcon({
    className: "",
    iconSize: [0, 0],
    html: `<div style="transform:translate(-50%,-100%);display:inline-flex;align-items:center;gap:4px;white-space:nowrap;background:${tone};color:#fff;font:600 11px var(--font-jakarta),sans-serif;padding:4px 9px;border-radius:999px;box-shadow:0 6px 16px -6px ${tone};border:2px solid #fff">${price}</div>`,
  })
}

export default function PropertyMap({ pins, height = 560 }: { pins: MapPin[]; height?: number }) {
  return (
    <div style={{ height }} className="overflow-hidden rounded-[var(--radius-card)] ring-1 ring-white">
      <MapContainer center={VADODARA} zoom={12} scrollWheelZoom className="h-full w-full">
        <TileLayer attribution={ATTRIBUTION} url={BASE_TILES} />
        <TileLayer url={LABEL_TILES} />
        {pins.map((pin) => (
          <Marker key={pin.id} position={[pin.lat, pin.lng]} icon={pinIcon(pin)}>
            <Popup>
              <div className="min-w-44 font-sans">
                <p className="text-[13px] font-semibold">{pin.title}</p>
                <p className="text-xs text-gray-500">{pin.locality} · {pin.code}</p>
                <Link href={`/properties/${pin.id}`} className="mt-2 inline-block text-xs font-semibold text-[#5b4cf0]">Open listing</Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
