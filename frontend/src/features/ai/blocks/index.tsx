"use client"

import type { Block } from "../types"
import { ActionBlock, ListingDraftBlock } from "./action-blocks"
import { ChartBlock } from "./chart-block"
import { QuestionsBlock } from "./questions-block"
import { PeopleBlock, PropertiesBlock, PropertyBlock, RecordsBlock, StatsBlock, TableBlock } from "./data-blocks"

export function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "properties": return <PropertiesBlock block={block} />
    case "property": return <PropertyBlock block={block} />
    case "people": return <PeopleBlock block={block} />
    case "records": return <RecordsBlock block={block} />
    case "chart": return <ChartBlock block={block} />
    case "stats": return <StatsBlock block={block} />
    case "table": return <TableBlock block={block} />
    case "action": return <ActionBlock block={block} />
    case "questions": return <QuestionsBlock block={block} />
    case "listing_draft": return <ListingDraftBlock block={block} />
    default: return null
  }
}
