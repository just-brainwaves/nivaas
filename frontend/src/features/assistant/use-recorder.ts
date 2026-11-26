"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { localeOf } from "./types"

type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

type Handlers = {
  /** Called with recorded audio when the server transcribes (Sarvam). */
  onAudio: (blob: Blob) => void
  /** Called with text when the browser transcribes on device. */
  onText: (text: string) => void
  onError: (message: string) => void
}

/**
 * Microphone capture with a live loudness level for the orb.
 * With server voice it records audio for Sarvam. Without it, it falls back
 * to the browser's speech recognition so voice still works during setup.
 * Audio stays in memory and is discarded after sending.
 */
export function useRecorder(serverVoice: boolean, lang: string, handlers: Handlers) {
  const [recording, setRecording] = useState(false)
  const [level, setLevel] = useState(0)
  const [interim, setInterim] = useState("")
  const stream = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const recognition = useRef<Recognition | null>(null)
  const frame = useRef<number>(0)
  const context = useRef<AudioContext | null>(null)
  const handlerRef = useRef(handlers)
  useEffect(() => {
    handlerRef.current = handlers
  })

  const cleanup = useCallback(() => {
    cancelAnimationFrame(frame.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    context.current?.close().catch(() => undefined)
    context.current = null
    setLevel(0)
    setRecording(false)
  }, [])

  useEffect(() => cleanup, [cleanup])

  const meter = (media: MediaStream) => {
    const ctx = new AudioContext()
    context.current = ctx
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    ctx.createMediaStreamSource(media).connect(analyser)
    const buffer = new Uint8Array(analyser.frequencyBinCount)
    const tick = () => {
      analyser.getByteFrequencyData(buffer)
      const avg = buffer.reduce((s, v) => s + v, 0) / buffer.length
      setLevel(Math.min(avg / 90, 1))
      frame.current = requestAnimationFrame(tick)
    }
    tick()
  }

  const start = useCallback(async () => {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = media
      meter(media)
      setRecording(true)
      setInterim("")

      const SpeechRecognition = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
        ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition

      if (!serverVoice && SpeechRecognition) {
        const rec = new SpeechRecognition()
        rec.lang = localeOf(lang === "auto" ? "en" : lang)
        rec.interimResults = true
        rec.continuous = false
        let finalText = ""
        rec.onresult = (event) => {
          const parts = Array.from(event.results)
          finalText = parts.map((r) => r[0].transcript).join(" ")
          setInterim(finalText)
        }
        rec.onerror = (event) => handlerRef.current.onError(event.error === "not-allowed" ? "Microphone permission was denied" : "Could not hear that clearly")
        rec.onend = () => {
          cleanup()
          if (finalText.trim()) handlerRef.current.onText(finalText.trim())
        }
        recognition.current = rec
        rec.start()
        return
      }

      const chunks: BlobPart[] = []
      const rec = new MediaRecorder(media)
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" })
        cleanup()
        if (blob.size > 1200) handlerRef.current.onAudio(blob)
      }
      recorder.current = rec
      rec.start()
    } catch {
      cleanup()
      handlerRef.current.onError("Microphone is unavailable. You can type instead.")
    }
  }, [serverVoice, lang, cleanup])

  const stop = useCallback(() => {
    recognition.current?.stop()
    recognition.current = null
    if (recorder.current?.state === "recording") recorder.current.stop()
    recorder.current = null
  }, [])

  return { recording, level, interim, start, stop }
}
