"use client"

import { motion, type HTMLMotionProps } from "motion/react"
import { forwardRef, type ReactNode } from "react"
import { cn } from "@/lib/cn"
import { Spinner } from "./spinner"

const variants = {
  primary:
    "text-white bg-[linear-gradient(135deg,var(--color-iris-500),#7c5cf5_55%,#9b6cf7)] shadow-[var(--shadow-glow)] hover:brightness-110",
  secondary: "glass text-ink hover:bg-white",
  soft: "bg-iris-50 text-iris-600 hover:bg-iris-100",
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink",
  danger: "bg-rose-50 text-rose-600 hover:bg-rose-100",
  success: "bg-mint-50 text-mint-600 hover:bg-mint-100",
}

const sizes = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-xl",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2.5 rounded-2xl",
  icon: "h-10 w-10 rounded-xl justify-center",
  iconSm: "h-8 w-8 rounded-lg justify-center",
}

type Props = Omit<HTMLMotionProps<"button">, "children"> & {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  loading?: boolean
  icon?: ReactNode
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, icon, children, className, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={{ scale: 0.96 }}
      whileHover={{ y: -1 }}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center font-semibold whitespace-nowrap transition-[background,filter,color,box-shadow] duration-200 select-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-iris-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        "disabled:pointer-events-none disabled:opacity-55",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon}
      {children}
    </motion.button>
  )
})
