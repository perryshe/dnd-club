import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import ReportsHubClient from "./reports-hub-client"
import type { HubCampaign } from "./reports-hub-types"

/**
 * Компактная кнопка «Отчёты» в правом верхнем углу кампании.
 * Открывает всплывающий список отчётов, сгруппированный по кампаниям.
 * Отчёт читается как свиток; отправка и модерация работают прямо в попапе.
 */
export default async function ReportsHub({
  campaignId,
  accent = "amber",
}: {
  campaignId: string
  accent?: "amber" | "cyan"
}) {
  const session = await auth()
  const user = session?.user
  const isAdmin = user?.role === "admin" || user?.role === "sadmin"
  const isApproved = !!user && user.role !== "pending"

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { id: true, slug: true, name: true, kind: true, status: true, createdById: true },
  })
  if (!campaign) return null

  const canCreate =
    isApproved &&
    (campaign.kind !== "oneshot" ||
      campaign.status === "approved" ||
      isAdmin ||
      user?.id === campaign.createdById)

  const canWrite = canCreate && !!user?.id
  const viewerId = user?.id

  const [reports, characters, sessions] = await Promise.all([
    prisma.sessionReport.findMany({
      where: isAdmin
        ? {}
        : { OR: [{ status: "approved" }, ...(user?.id ? [{ authorId: user.id }] : [])] },
      orderBy: { createdAt: "desc" },
      include: {
        campaign: { select: { id: true, slug: true, name: true } },
        character: { select: { name: true } },
        author: { select: { name: true } },
        reviewedBy: { select: { name: true } },
        gameSession: { select: { title: true, date: true } },
      },
    }),
    canWrite && viewerId
      ? prisma.character.findMany({
          where: { campaignId: campaign.id, userId: viewerId, isEnemy: false },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    canCreate
      ? prisma.status.findMany({
          where: { campaignId: campaign.id, status: "done" },
          orderBy: { date: "desc" },
          select: { id: true, title: true, date: true },
        })
      : Promise.resolve([]),
  ])

  const groups = new Map<string, HubCampaign>()
  groups.set(campaign.id, {
    id: campaign.id,
    slug: campaign.slug,
    name: campaign.name,
    reports: [],
  })

  for (const report of reports) {
    let group = groups.get(report.campaign.id)
    if (!group) {
      group = {
        id: report.campaign.id,
        slug: report.campaign.slug,
        name: report.campaign.name,
        reports: [],
      }
      groups.set(report.campaign.id, group)
    }
    group.reports.push({
      id: report.id,
      title: report.title,
      content: report.content ?? "",
      status: report.status,
      xpAwarded: report.xpAwarded,
      sessionDate: (report.gameSession?.date ?? report.sessionDate).toISOString(),
      createdAt: report.createdAt.toISOString(),
      characterName: report.character.name,
      authorName: report.author.name,
      reviewedByName: report.reviewedBy?.name ?? null,
      sessionTitle: report.gameSession?.title ?? null,
    })
  }

  const ordered = Array.from(groups.values()).sort((a, b) => {
    if (a.id === campaign.id) return -1
    if (b.id === campaign.id) return 1
    return a.name.localeCompare(b.name, "ru")
  })

  return (
    <ReportsHubClient
      campaignSlug={campaign.slug}
      groups={ordered}
      canCreate={canCreate}
      characters={characters}
      sessions={sessions.map((item) => ({
        id: item.id,
        title: item.title,
        date: item.date.toISOString(),
      }))}
      isAdmin={isAdmin}
      isSAdmin={user?.role === "sadmin"}
      total={reports.length}
      pending={reports.filter((report) => report.status === "pending").length}
      accent={accent}
    />
  )
}
