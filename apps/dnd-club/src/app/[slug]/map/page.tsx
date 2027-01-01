import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import CampaignMap from "@/components/campaign-map"
import { getCampaignMapEvents, getCampaignMapImages } from "@/lib/campaign-map-events"

/** Интерактивная карта конкретной вылазки/кампании. */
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
  if (!campaign || campaign.kind !== "oneshot") notFound()

  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "sadmin"
  const isAuthor = session?.user?.id === campaign.createdById
  if (campaign.status !== "approved" && !isAdmin && !isAuthor) notFound()

  const [events, mapImages] = await Promise.all([
    getCampaignMapEvents(campaign.id, campaign.slug),
    getCampaignMapImages(campaign.id),
  ])

  return (
    <div className="min-h-screen text-white">
      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="mb-4">
          <Link
            href={`/${campaign.slug}`}
            className="inline-flex items-center gap-2 font-mono text-sm text-amber-600/80 transition hover:text-amber-300"
          >
            <ArrowLeft size={16} />
            ← К кампании «{campaign.name}»
          </Link>
        </div>
        <CampaignMap
          storageKey={campaign.slug}
          title={campaign.name}
          subtitle="Карта кампании D&D 5e"
          events={events}
          mapImages={mapImages}
        />
      </div>
    </div>
  )
}
