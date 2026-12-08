"use client"

import { AnimatePresence, motion } from "motion/react"
import { ChevronLeft, ChevronRight, Images, Play, X } from "lucide-react"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Card, CardHeader } from "@/components/ui/card"
import { creditFor } from "@/lib/photo-credits"
import { isVideo } from "@/lib/validate"

/** Thumbnail strip that opens a full screen viewer with keyboard and swipe friendly controls. */
export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (images.length === 0) return null

  return (
    <Card>
      <CardHeader title="Photos and videos" hint={describeMedia(images)} icon={<Images className="h-4 w-4" />} />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {images.map((src, i) => (
          <motion.button
            key={src + i}
            type="button"
            onClick={() => setOpen(i)}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.04 }}
            className={`group relative overflow-hidden rounded-2xl bg-iris-50 ring-1 ring-line/60 ${i === 0 ? "col-span-2 row-span-2 aspect-[4/3] sm:aspect-auto" : "aspect-[4/3]"}`}
          >
            {isVideo(src) ? (
              <>
                <video src={`${src}#t=0.5`} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 grid place-items-center"><span className="grid h-11 w-11 place-items-center rounded-full bg-ink/60 text-white backdrop-blur"><Play className="h-5 w-5 fill-current" /></span></span>
              </>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={`${title}, photo ${i + 1}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            )}
          </motion.button>
        ))}
      </div>
      <Lightbox images={images} title={title} index={open} onChange={setOpen} />
    </Card>
  )
}

function Lightbox({ images, title, index, onChange }: { images: string[]; title: string; index: number | null; onChange: (i: number | null) => void }) {
  const total = images.length
  const step = (by: number) => index !== null && onChange((index + by + total) % total)

  useEffect(() => {
    if (index === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onChange(null)
      if (e.key === "ArrowRight") onChange((index + 1) % total)
      if (e.key === "ArrowLeft") onChange((index - 1 + total) % total)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, total, onChange])

  if (typeof document === "undefined") return null
  const credit = index !== null ? creditFor(images[index]) : null

  return createPortal(
    <AnimatePresence>
      {index !== null && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col bg-ink/90 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => onChange(null)}>
          <div className="flex items-center justify-between p-4 text-white">
            <p className="text-sm font-medium">{title} <span className="text-white/50">· {index + 1} of {total}</span></p>
            <button type="button" aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X className="h-5 w-5" /></button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-4" onClick={(e) => e.stopPropagation()}>
            <AnimatePresence mode="wait">
              {isVideo(images[index]) ? (
                <motion.video key={images[index]} src={images[index]} controls autoPlay playsInline initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="max-h-[78dvh] max-w-full rounded-2xl bg-black shadow-2xl" />
              ) : (
              <motion.img
                key={images[index]}
                src={images[index]}
                alt={`${title}, photo ${index + 1}`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.25 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 60) step(info.offset.x < 0 ? 1 : -1) }}
                className="max-h-[78dvh] max-w-full rounded-2xl object-contain shadow-2xl"
              />
              )}
            </AnimatePresence>
            {total > 1 && (
              <>
                <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className="absolute left-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" aria-label="Next photo" onClick={() => step(1)} className="absolute right-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronRight className="h-5 w-5" /></button>
              </>
            )}
          </div>
          {credit && <p className="pb-4 text-center text-[11px] text-white/50" onClick={(e) => e.stopPropagation()}>Photo by {credit.artist}, <a href={credit.page} target="_blank" rel="noreferrer" className="underline">{credit.license}</a>, via Wikimedia Commons</p>}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function describeMedia(images: string[]) {
  const videos = images.filter(isVideo).length
  const photos = images.length - videos
  return [photos && `${photos} ${photos === 1 ? "photo" : "photos"}`, videos && `${videos} ${videos === 1 ? "video" : "videos"}`].filter(Boolean).join(" and ") + " of this listing"
}
