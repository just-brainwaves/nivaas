"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/feedback"

export const HeatMap = dynamic(() => import("./heat-map"), { ssr: false, loading: () => <Skeleton className="h-[420px]" /> })
export type { HeatMetric } from "./heat-map"
