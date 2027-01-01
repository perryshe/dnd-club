/**
 * Серверная подготовка данных для интерактивной карты:
 * проводившиеся мероприятия (летопись) и загруженные изображения карт.
 */
import { prisma } from "@/lib/prisma"
import type { MapEvent, MapImageOption } from "@/lib/campaign-map"

export async function getCampaignMapEvents(campaignId: string, slug: string): Promise<MapEvent[]> {
  const statuses = await prisma.status.findMany({
    where: { campaignId },
    orderBy: { date: "desc" },
    select: { id: true, title: true, date: true, essay: true, result: true, status: true },
  })
  return statuses.map((status) => ({
    id: status.id,
    title: status.title,
    date: status.date.toISOString().slice(0, 10),
    // Описание подтягивается из летописи автоматически при выборе мероприятия.
    description: (status.essay || status.result || "").slice(0, 1200),
    href: `/${slug}#status-${status.id}`,
    status: status.status,
  }))
}

export async function getCampaignMapImages(campaignId: string): Promise<MapImageOption[]> {
  const maps = await prisma.map.findMany({
    where: { campaignId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, url: true },
  })
  return maps.map((map) => ({ id: map.id, name: map.name, url: map.url }))
}
