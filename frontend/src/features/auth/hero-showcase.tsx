"use client"

import { motion } from "motion/react"
import { CalendarCheck, Mic, Sparkles, TrendingUp } from "lucide-react"

const float = (delay: number) => ({
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: [0, -8, 0] },
  transition: { opacity: { delay, duration: 0.6 }, y: { delay, duration: 6, repeat: Infinity, ease: "easeInOut" as const } },
})

/** Decorative preview cards on the sign in screen. */
export function HeroShowcase() {
  return (
    <div className="relative h-[260px]">
      <motion.div {...float(0.3)} className="glass absolute top-4 left-0 w-[290px] rounded-3xl p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-mint-500 text-white"><Sparkles className="h-5 w-5" /></span>
          <div>
            <p className="text-[13px] font-semibold">96% match found</p>
            <p className="text-xs text-muted">3 BHK in Gotri for Kunal Shah</p>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/5">
          <motion.div initial={{ width: 0 }} animate={{ width: "96%" }} transition={{ delay: 0.9, duration: 1.4 }} className="h-full rounded-full bg-gradient-to-r from-mint-500 to-iris-500" />
        </div>
      </motion.div>

      <motion.div {...float(0.55)} className="glass absolute top-0 left-[330px] w-[230px] rounded-3xl p-4">
        <p className="text-xs text-muted">Brokerage this quarter</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">₹18.4 L</p>
        <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-mint-600"><TrendingUp className="h-3.5 w-3.5" /> 22% above last quarter</p>
      </motion.div>

      <motion.div {...float(0.8)} className="glass absolute top-[130px] left-[60px] w-[320px] rounded-3xl p-4">
        <div className="flex items-center gap-3">
          <span className="relative grid h-10 w-10 place-items-center rounded-full bg-ink text-white">
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-iris-400" />
            <Mic className="relative h-4 w-4" />
          </span>
          <p className="text-[13px] font-medium">કયા વિસ્તારમાં સૌથી વધુ બાયર્સ છે?</p>
        </div>
        <p className="mt-2 pl-[52px] text-xs text-muted">Fatehgunj leads with 15 active requirements.</p>
      </motion.div>

      <motion.div {...float(1.05)} className="glass absolute top-[150px] left-[410px] w-[200px] rounded-3xl p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-coral-500 text-white"><CalendarCheck className="h-4 w-4" /></span>
        <p className="mt-2 text-[13px] font-semibold">6 visits today</p>
        <p className="text-xs text-muted">2 confirmed this morning</p>
      </motion.div>
    </div>
  )
}
