"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/feedback"

/** Leaflet touches window on import, so the map only loads in the browser. */
export const PropertyMap = dynamic(() => import("./property-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[560px] rounded-[var(--radius-card)]" />,
})

export type { MapPin } from "./property-map"
