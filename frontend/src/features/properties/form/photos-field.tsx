"use client"

import { AnimatePresence, motion } from "motion/react"
import { ImagePlus, Link2, Trash2, Wand2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { samplePhotos } from "@/lib/photo-library"

type Props = { value: string[]; onChange: (images: string[]) => void; category?: string }

/** Ordered photo list. The first photo becomes the cover everywhere in the app. */
export function PhotosField({ value, onChange, category }: Props) {
  const [url, setUrl] = useState("")
  const add = () => {
    const clean = url.trim()
    if (!clean || value.includes(clean)) return
    onChange([...value, clean])
    setUrl("")
  }
  const makeCover = (src: string) => onChange([src, ...value.filter((v) => v !== src)])

  return (
    <div className="space-y-4">
      {value.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <AnimatePresence initial={false}>
            {value.map((src, i) => (
              <motion.li key={src} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-iris-50 ring-1 ring-line/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-iris-600">Cover</span>}
                <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                  {i > 0 && <button type="button" onClick={() => makeCover(src)} className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink">Make cover</button>}
                  <button type="button" aria-label="Remove photo" onClick={() => onChange(value.filter((v) => v !== src))} className="grid h-7 w-7 place-items-center rounded-lg bg-white/90 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-white/50 px-4 py-8 text-center">
          <ImagePlus className="h-7 w-7 text-iris-400" />
          <p className="text-sm font-medium">No photos yet</p>
          <p className="text-xs text-muted">Paste photo links below or start with sample photos for this type of property.</p>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <Input leading={<Link2 className="h-4 w-4" />} placeholder="https://… photo link" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }} />
        </div>
        <Button type="button" variant="secondary" disabled={!url.trim()} onClick={add}>Add link</Button>
        <Button type="button" variant="ghost" icon={<Wand2 className="h-4 w-4" />} onClick={() => onChange([...new Set([...value, ...samplePhotos(category, Date.now() % 997)])])}>Sample photos</Button>
      </div>
    </div>
  )
}
