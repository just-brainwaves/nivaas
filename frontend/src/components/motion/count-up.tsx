"use client"

import { animate, useMotionValue, useTransform, motion } from "motion/react"
import { useEffect } from "react"

export function CountUp({ value, format = (n) => Math.round(n).toLocaleString("en-IN"), className }: { value: number; format?: (n: number) => string; className?: string }) {
  const motionValue = useMotionValue(0)
  const text = useTransform(motionValue, (latest) => format(latest))

  useEffect(() => {
    const controls = animate(motionValue, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [value, motionValue])

  return <motion.span className={className}>{text}</motion.span>
}
