import Link from "next/link"
import { ArrowLeft, ScrollText } from "lucide-react"
import CampaignMap from "@/components/campaign-map"
import { KOROVAN_MAP_KEY } from "@/lib/campaign-map"
import { getCampaignMapEvents, getCampaignMapImages } from "@/lib/campaign-map-events"
import { prisma } from "@/lib/prisma"

export const metadata = {
  title: "Карта кампании «Пропавший корован» — d21 Club",
  description: "Интерактивная карта кампании D&D 5e с фишками-заметками, маршрутом и летописью.",
}

/**
 * Отдельная страница карты кампании «Пропавший корован».
 * Работает и без записи в БД: стартовый набор фишек и карта-пергамент встроены в модуль.
 * Если кампания найдена — подтягиваются её мероприятия из летописи и загруженные карты.
 */
export default async function CampaignMapPage() {
  let events: Awaited<ReturnType<typeof getCampaignMapEvents>> = []
  let mapImages: Awaited<ReturnType<typeof getCampaignMapImages>> = []
  let campaignSlug = ""
  let otherCampaigns: { slug: string; name: string }[] = []

  try {
    const campaign = await prisma.campaign.findFirst({
      where: {
        OR: [
          { name: { contains: "корован", mode: "insensitive" } },
          { slug: { contains: "korovan", mode: "insensitive" } },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, slug: true, name: true },
    })
    if (campaign) {
      campaignSlug = campaign.slug
      ;[events, mapImages] = await Promise.all([
        getCampaignMapEvents(campaign.id, campaign.slug),
        getCampaignMapImages(campaign.id),
      ])
    }
    otherCampaigns = await prisma.campaign.findMany({
      where: {
        kind: "campaign",
        NOT: [
          { name: { contains: "корован", mode: "insensitive" } },
          { slug: { contains: "korovan", mode: "insensitive" } },
        ],
      },
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
      take: 20,
    })
  } catch {
    // Без БД карта всё равно открывается со стартовым набором фишек.
  }

  return (
    <div className="min-h-screen text-white">
      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href="/" className="inline-flex items-center gap-2 font-mono text-sm text-amber-600/80 transition hover:text-amber-300">
            <ArrowLeft size={16} />
            ← На главную
          </Link>
          {campaignSlug && (
            <Link
              href={`/${campaignSlug}`}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-700/50 bg-amber-950/40 px-3 py-1 text-xs text-amber-200 transition hover:border-amber-500"
            >
              <ScrollText size={14} />
              Страница кампании
            </Link>
          )}
        </div>

        <CampaignMap
          storageKey={KOROVAN_MAP_KEY}
          title="Пропавший корован"
          subtitle="Карта кампании D&D 5e"
          events={events}
          mapImages={mapImages}
        />

        {otherCampaigns.length > 0 && (
          <div className="mt-6 rounded-xl border border-amber-900/40 bg-slate-900/60 px-4 py-3 text-sm text-slate-300">
            <span className="mr-2 font-semibold text-amber-300">Карты других кампаний:</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              {otherCampaigns.map((item) => (
                <Link key={item.slug} href={`/${item.slug}/map`} className="text-amber-200/80 underline hover:text-amber-100">
                  🗺 {item.name}
                </Link>
              ))}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
