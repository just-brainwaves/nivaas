"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { request } from "@/lib/api/client"

export const VOICE_LANGS = [
  { value: "en", short: "EN", label: "English", locale: "en-IN" },
  { value: "hi", short: "हि", label: "Hindi", locale: "hi-IN" },
  { value: "gu", short: "ગુ", label: "Gujarati", locale: "gu-IN" },
] as const

type Lang = (typeof VOICE_LANGS)[number]["value"]
const KEY = "nivaas.voice-lang"

type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

function browserRecognition(): (new () => Recognition) | undefined {
  if (typeof window === "undefined") return undefined
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/**
 * Speak instead of typing. Uses on device speech recognition where the
 * browser has it (Chrome, Android, Edge) and falls back to recording a clip
 * for the server to transcribe. Audio never leaves memory otherwise.
 */
export function useDictation(onText: (text: string) => void, onError: (message: string) => void) {
  const [listening, setListening] = useState(false)
  const [busy, setBusy] = useState(false)
  const [interim, setInterim] = useState("")
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = typeof window === "undefined" ? null : (localStorage.getItem(KEY) as Lang | null)
    return saved && VOICE_LANGS.some((l) => l.value === saved) ? saved : "en"
  })
  const rec = useRef<Recognition | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const handlers = useRef({ onText, onError })
  useEffect(() => { handlers.current = { onText, onError } })

  const setLang = (value: Lang) => {
    setLangState(value)
    localStorage.setItem(KEY, value)
  }

  const stop = useCallback(() => {
    rec.current?.stop()
    if (recorder.current?.state === "recording") recorder.current.stop()
  }, [])

  useEffect(() => () => {
    rec.current?.stop()
    recorder.current?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  const start = useCallback(async () => {
    const Ctor = browserRecognition()
    const locale = VOICE_LANGS.find((l) => l.value === lang)!.locale
    if (Ctor) {
      const r = new Ctor()
      r.lang = locale
      r.continuous = true
      r.interimResults = true
      r.onresult = (event) => {
        let live = ""
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]
          if (result.isFinal) handlers.current.onText(result[0].transcript.trim())
          else live += result[0].transcript
        }
        setInterim(live)
      }
      r.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return
        handlers.current.onError(e.error === "not-allowed" ? "Allow the microphone to use voice typing" : "Could not hear that clearly, try again")
      }
      r.onend = () => { setListening(false); setInterim(""); rec.current = null }
      rec.current = r
      try {
        r.start()
        setListening(true)
      } catch {
        handlers.current.onError("Voice typing could not start")
      }
      return
    }

    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks: BlobPart[] = []
      const mr = new MediaRecorder(media)
      mr.ondataavailable = (e) => chunks.push(e.data)
      mr.onstop = async () => {
        media.getTracks().forEach((t) => t.stop())
        setListening(false)
        recorder.current = null
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" })
        if (blob.size < 1200) return
        setBusy(true)
        try {
          const form = new FormData()
          form.append("audio", blob, "note.webm")
          form.append("lang", lang)
          const res = await request<{ text: string; error?: string }>("/voice/transcribe", { method: "POST", form })
          if (res.text) handlers.current.onText(res.text)
          else handlers.current.onError(res.error ?? "Did not catch anything, try again")
        } catch {
          handlers.current.onError("Voice typing needs a connection")
        } finally {
          setBusy(false)
        }
      }
      recorder.current = mr
      mr.start()
      setListening(true)
    } catch {
      handlers.current.onError("Microphone is unavailable on this device")
    }
  }, [lang])

  const supported = typeof window !== "undefined" && (!!browserRecognition() || !!navigator.mediaDevices?.getUserMedia)
  return { listening, busy, interim, lang, setLang, start, stop, supported }
}
