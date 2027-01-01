import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Trash2, Pencil, ArrowRightLeft, FileDown, Copy } from "lucide-react"
import { deleteCharacter, transferCharacter } from "@/lib/character-actions"
import { copyCharacterToCampaign } from "@/lib/oneshot-actions"
import MobileCharacterSheet from "@/components/character-sheet-mobile"
import HeroStars from "@/components/hero-stars"
import { getRecentSessions, heroStarInfo } from "@/lib/hero-stars"
import { getCatalogAbilities, getCatalogClasses, getCatalogExtras, getCatalogItems, getCatalogRaces, getCatalogSpells } from "@/lib/catalog"

export default async function CharacterSheet({
  characterId,
  accentColor = "red-500",
  accentBorder = "border-red-500/30",
}: {
  characterId: string
  accentColor?: string
  accentBorder?: string
}) {
  const session = await auth()
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true, user: true },
  })
  if (!character) notFound()

  const isSAdmin = session?.user?.role === "sadmin"
  const users = isSAdmin ? await prisma.user.findMany({ orderBy: { name: "asc" } }) : []

  const recentSessions = await getRecentSessions(character.campaignId)
  const heroStars = heroStarInfo(character, recentSessions)

  const headersList = await headers()
  const ua = headersList.get("user-agent") || ""
  const isMobile = /mobile|android|iphone|ipad|ipod|webos|blackberry|iemobile|opera mini/i.test(ua)
  const [catalogItems, catalogSpells, catalogAbilities, catalogRaces, catalogClasses] = await Promise.all([
    getCatalogItems(),
    getCatalogSpells(),
    getCatalogAbilities(),
    getCatalogRaces(),
    getCatalogClasses(),
  ])
  const extras = await getCatalogExtras()
  const isAdmin = !!session && (session.user.role === "admin" || session.user.role === "sadmin")
  const isOwner = session?.user?.id === character.userId

  if (isMobile) {
    return (
      <MobileCharacterSheet
        character={character}
        currentUserId={session?.user?.id}
        isOwner={isOwner}
        isAdmin={isAdmin}
        accentColor={accentColor}
        accentBorder={accentBorder}
        heroStars={heroStars}
        catalogItems={catalogItems}
        catalogSpells={catalogSpells}
        catalogAbilities={catalogAbilities}
        catalogRaces={catalogRaces}
        catalogClasses={catalogClasses}
        {...extras}
      />
    )
  }

  const canDelete = isAdmin || isOwner

  const canCopy = canDelete
  const copyTargets = canCopy
    ? await prisma.campaign.findMany({
        where: {
          id: { not: character.campaignId },
          OR: [{ kind: "campaign" }, { kind: "oneshot", status: "approved" }],
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, kind: true },
      })
    : []

  return (
    <>
      <header className="container mx-auto px-4 py-8">
        <Link
          href={`/${character.campaign.slug}`}
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition"
        >
          <ArrowLeft size={20} />
          К персонажам
        </Link>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {character.avatarUrl ? (
              <img src={character.avatarUrl} alt="" className="w-16 h-16 rounded-full object-cover bg-slate-700" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center text-slate-400 text-2xl font-bold shrink-0">
                {character.name[0]}
              </div>
            )}
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-4xl font-bold">{character.name}</h1>
                <HeroStars stars={heroStars.stars} active={heroStars.active} />
              </div>
            <p className="text-slate-400 text-lg">
              {character.race} {character.class} • Уровень {character.level}
              {character.background && ` • ${character.background}`}
              {character.alignment && ` • ${character.alignment}`}
            </p>
            {character.experiencePoints > 0 && (
              <p className="text-sm text-slate-500">Опыт: {character.experiencePoints}</p>
            )}
          </div>
        </div>
        {(canDelete || character.userId === session?.user?.id) && (
          <div className="flex items-center gap-3">
            <Link
              href="/guide"
              className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg transition"
            >
              Гайд
            </Link>
            <a
              href={`/api/characters/${character.id}/pdf`}
              download={`${character.name}.pdf`}
              className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-600 px-4 py-2 rounded-lg transition"
            >
              <FileDown size={18} />
              PDF
            </a>
            <Link
              href={`/${character.campaign.slug}/characters/${character.id}/edit`}
              className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 px-4 py-2 rounded-lg transition"
            >
              <Pencil size={18} />
              Редактировать
            </Link>
            {canDelete && (
              <form
                action={async () => {
                  "use server"
                  await deleteCharacter(character.id)
                }}
              >
                <button className="flex items-center gap-2 bg-red-800 hover:bg-red-700 px-4 py-2 rounded-lg transition">
                  <Trash2 size={18} />
                  Удалить
                </button>
              </form>
            )}
          </div>
        )}
      </div>
      {isSAdmin && (
        <div className="pt-4 border-t border-amber-600/30">
          <form
            action={transferCharacter.bind(null, character.id)}
            className="flex items-end gap-3 flex-wrap"
          >
            <div>
              <label className="block text-xs text-slate-400 mb-1">Передать персонажа</label>
              <select
                name="userId"
                defaultValue={character.userId}
                className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white min-w-[200px]"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.schoolNick || u.email})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 bg-amber-700 hover:bg-amber-600 px-4 py-2 rounded-lg transition text-sm"
            >
                <ArrowRightLeft size={16} />
              Передать
            </button>
          </form>
        </div>
      )}
      {canCopy && copyTargets.length > 0 && (
        <div className="mt-4 border-t border-slate-700/50 pt-4">
          <form
            action={copyCharacterToCampaign.bind(null, character.id)}
            className="flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Скопировать героя в кампанию
              </label>
              <select
                name="targetCampaignId"
                required
                defaultValue=""
                className="min-w-[220px] rounded-lg border border-slate-600 bg-slate-700 px-3 py-2 text-sm text-white"
              >
                <option value="" disabled>Выберите кампанию</option>
                {copyTargets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}{target.kind === "oneshot" ? " (вылазка)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-slate-600 px-4 py-2 text-sm transition hover:bg-slate-500"
            >
              <Copy size={16} />
              Скопировать
            </button>
          </form>
          <p className="mt-1 text-xs text-slate-500">
            Создастся отдельная копия героя, оригинал останется в этой кампании.
          </p>
        </div>
      )}
    </header>

      <main className="container mx-auto px-4 pb-16">
        <MobileCharacterSheet
          character={character}
          currentUserId={session?.user?.id}
          isOwner={isOwner}
          isAdmin={isAdmin}
          accentColor={accentColor}
          accentBorder={accentBorder}
          heroStars={heroStars}
          catalogItems={catalogItems}
          catalogSpells={catalogSpells}
          catalogAbilities={catalogAbilities}
          catalogRaces={catalogRaces}
          catalogClasses={catalogClasses}
          variant="desktop"
        />
      </main>
    </>
  )
}
