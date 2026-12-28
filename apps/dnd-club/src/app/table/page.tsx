import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { getMainTable } from "@/lib/table"
import { getMasterTableState, listEnemyCatalog } from "@/lib/table-actions"
import TableClient from "./table-client"

export const metadata = {
  title: "Стол мастера — d21 Club",
}

export default async function MasterTablePage() {
  const session = await auth()
  if (session?.user?.role !== "sadmin") notFound()

  const table = await getMainTable()

  const [state, campaigns, enemies] = await Promise.all([
    getMasterTableState(table.id),
    prisma.campaign.findMany({
      where: { status: "approved" },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      include: {
        characters: {
          where: { isEnemy: false },
          orderBy: { name: "asc" },
          select: { id: true, name: true, class: true, level: true, avatarUrl: true, speed: true },
        },
      },
    }),
    listEnemyCatalog(),
  ])

  return (
    <TableClient
      table={state.table}
      tokens={state.tokens}
      marks={state.marks}
      messages={state.messages}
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
      enemies={enemies}
    />
  )
}
