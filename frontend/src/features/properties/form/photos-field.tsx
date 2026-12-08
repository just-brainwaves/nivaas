"use client"

import { AnimatePresence, motion } from "motion/react"
import { Camera, ImagePlus, Link2, Loader2, Play, Trash2, Upload, Video, Wand2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { request } from "@/lib/api/client"
import { samplePhotos } from "@/lib/photo-library"
import { isVideo } from "@/lib/validate"

type Props = { value: string[]; onChange: (images: string[]) => void; category?: string }

const MAX_ITEMS = 30
const MAX_EDGE = 2400

/** Phone photos are often 5 to 10 MB. Shrink them on the device before upload; listings never need more. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.size < 1_500_000) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file // HEIC and others the browser cannot decode go up as they are
  }
}

/** Ordered photo and video list. The first item becomes the cover everywhere in the app. */
export function PhotosField({ value, onChange, category }: Props) {
  const [url, setUrl] = useState("")
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null)
  const latest = useRef(value)
  useEffect(() => { latest.current = value }, [value])
  const gallery = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const recorder = useRef<HTMLInputElement>(null)

  const add = () => {
    const clean = url.trim()
    if (!clean || value.includes(clean)) return
    if (!/^https?:\/\//i.test(clean)) return toast.error("Paste a full link starting with https://")
    onChange([...value, clean])
    setUrl("")
  }
  const makeCover = (src: string) => onChange([src, ...value.filter((v) => v !== src)])

  async function upload(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, MAX_ITEMS - latest.current.length)
    if (!files.length) return
    setUploading({ done: 0, total: files.length })
    let failed = 0
    for (const file of files) {
      try {
        const form = new FormData()
        form.append("file", await shrink(file), file.name)
        const res = await request<{ url: string }>("/media", { method: "POST", form })
        latest.current = [...latest.current, res.url]
        onChange(latest.current)
      } catch (error) {
        failed += 1
        toast.error(`${file.name}: ${(error as Error).message}`)
      }
      setUploading((u) => (u ? { ...u, done: u.done + 1 } : u))
    }
    setUploading(null)
    if (files.length - failed > 0) toast.success(`${files.length - failed} uploaded`)
    for (const input of [gallery, camera, recorder]) if (input.current) input.current.value = ""
  }

  const full = value.length >= MAX_ITEMS

  return (
    <div className="space-y-4">
      {value.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <AnimatePresence initial={false}>
            {value.map((src, i) => (
              <motion.li key={src} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-iris-50 ring-1 ring-line/60">
                {isVideo(src) ? (
                  <>
                    <video src={`${src}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    <span className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-ink/60 text-white"><Play className="h-3 w-3 fill-current" /></span>
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" className="h-full w-full object-cover" />
                )}
                {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-iris-600">Cover</span>}
                <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                  {i > 0 && <button type="button" onClick={() => makeCover(src)} className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink">Make cover</button>}
                  <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((v) => v !== src))} className="grid h-7 w-7 place-items-center rounded-lg bg-white/90 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </motion.li>
            ))}
            {uploading && Array.from({ length: uploading.total - uploading.done }).map((_, i) => (
              <li key={`up-${i}`} className="grid aspect-[4/3] place-items-center rounded-2xl bg-iris-50 ring-1 ring-iris-100"><Loader2 className="h-5 w-5 animate-spin text-iris-500" /></li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <button type="button" onClick={() => gallery.current?.click()} disabled={!!uploading}
          className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-iris-200 bg-white/50 px-4 py-8 text-center transition hover:border-iris-400 hover:bg-iris-50/50">
          {uploading ? <Loader2 className="h-7 w-7 animate-spin text-iris-400" /> : <ImagePlus className="h-7 w-7 text-iris-400" />}
          <p className="text-sm font-medium">{uploading ? `Uploading ${uploading.done + 1} of ${uploading.total}` : "Add photos and videos from your device"}</p>
          <p className="text-xs text-muted">JPG, PNG, HEIC up to 12 MB · MP4 or MOV videos up to 60 MB · first item becomes the cover</p>
        </button>
      )}

      <input ref={gallery} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => upload(e.target.files)} />
      <input ref={recorder} type="file" accept="video/*" capture="environment" hidden onChange={(e) => upload(e.target.files)} />

      <div className="flex flex-wrap gap-2">
        <Button type="button" icon={<Upload className="h-4 w-4" />} loading={!!uploading} disabled={full} onClick={() => gallery.current?.click()}>
          {uploading ? `Uploading ${uploading.done + 1} of ${uploading.total}` : "Upload from device"}
        </Button>
        <Button type="button" variant="secondary" icon={<Camera className="h-4 w-4" />} disabled={full || !!uploading} onClick={() => camera.current?.click()}>Take photo</Button>
        <Button type="button" variant="secondary" icon={<Video className="h-4 w-4" />} disabled={full || !!uploading} onClick={() => recorder.current?.click()}>Record video</Button>
        <Button type="button" variant="ghost" icon={<Wand2 className="h-4 w-4" />} disabled={full} onClick={() => onChange([...new Set([...value, ...samplePhotos(category, Date.now() % 997)])].slice(0, MAX_ITEMS))}>Sample photos</Button>
      </div>
      {full && <p className="text-xs text-muted">That is the limit of {MAX_ITEMS} items. Remove one to add another.</p>}

      <details className="text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Or paste a link instead</summary>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <Input leading={<Link2 className="h-4 w-4" />} placeholder="https://… photo or video link" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }} />
          </div>
          <Button type="button" variant="secondary" disabled={!url.trim() || full} onClick={add}>Add link</Button>
        </div>
      </details>
    </div>
  )
}
