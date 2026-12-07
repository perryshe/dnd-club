import { prisma } from "@/lib/prisma"

export type HeroSessionStar = {
  /** ISO-дата сессии из летописи. */
  date: string
  participated: boolean
  /** К этой сессии есть отчёт героя: +0,5 звезды. */
  reported: boolean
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
  /** Герои, у которых есть отчёт по этой сессии. */
  reporters: Set<string>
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
    select: { id: true, date: true, attendance: { select: { characterId: true } } },
  })

  // Отчёты привязаны к записи летописи. Старые отчёты без связи считаем по дате.
  const reports = await prisma.sessionReport.findMany({
    where: { campaignId },
    select: { gameSessionId: true, sessionDate: true, characterId: true },
  })
  const day = (value: Date) => value.toISOString().slice(0, 10)

  return statuses.map((status) => ({
    date: status.date,
    participants: new Set(status.attendance.map((entry) => entry.characterId)),
    reporters: new Set(
      reports
        .filter(
          (report) =>
            report.gameSessionId === status.id ||
            (!report.gameSessionId && day(report.sessionDate) === day(status.date)),
        )
        .map((report) => report.characterId),
    ),
  }))
}

/**
 * Пять звёзд: участие в последних пяти сессиях кампании + по 0,5 за отчёт.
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
      reported: session.reporters.has(character.id),
      active: participated && activityAt !== null && activityAt >= session.date.getTime(),
    }
  })

  const attended = stars.filter((star) => star.participated).length
  const reported = stars.filter((star) => star.reported).length
  const filled = Math.min(5, attended + reported * 0.5)

  return { stars, filled, active }
}
