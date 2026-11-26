"use client"

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AXIS, GRID } from "./theme"
import { ChartFrame, ChartTooltip, Legend, type SeriesDef } from "./parts"

type Props = {
  data: Record<string, number | string>[]
  x: string
  series: SeriesDef[]
  height?: number
  format?: (value: number) => string
  horizontal?: boolean
}

export function GroupedBars({ data, x, series, height = 260, format, horizontal }: Props) {
  return (
    <div className="space-y-3">
      <Legend series={series} />
      <ChartFrame height={height}>
        <ResponsiveContainer>
          <BarChart
            data={data}
            layout={horizontal ? "vertical" : "horizontal"}
            margin={{ top: 8, right: 8, left: horizontal ? 8 : -16, bottom: 0 }}
            barGap={2}
            barCategoryGap="22%"
          >
            <CartesianGrid {...GRID} vertical={horizontal} horizontal={!horizontal} />
            {horizontal ? (
              <>
                <XAxis type="number" {...AXIS} allowDecimals={false} tickFormatter={format} />
                <YAxis type="category" dataKey={x} {...AXIS} width={110} />
              </>
            ) : (
              <>
                <XAxis dataKey={x} {...AXIS} interval={0} tick={{ ...AXIS.tick, fontSize: 10 }} />
                <YAxis {...AXIS} allowDecimals={false} tickFormatter={format} />
              </>
            )}
            <Tooltip cursor={{ fill: "rgba(91,76,240,0.06)", radius: 8 }} content={<ChartTooltip format={format} />} />
            {series.map((s, index) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                maxBarSize={22}
                animationDuration={900}
                animationBegin={index * 120}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  )
}
