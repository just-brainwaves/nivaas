"use client"

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AXIS, GRID } from "./theme"
import { ChartFrame, ChartTooltip, Legend, type SeriesDef } from "./parts"

type Props = {
  data: Record<string, number | string>[]
  x: string
  series: SeriesDef[]
  height?: number
  format?: (value: number) => string
  xFormat?: (value: string) => string
  axisFormat?: (value: number) => string
}

export function AreaTrend({ data, x, series, height = 260, format, xFormat = (v) => v, axisFormat }: Props) {
  return (
    <div className="space-y-3">
      <Legend series={series} />
      <ChartFrame height={height}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <defs>
              {series.map((s) => (
                <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid {...GRID} />
            <XAxis dataKey={x} {...AXIS} tickFormatter={xFormat} minTickGap={12} />
            <YAxis {...AXIS} width={52} tickFormatter={axisFormat ?? format} allowDecimals={false} />
            <Tooltip
              cursor={{ stroke: "#ada0ff", strokeWidth: 1, strokeDasharray: "4 4" }}
              content={<ChartTooltip format={format} labelFormat={(l) => xFormat(String(l))} />}
            />
            {series.map((s, index) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                fill={`url(#fill-${s.key})`}
                activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
                animationDuration={1100}
                animationBegin={index * 120}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  )
}
