import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ScrollText, Scroll } from "lucide-react"
import DeleteCharacterButton from "@/components/delete-character-button"
import { StatusForm, StatusTimeline, MapForm, GalleryForm, RuleForm, PdfRuleList, CampaignSectionsMenu } from "@/components/campaign-admin"
import GalleryLightbox from "@/components/gallery-lightbox"
import MediaSections, { type MediaSection } from "@/components/media-sections"
import ReportsHub from "@/components/reports-hub"
import HeroHoverPanel from "@/components/hero-hover-card"
import HeroStars from "@/components/hero-stars"
import { getRecentSessions, heroStarInfo } from "@/lib/hero-stars"
import { hiddenSections, isSectionVisible, type CampaignSectionId } from "@/lib/campaign-sections"
import SectionTabs from "@/components/section-tabs"
import { updateOneShot, transferOneShot } from "@/lib/oneshot-actions"

export default async function OneShotPage({ params }: { params: { slug: string } }) {
  const session = await auth()
  const campaign = await prisma.campaign.findUnique({
    where: { slug: params.slug },
    include: { createdBy: { select: { name: true } } },
  })
  if (!campaign || campaign.kind !== "oneshot") notFound()

  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "sadmin"
  const isSAdmin = session?.user?.role === "sadmin"
  const isApproved = !!session?.user && session.user.role !== "pending"
  const isAuthor = session?.user?.id === campaign.createdById
  const canView = campaign.status === "approved" || isAdmin || isAuthor
  if (!canView) notFound()

  const hidden = hiddenSections(campaign.hiddenSections)
  const visible = (id: CampaignSectionId) => isSectionVisible(campaign.hiddenSections, id)

  const managers = isSAdmin
    ? await prisma.user.findMany({
        where: { role: { not: "pending" } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, schoolNick: true, role: true },
      })
    : []

  const [characters, maps, statuses, gallery, rules] = await Promise.all([
    prisma.character.findMany({
      where: { campaignId: campaign.id, isEnemy: false },
      orderBy: { createdAt: "desc" },
    }),
    prisma.map.findMany({
      where: { campaignId: campaign.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.status.findMany({
      where: { campaignId: campaign.id },
      orderBy: { date: "desc" },
      include: {
        images: { orderBy: { createdAt: "asc" } },
        attendance: { include: { character: { select: { id: true, name: true, avatarUrl: true } } } },
      },
    }),
    prisma.gallery.findMany({
      where: { campaignId: campaign.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.rule.findMany({
      where: { campaignId: campaign.id },
      orderBy: { createdAt: "desc" },
    }),
  ])

  const latestParticipants = await getRecentSessions(campaign.id)

  const imageRules = rules.filter((r) => r.type === "image")
  const pdfRules = rules.filter((r) => r.type === "pdf")
  const canCreateCharacter = isApproved && (campaign.status === "approved" || isAdmin || isAuthor)

  const mediaItems: MediaSection[] = [
    ...(isApproved
      ? [{
          id: "rules",
          title: "Правила",
          icon: "📜",
          count: rules.length,
          content: (
            <div>
              {isAdmin && <div className="mb-4"><RuleForm slug={campaign.slug} /></div>}
              {imageRules.length > 0 && (
                <>
                  <h3 className="mb-4 font-mono text-sm uppercase tracking-widest text-amber-300/90">Изображения</h3>
                  <GalleryLightbox images={imageRules.map((r) => ({ id: r.id, url: r.url, caption: r.title }))} kind="rule" isAdmin={isAdmin} maxVisible={4} />
                </>
              )}
              {pdfRules.length > 0 && (
                <>
                  {imageRules.length > 0 && <div className="medieval-divider my-6" />}
                  <h3 className="mb-4 font-mono text-sm uppercase tracking-widest text-amber-300/90">PDF</h3>
                  <PdfRuleList rules={pdfRules} isAdmin={isAdmin} />
                </>
              )}
              {rules.length === 0 && <p className="text-slate-400">Пока нет правил</p>}
            </div>
          ),
        }]
      : []),
    {
      id: "maps",
      title: "Карты",
      icon: "🗺",
      count: maps.length,
      content: (
        <div>
          {isAdmin && <div className="mb-4"><MapForm slug={campaign.slug} /></div>}
          {maps.length === 0 ? (
            <p className="text-slate-400">Пока нет карт</p>
          ) : (
            <GalleryLightbox
              images={maps.map((m) => ({ id: m.id, url: m.url, caption: m.name }))}
              kind="map"
              isAdmin={isAdmin}
              maxVisible={4}
            />
          )}
        </div>
      ),
    },
    {
      id: "gallery",
      title: "Галерея",
      icon: "🖼",
      count: gallery.length,
      content: (
        <div>
          {isApproved && <div className="mb-4"><GalleryForm slug={campaign.slug} /></div>}
          <GalleryLightbox
            images={gallery.map((g) => ({ id: g.id, url: g.url, caption: g.caption }))}
            kind="gallery"
            isAdmin={isApproved}
            maxVisible={4}
          />
        </div>
      ),
    },
  ].filter((item) => visible(item.id as CampaignSectionId))

  return (
    <div className="min-h-screen text-white">
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 pointer-events-none" />
        <div className="relative z-10">
          <header className="container mx-auto px-4 py-8">
            <div className="mb-6 flex items-start justify-between gap-3">
              <Link href="/" className="inline-flex items-center gap-2 font-mono text-sm text-amber-600/70 transition hover:text-amber-400">
                <ArrowLeft size={16} />
                ← На главную
              </Link>
              <ReportsHub campaignId={campaign.id} accent="amber" />
            </div>
            <div className="mb-4 flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <div className="rounded-xl border border-amber-700/30 bg-gradient-to-br from-amber-900 to-red-900 p-3">
                  <ScrollText size={36} className="text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-mono uppercase tracking-widest text-amber-600/60">Вылазка</p>
                  <h1 className="text-4xl font-black text-amber-100">{campaign.name}</h1>
                  {campaign.description && (
                    <p className="mt-1 max-w-2xl text-sm text-slate-400">{campaign.description}</p>
                  )}
                </div>
              </div>
              <SectionTabs hidden={hidden} accent="amber" />
            </div>
            {campaign.status !== "approved" && (
              <div className="inline-flex rounded-lg border border-yellow-700/50 bg-yellow-950/40 px-3 py-2 text-sm text-yellow-300">
                {campaign.status === "rejected"
                  ? "Заявка отклонена админом."
                  : "Заявка на модерации: видна только автору и админам."}
              </div>
            )}

            {campaign.imageUrl && (
              <img
                src={campaign.imageUrl}
                alt=""
                className="mt-4 max-h-64 w-full rounded-xl border border-amber-900/40 object-cover"
              />
            )}

            {(isAdmin || isAuthor) && (
              <details className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70">
                <summary className="cursor-pointer list-none p-3 text-sm text-amber-200 [&::-webkit-details-marker]:hidden">
                  ✎ Редактировать вылазку
                </summary>
                <form
                  action={updateOneShot.bind(null, campaign.id)}
                  className="space-y-3 border-t border-slate-700 p-4"
                >
                  <label className="block text-xs text-slate-400">
                    Название
                    <input
                      name="name"
                      required
                      minLength={2}
                      maxLength={80}
                      defaultValue={campaign.name}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </label>
                  <label className="block text-xs text-slate-400">
                    Описание
                    <textarea
                      name="description"
                      rows={3}
                      maxLength={1000}
                      defaultValue={campaign.description}
                      className="mt-1 w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </label>
                  <label className="block text-xs text-slate-400">
                    Картинка (jpg, png, webp)
                    <input
                      type="file"
                      name="image"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      className="mt-1 block w-full text-xs text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-amber-700 file:px-3 file:py-1.5 file:text-xs file:text-white hover:file:bg-amber-600"
                    />
                  </label>
                  <button className="rounded-lg bg-amber-700 px-4 py-2 text-sm transition hover:bg-amber-600">
                    Сохранить
                  </button>
                </form>
              </details>
            )}

            {(isAdmin || isAuthor) && (
              <CampaignSectionsMenu campaignId={campaign.id} hidden={hidden} />
            )}

            {isSAdmin && (
              <details className="mt-4 rounded-xl border border-purple-800/50 bg-slate-900/70">
                <summary className="cursor-pointer list-none p-3 text-sm text-purple-200 [&::-webkit-details-marker]:hidden">
                  ⇄ Передать управление
                </summary>
                <form
                  action={transferOneShot.bind(null, campaign.id)}
                  className="space-y-3 border-t border-slate-700 p-4"
                >
                  <p className="text-xs text-slate-400">
                    Сейчас управляет:{" "}
                    <span className="text-slate-200">{campaign.createdBy?.name || "—"}</span>
                  </p>
                  <label className="block text-xs text-slate-400">
                    Новый управляющий
                    <select
                      name="userId"
                      required
                      defaultValue={campaign.createdById ?? ""}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                    >
                      <option value="" disabled>
                        Выберите участника
                      </option>
                      {managers.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name}
                          {user.schoolNick ? ` (${user.schoolNick})` : ""} ·{" "}
                          {user.role === "sadmin"
                            ? "садмин"
                            : user.role === "admin"
                              ? "админ"
                              : "участник"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="rounded-lg bg-purple-700 px-4 py-2 text-sm transition hover:bg-purple-600">
                    Передать управление
                  </button>
                </form>
              </details>
            )}
          </header>

          <SectionTabs hidden={hidden} accent="amber" variant="mobile" />

          <main className="container mx-auto space-y-20 px-4 pb-16 md:pt-2">
            {visible("map") && (
            <section id="map">
              <Link
                href={`/${campaign.slug}/map`}
                className="group relative block overflow-hidden rounded-2xl border-2 border-amber-800/50 bg-gradient-to-br from-[#3b2c1d] via-slate-900 to-slate-950 p-6 transition hover:border-amber-400/80 hover:shadow-xl hover:shadow-amber-900/20"
              >
                <div className="pointer-events-none absolute -right-4 -top-6 select-none text-8xl opacity-10">🗺</div>
                <div className="relative flex items-start gap-4">
                  <div className="rounded-xl border border-amber-700/40 bg-amber-900/40 p-3 text-2xl text-amber-300">
                    🗺
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-mono uppercase tracking-widest text-amber-500/80">Пергамент приключений</p>
                    <h2 className="text-xl font-black text-amber-100">Интерактивная карта кампании</h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Фишки-заметки, маршрут партии, поиск и ссылки на проведённые мероприятия. Зум и панорамирование работают и на телефоне.
                    </p>
                  </div>
                  <span className="ml-auto self-center text-amber-400 transition group-hover:translate-x-1">→</span>
                </div>
              </Link>
            </section>
            )}

            {visible("characters") && (
            <section id="characters">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="section-title-medieval flex items-center gap-3 text-2xl">
                  <span className="text-xl text-amber-600/40">⚔</span>
                  Персонажи
                </h2>
                {canCreateCharacter && (
                  <Link
                    href={`/${campaign.slug}/characters/create`}
                    className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-700 to-amber-800 px-4 py-2 text-sm shadow-lg shadow-amber-900/20 transition hover:from-amber-600 hover:to-amber-700"
                  >
                    + Создать
                  </Link>
                )}
              </div>
              <div className="medieval-divider mb-6" />
              {characters.length === 0 ? (
                <p className="text-slate-500">Пока нет персонажей</p>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {characters.map((char) => {
                    const s = char.stats as Record<string, number>
                    const star = heroStarInfo(char, latestParticipants)
                    return (
                      <div key={char.id} className="card-glow-medieval group relative rounded-xl border border-amber-900/30 bg-slate-800 p-6 transition-all duration-300 hover:border-amber-700/50 hover:shadow-xl hover:shadow-amber-900/10">
                        <Link href={`/${campaign.slug}/characters/${char.id}`} className="block">
                          <div className="mb-2 flex items-center gap-3">
                            {char.avatarUrl ? (
                              <img src={char.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-amber-800/50" />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-900/50 to-red-900/50 text-lg font-bold text-amber-400 ring-2 ring-amber-800/30">
                                {char.name[0]}
                              </div>
                            )}
                            <h3 className="text-xl font-bold text-amber-100">{char.name}</h3>
                            <span className="ml-auto"><HeroStars stars={star.stars} active={star.active} /></span>
                          </div>
                          <div className="mb-4 text-sm text-slate-500">
                            {char.race} • {char.class} • Уровень {char.level}
                            {char.background && ` • ${char.background}`}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            <span className={char.hp >= char.maxHp ? "text-green-400" : char.hp <= char.maxHp * 0.3 ? "text-red-400" : "text-yellow-400"}>HP: {char.hp}/{char.maxHp}</span>
                            <span className="text-amber-400">КД: {char.ac}</span>
                            <span className="text-slate-500">СИЛ:{s.str ?? 10} ЛВК:{s.dex ?? 10} ВЫН:{s.con ?? 10}</span>
                          </div>
                        </Link>
                        <HeroHoverPanel hero={char} accent="amber" stars={star.stars} starActive={star.active} />
                        {(isAdmin || session?.user?.id === char.userId) && (
                          <DeleteCharacterButton characterId={char.id} />
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
            )}

            {mediaItems.length > 0 && <MediaSections items={mediaItems} />}

            <Link
              href="/guide"
              className="group relative block overflow-hidden rounded-2xl border-2 border-amber-800/40 bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-950 p-6 transition hover:border-amber-500/70 hover:shadow-xl hover:shadow-amber-900/20"
            >
              <div className="pointer-events-none absolute -right-4 -top-6 select-none text-8xl opacity-10">📜</div>
              <div className="relative flex items-start gap-4">
                <div className="rounded-xl border border-amber-700/30 bg-amber-900/40 p-3 text-amber-400">
                  <Scroll size={26} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-mono uppercase tracking-widest text-amber-600/80">Свиток новичка</p>
                  <h2 className="text-xl font-black text-amber-200">Гайд: как играть</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Какой кубик кидать, что прибавлять и что значат числа на листе. С мини-тренажёром.
                  </p>
                </div>
                <span className="ml-auto self-center text-amber-400 transition group-hover:translate-x-1">→</span>
              </div>
            </Link>

            {visible("statuses") && (
            <section id="statuses">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="section-title-medieval flex items-center gap-3 text-2xl">
                  <span className="text-xl text-amber-600/40">📖</span>
                  Летопись
                </h2>
                {isAdmin && (
                  <StatusForm
                    slug={campaign.slug}
                    characters={characters.map((c) => ({ id: c.id, name: c.name }))}
                  />
                )}
              </div>
              <div className="medieval-divider mb-6" />
              {statuses.length === 0 ? (
                <p className="text-slate-500">Пока нет записей</p>
              ) : (
                <StatusTimeline
                  statuses={statuses.map((s) => ({
                    ...s,
                    images: s.images as { id: string; url: string }[],
                  }))}
                  characters={characters.map((c) => ({ id: c.id, name: c.name }))}
                  isAdmin={isAdmin}
                  isApproved={isApproved}
                  color="amber"
                />
              )}
            </section>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
