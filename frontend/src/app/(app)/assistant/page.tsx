import { Suspense } from "react"
import { ChatView } from "@/features/ai/chat-view"

export default function AssistantPage() {
  return <Suspense><ChatView /></Suspense>
}
