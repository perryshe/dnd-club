import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { getMainTable } from "@/lib/table"
import TableClient from "./table-client"

export const metadata = {
  title: "Стол мастера — d21 Club",
}

export default async function MasterTablePage() {
  const session = await auth()
  if (session?.user?.role !== "sadmin") notFound()

  const table = await getMainTable()

  const [tokens, messages, campaigns] = await Promise.all([
    prisma.gameToken.findMany({
      where: { tableId: table.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.tableMessage.findMany({
      where: { tableId: table.id },
      orderBy: { createdAt: "asc" },
      take: 200,
    }),
    prisma.campaign.findMany({
      where: { status: "approved" },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      include: {
        characters: {
          orderBy: { name: "asc" },
          select: { id: true, name: true, class: true, level: true, avatarUrl: true, speed: true },
        },
      },
    }),
  ])

  return (
    <TableClient
      table={{
        id: table.id,
        campaignId: table.campaignId,
        mapUrl: table.mapUrl,
        mapScale: table.mapScale,
        mapX: table.mapX,
        mapY: table.mapY,
        cols: table.cols,
        rows: table.rows,
        cellSize: table.cellSize,
      }}
      tokens={tokens.map((token) => ({
        id: token.id,
        characterId: token.characterId,
        name: token.name,
        avatarUrl: token.avatarUrl,
        color: token.color,
        x: token.x,
        y: token.y,
        speed: token.speed,
        movedFeet: token.movedFeet,
        dashUsed: token.dashUsed,
        actionUsed: token.actionUsed,
        bonusUsed: token.bonusUsed,
        note: token.note,
      }))}
      messages={messages.map((message) => ({
        id: message.id,
        authorName: message.authorName,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      }))}
      campaigns={campaigns.map((campaign) => ({
        id: campaign.id,
        name: campaign.name,
        kind: campaign.kind,
        characters: campaign.characters.map((character) => ({
          id: character.id,
          name: character.name,
          className: character.class,
          level: character.level,
          avatarUrl: character.avatarUrl,
          speed: character.speed,
        })),
      }))}
    />
  )
}
