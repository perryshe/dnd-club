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
 * Последние сессии кампании (по одобренным отчётам), новые сначала.
 * Одна сессия = одна дата, участники собираются в набор.
 */
export async function getRecentSessions(campaignId: string, limit = 5): Promise<CampaignSession[]> {
  const reports = await prisma.sessionReport.findMany({
    where: { campaignId, status: "approved" },
    orderBy: { sessionDate: "desc" },
    select: { sessionDate: true, characterId: true },
  })

  const byDate = new Map<number, CampaignSession>()
  const order: number[] = []

  for (const report of reports) {
    const key = report.sessionDate.getTime()
    const existing = byDate.get(key)
    if (existing) {
      existing.participants.add(report.characterId)
      continue
    }
    if (order.length >= limit) continue
    order.push(key)
    byDate.set(key, { date: report.sessionDate, participants: new Set([report.characterId]) })
  }

  return order.map((key) => byDate.get(key)!).filter(Boolean)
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
