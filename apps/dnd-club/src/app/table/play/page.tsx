import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { canOpenTablePlay } from "@/lib/table-access"
import { getMainTable } from "@/lib/table"
import { getPlayTableState, getTableWaitlist } from "@/lib/table-actions"
import PlayClient from "./play-client"
import WaitlistClient from "./waitlist-client"

export const metadata = {
  title: "Стол героя — d21 Club",
}

export default async function TablePlayPage() {
  const session = await auth()
  if (!session?.user?.id || !canOpenTablePlay(session.user)) {
    return <WaitlistClient initial={await getTableWaitlist()} />
  }

  const table = await getMainTable()
  const [state, ownCharacters] = await Promise.all([
    getPlayTableState(table.id),
    prisma.character.findMany({
      where: { userId: session.user.id, isEnemy: false },
      select: { id: true },
    }),
  ])

  return (
    <PlayClient
      table={state.table}
      tokens={state.tokens}
      marks={state.marks}
      messages={state.messages}
      ownCharacterIds={ownCharacters.map((character) => character.id)}
      userId={session.user.id}
      isMaster={session.user.role === "sadmin"}
    />
  )
}
