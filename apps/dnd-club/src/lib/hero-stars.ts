import { prisma } from "@/lib/prisma"

export type HeroSessionStar = {
  /** ISO-дата сессии из отчётов (летопись). */
  date: string
  participated: boolean
  /** Характеристики менялись после этой сессии. */
  active: boolean
}

export type HeroStarInfo = {
  /** До 5 последних сессий кампании, новые сначала. */
  stars: HeroSessionStar[]
  filled: number
  active: boolean
}

type StarCharacter = {
  id: string
  statsChangedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

export type CampaignSession = {
  date: Date
  participants: Set<string>
}

/** Активность героя: характеристики героя когда-либо менялись. */
export function isHeroActive(character: StarCharacter): boolean {
  if (character.statsChangedAt) return true
  return character.updatedAt.getTime() - character.createdAt.getTime() > 60_000
}

/**
 * Последние проведённые сессии кампании из летописи, новые сначала.
 * Присутствие героев берётся из отметок в записи летописи.
 */
export async function getRecentSessions(campaignId: string, limit = 5): Promise<CampaignSession[]> {
  const statuses = await prisma.status.findMany({
    where: { campaignId, status: "done" },
    orderBy: { date: "desc" },
    take: limit,
    select: { date: true, attendance: { select: { characterId: true } } },
  })

  return statuses.map((status) => ({
    date: status.date,
    participants: new Set(status.attendance.map((entry) => entry.characterId)),
  }))
}

/**
 * Пять звёзд: участие в последних пяти сессиях кампании.
 * Звезда подсвечивается ярче, если после этой сессии у героя менялись характеристики.
 */
export function heroStarInfo(character: StarCharacter, sessions: CampaignSession[]): HeroStarInfo {
  const active = isHeroActive(character)
  const activityAt =
    character.statsChangedAt?.getTime() ?? (active ? character.updatedAt.getTime() : null)

  const stars = sessions.slice(0, 5).map((session) => {
    const participated = session.participants.has(character.id)
    return {
      date: session.date.toISOString(),
      participated,
      active: participated && activityAt !== null && activityAt >= session.date.getTime(),
    }
  })

  return { stars, filled: stars.filter((s) => s.participated).length, active }
}
