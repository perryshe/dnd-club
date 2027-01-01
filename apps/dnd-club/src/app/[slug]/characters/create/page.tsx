import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import CharacterForm from "@/components/character-form"
import { getCatalogAbilities, getCatalogClasses, getCatalogExtras, getCatalogItems, getCatalogRaces, getCatalogSpells } from "@/lib/catalog"

export default async function CreateOneShotCharacterPage({ params }: { params: { slug: string } }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const campaign = await prisma.campaign.findUnique({ where: { slug: params.slug } })
  if (!campaign || campaign.kind !== "oneshot") notFound()

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  const isAuthor = session.user.id === campaign.createdById
  if (session.user.role === "pending") redirect(`/${campaign.slug}`)
  if (campaign.status !== "approved" && !isAdmin && !isAuthor) redirect(`/${campaign.slug}`)

  const [catalogItems, catalogSpells, catalogAbilities, catalogRaces, catalogClasses] = await Promise.all([
    getCatalogItems(),
    getCatalogSpells(),
    getCatalogAbilities(),
    getCatalogRaces(),
    getCatalogClasses(),
  ])
  const extras = await getCatalogExtras()

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="container mx-auto px-4 py-8">
        <Link href={`/${campaign.slug}`} className="mb-6 inline-flex items-center gap-2 text-slate-400 transition hover:text-white">
          <ArrowLeft size={20} />
          К персонажам
        </Link>
        <h1 className="text-3xl font-bold">Создание персонажа</h1>
        <p className="mt-1 text-slate-400">{campaign.name}</p>
      </header>

      <main className="container mx-auto px-4 pb-16">
        <div className="max-w-4xl">
          <CharacterForm
            slug={campaign.slug}
            catalogItems={catalogItems}
            catalogSpells={catalogSpells}
            catalogAbilities={catalogAbilities}
            catalogRaces={catalogRaces}
            catalogClasses={catalogClasses}
            {...extras}
            inputClass="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-500 outline-none"
            btnClass="bg-amber-600"
            btnHoverClass="hover:bg-amber-700"
          />
        </div>
      </main>
    </div>
  )
}
