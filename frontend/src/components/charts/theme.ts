/**
 * Chart palette, validated for colour vision deficiency on the light surface.
 * Slots are assigned by entity and never cycled: demand is always iris,
 * supply is always orange, received money is always aqua.
 */
export const SERIES = {
  iris: "#5b4cf0",
  orange: "#f47230",
  aqua: "#00b894",
  amber: "#f2a600",
  pink: "#ee7fac",
  blue: "#257de0",
} as const

export const ORDER = [SERIES.iris, SERIES.orange, SERIES.aqua, SERIES.amber, SERIES.pink, SERIES.blue]

/** Sequential iris ramp for magnitude, light to dark. */
export const RAMP = ["#ece9ff", "#d1c9ff", "#ada0ff", "#8a77fb", "#5b4cf0", "#3d2fb2"]

export const AXIS = {
  tick: { fill: "#7c7b88", fontSize: 11 },
  axisLine: false,
  tickLine: false,
} as const

export const GRID = { stroke: "#e8e6ef", strokeDasharray: "3 5", vertical: false } as const
