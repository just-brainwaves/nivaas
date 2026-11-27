import { useId } from "react"

export function LogoMark({ size = 36 }: { size?: number }) {
  // Each mark needs its own gradient id, or a hidden copy (like the desktop sidebar) leaves it blank
  const gid = `nv-g-${useId().replace(/:/g, "")}`
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b4cf0" />
          <stop offset="0.6" stopColor="#9b6cf7" />
          <stop offset="1" stopColor="#f47230" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${gid})`} />
      <path d="M11 29V18.5L20 11l9 7.5V29" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 29v-6a3.5 3.5 0 0 1 7 0v6" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-none">
        <p className="text-[17px] font-bold tracking-tight">Nivaas</p>
        <p className="mt-0.5 text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">Vadodara</p>
      </div>
    </div>
  )
}
