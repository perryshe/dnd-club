import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import CampaignMap from "@/components/campaign-map"
import {
  EMPTY_STARTER_PINS,
  STARTER_KOROVAN_PINS,
  campaignMapStorageKey,
} from "@/lib/campaign-map"
import { getCampaignMapEvents, getCampaignMapImages } from "@/lib/campaign-map-events"

/**
 * Интерактивная карта любой кампании или вылазки: /<slug>/map.
 * Работает для campaign (The dead Band, Shards of Night City и др.) и для oneshot.
 */
export default async function CampaignMapSlugPage({ params }: { params: { slug: string } }) {
  const session = await auth()
  const campaign = await prisma.campaign.findUnique({
    where: { slug: params.slug },
    select: {
      id: true,
      slug: true,
      name: true,
      kind: true,
      status: true,
      createdById: true,
    },
  })
  if (!campaign) notFound()

  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "sadmin"
  const isAuthor = session?.user?.id === campaign.createdById
  // Модерация статуса относится только к заявкам вылазок; постоянные кампании открыты всем.
  if (campaign.kind === "oneshot" && campaign.status !== "approved" && !isAdmin && !isAuthor) {
    notFound()
  }

  const [events, mapImages] = await Promise.all([
    getCampaignMapEvents(campaign.id, campaign.slug),
    getCampaignMapImages(campaign.id),
  ])

  const storageKey = campaignMapStorageKey(campaign.slug, campaign.name)
  const starterPins = storageKey === "progavshiy-korovan" ? STARTER_KOROVAN_PINS : EMPTY_STARTER_PINS

  return (
    <div className="min-h-screen text-white">
      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link
            href={`/${campaign.slug}`}
            className="inline-flex items-center gap-2 font-mono text-sm text-amber-600/80 transition hover:text-amber-300"
          >
            <ArrowLeft size={16} />
            ← К кампании «{campaign.name}»
          </Link>
          <Link
            href="/map"
            className="inline-flex items-center gap-2 rounded-lg border border-amber-700/50 bg-amber-950/40 px-3 py-1 text-xs text-amber-200 transition hover:border-amber-500"
          >
            🗺 Карта «Пропавший корован»
          </Link>
        </div>
        <CampaignMap
          storageKey={storageKey}
          title={campaign.name}
          subtitle="Карта кампании D&D 5e"
          starterPins={starterPins}
          events={events}
          mapImages={mapImages}
        />
      </div>
    </div>
  )
}
