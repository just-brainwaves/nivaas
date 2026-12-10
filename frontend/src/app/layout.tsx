import type { Metadata, Viewport } from "next"
import { Instrument_Serif, Noto_Sans_Devanagari, Noto_Sans_Gujarati, Plus_Jakarta_Sans } from "next/font/google"
import { Providers } from "./providers"
import "./globals.css"

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" })
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif", display: "swap" })
const gujarati = Noto_Sans_Gujarati({ subsets: ["gujarati"], variable: "--font-gujarati", display: "swap" })
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", display: "swap" })

export const metadata: Metadata = {
  title: { default: "Nivaas", template: "%s · Nivaas" },
  description: "The operating system for a modern Vadodara real estate business",
  applicationName: "Nivaas",
}

export const viewport: Viewport = {
  themeColor: "#f6f5f2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const fonts = [jakarta.variable, serif.variable, gujarati.variable, devanagari.variable].join(" ")
  return (
    <html lang="en" className={fonts}>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
