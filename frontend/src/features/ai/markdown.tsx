import { Fragment, type ReactNode } from "react"

/** Small, safe markdown: headings, bullets, numbers, bold, italic, code and links. No HTML is ever injected. */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g
  let last = 0
  let i = 0
  for (const match of text.matchAll(pattern)) {
    const token = match[0]
    if (match.index! > last) out.push(text.slice(last, match.index))
    const k = `${key}-${i++}`
    if (token.startsWith("**")) out.push(<strong key={k} className="font-semibold text-ink">{token.slice(2, -2)}</strong>)
    else if (token.startsWith("`")) out.push(<code key={k} className="rounded bg-ink/5 px-1 py-0.5 text-[0.9em]">{token.slice(1, -1)}</code>)
    else if (token.startsWith("[")) {
      const [, label, href] = token.match(/\[([^\]]+)\]\(([^)]+)\)/) ?? []
      const safe = href?.startsWith("/") || href?.startsWith("https://")
      out.push(safe ? <a key={k} href={href} className="font-medium text-iris-600 underline underline-offset-2">{label}</a> : label)
    } else out.push(<em key={k}>{token.slice(1, -1)}</em>)
    last = match.index! + token.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n")
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const Tag = list.ordered ? "ol" : "ul"
    blocks.push(
      <Tag key={`l${blocks.length}`} className={list.ordered ? "ml-5 list-decimal space-y-1" : "ml-1 space-y-1"}>
        {list.items.map((item, i) => (
          <li key={i} className={list!.ordered ? "pl-1" : "flex gap-2"}>
            {!list!.ordered && <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-iris-400" />}
            <span>{inline(item, `li${blocks.length}-${i}`)}</span>
          </li>
        ))}
      </Tag>,
    )
    list = null
  }
  lines.forEach((raw, index) => {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*•]\s+(.*)/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)/)
    if (bullet || numbered) {
      const ordered = Boolean(numbered)
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] } }
      list.items.push((bullet ?? numbered)![1])
      return
    }
    flush()
    if (!line.trim()) return
    const heading = line.match(/^#{1,4}\s+(.*)/)
    if (heading) blocks.push(<p key={index} className="pt-1 font-semibold text-ink">{inline(heading[1], `h${index}`)}</p>)
    else blocks.push(<p key={index}>{inline(line, `p${index}`)}</p>)
  })
  flush()
  return <div className="space-y-2 text-[15px] leading-relaxed text-ink-soft">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>
}
