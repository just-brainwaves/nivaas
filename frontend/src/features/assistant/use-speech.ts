"use client"

import { useCallback, useRef, useState } from "react"
import { request } from "@/lib/api/client"
import { localeOf, type Lang } from "./types"

/**
 * Speaks replies aloud. Uses Sarvam text to speech when the server has it,
 * otherwise the browser's built in voices for gu-IN, hi-IN or en-IN.
 */
export function useSpeech(serverVoice: boolean) {
  const [muted, setMuted] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)

  const stop = useCallback(() => {
    audio.current?.pause()
    if (typeof window !== "undefined") window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [])

  const browserSpeak = useCallback((text: string, lang: Lang) => {
    const synth = window.speechSynthesis
    if (!synth) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = localeOf(lang)
    const voice = synth.getVoices().find((v) => v.lang === utterance.lang) ?? synth.getVoices().find((v) => v.lang.startsWith(lang))
    if (voice) utterance.voice = voice
    utterance.onend = () => setSpeaking(false)
    setSpeaking(true)
    synth.speak(utterance)
  }, [])

  const speak = useCallback(
    async (text: string, lang: Lang, force = false) => {
      if (muted && !force) return
      stop()
      if (serverVoice) {
        try {
          const result = await request<{ audio: string | null }>("/assistant/speak", { method: "POST", body: { text, lang } })
          if (result.audio) {
            const player = new Audio(`data:audio/wav;base64,${result.audio}`)
            audio.current = player
            player.onended = () => setSpeaking(false)
            setSpeaking(true)
            await player.play()
            return
          }
        } catch {
          /* fall through to the browser voice */
        }
      }
      browserSpeak(text, lang)
    },
    [muted, serverVoice, stop, browserSpeak],
  )

  return { speak, stop, speaking, muted, setMuted }
}
