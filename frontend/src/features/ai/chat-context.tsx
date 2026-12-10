"use client"

import { createContext, useContext } from "react"

/** Lets cards inside a reply send the next message, and know whether they are still the latest thing on screen. */
export const ChatContext = createContext<{ send: (text: string) => void; busy: boolean; latest: boolean }>({ send: () => {}, busy: false, latest: false })
export const useChat = () => useContext(ChatContext)
