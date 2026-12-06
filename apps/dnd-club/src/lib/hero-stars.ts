import { prisma } from "@/lib/prisma"

export type HeroStarInfo = {
  participated: boolean
  active: boolean
  count: number
}

type StarCharacter = {
  id: string
  statsChangedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Звезда активности: характеристики героя менялись после создания. */
export function isHeroActive(character: StarCharacter): boolean {
  if (character.statsChangedAt) return true
  return character.updatedAt.getTime() - character.createdAt.getTime() > 60_000
}

/** Персонажи, участвовавшие в крайней (самой свежей) одобренной сессии кампании. */
export async function getLatestSessionParticipants(campaignId: string): Promise<Set<string>> {
  const latest = await prisma.sessionReport.findFirst({
    where: { campaignId, status: "approved" },
    orderBy: { sessionDate: "desc" },
    select: { sessionDate: true },
  })
  if (!latest) return new Set()

  const rows = await prisma.sessionReport.findMany({
    where: { campaignId, status: "approved", sessionDate: latest.sessionDate },
    select: { characterId: true },
  })
  return new Set(rows.map((r) => r.characterId))
}

export function heroStarInfo(character: StarCharacter, participants: Set<string>): HeroStarInfo {
  const participated = participants.has(character.id)
  const active = isHeroActive(character)
  return { participated, active, count: Number(participated) + Number(active) }
}
