import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Scroll } from "lucide-react"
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

export default async function ShardsPage() {
  const session = await auth()
  const campaign = await prisma.campaign.findUnique({ where: { slug: "shards" } })
  if (!campaign) notFound()

  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "sadmin"
  const isApproved = !!session?.user && session.user.role !== "pending"
  const isOwner = session?.user?.id === campaign.createdById
  const hidden = hiddenSections(campaign.hiddenSections)
  const visible = (id: CampaignSectionId) => isSectionVisible(campaign.hiddenSections, id)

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

  const mediaItems: MediaSection[] = [
    ...(isApproved
      ? [{
          id: "rules",
          title: "Правила",
          icon: "[!]",
          count: rules.length,
          content: (
            <div className="font-mono">
              {isAdmin && <div className="mb-4"><RuleForm slug="shards" /></div>}
              {imageRules.length > 0 && (
                <>
                  <h3 className="text-xs tracking-widest text-cyan-300/90 uppercase mb-4">// Images //</h3>
                  <GalleryLightbox images={imageRules.map((r) => ({ id: r.id, url: r.url, caption: r.title }))} kind="rule" isAdmin={isAdmin} maxVisible={4} />
                </>
              )}
              {pdfRules.length > 0 && (
                <>
                  {imageRules.length > 0 && <div className="cyber-divider my-6" />}
                  <h3 className="text-xs tracking-widest text-cyan-300/90 uppercase mb-4">// PDF //</h3>
                  <PdfRuleList rules={pdfRules} isAdmin={isAdmin} />
                </>
              )}
              {rules.length === 0 && <p className="text-slate-400">// Система: правила не найдены, проверьте свой интерфейс</p>}
            </div>
          ),
        }]
      : []),
    {
      id: "maps",
      title: "Карты",
      icon: "[#]",
      count: maps.length,
      content: (
        <div className="font-mono">
          {isAdmin && <div className="mb-4"><MapForm slug="shards" /></div>}
          {maps.length === 0 ? (
            <p className="text-slate-400">// Система: карты не найдены, проверьте свой интерфейс</p>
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
      icon: "[@]",
      count: gallery.length,
      content: (
        <div>
          {isApproved && <div className="mb-4"><GalleryForm slug="shards" /></div>}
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
          <Link href="/" className="inline-flex items-center gap-2 text-cyan-700/70 hover:text-cyan-400 transition font-mono text-sm">
            <ArrowLeft size={16} />
            &lt;&lt; На главную
          </Link>
          <ReportsHub campaignId={campaign.id} accent="cyan" />
        </div>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-cyan-900/40 to-purple-900/60 rounded-xl border border-cyan-700/30 shadow-lg shadow-cyan-900/20">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-cyan-400">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-cyan-600/60 font-mono tracking-widest uppercase">// Company //</p>
              <h1 className="text-4xl font-black">
                <span className="bg-gradient-to-r from-cyan-300 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                  Shards of Night City
                </span>
              </h1>
              <p className="text-slate-500 text-sm mt-1 font-mono">Cyberpunk RED campaign</p>
            </div>
          </div>
          <SectionTabs hidden={hidden} accent="cyan" />
        </div>
        {(isAdmin || isOwner) && (
          <CampaignSectionsMenu campaignId={campaign.id} hidden={hidden} accent="purple" />
        )}
      </header>

      <SectionTabs hidden={hidden} accent="cyan" variant="mobile" />

      <main className="container mx-auto px-4 pb-16 space-y-20 md:pt-2">
        {/* === CHARACTERS === */}
        {visible("characters") && (
        <section id="characters">
          <div className="flex items-center justify-between mb-6">
            <h2 className="section-title-neon text-2xl flex items-center gap-3 font-mono">
              <span className="text-cyan-600/40">[#]</span>
              Персонажи
            </h2>
            {isApproved && (
              <Link href="/shards/characters/create" className="flex items-center gap-2 bg-gradient-to-r from-cyan-700 to-purple-800 hover:from-cyan-600 hover:to-purple-700 px-4 py-2 rounded-lg transition text-sm shadow-lg shadow-cyan-900/20 font-mono">
                [+ Создать]
              </Link>
            )}
          </div>
          <div className="cyber-divider mb-6" />
          {characters.length === 0 ? (
            <p className="text-slate-500 font-mono">// Система: персонажи не найдены, проверьте свой интерфейс</p>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {characters.map((char) => {
                const s = char.stats as Record<string, number>
                const star = heroStarInfo(char, latestParticipants)
                return (
                  <div key={char.id} className="bg-slate-900/80 backdrop-blur-sm rounded-xl p-6 border border-cyan-900/30 hover:border-cyan-600/40 transition-all duration-300 group hover:shadow-xl hover:shadow-cyan-900/10 card-glow-neon relative">
                    <Link href={`/shards/characters/${char.id}`} className="block">
                      <div className="flex items-center gap-3 mb-2">
                        {char.avatarUrl ? (
                          <img src={char.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover ring-2 ring-cyan-800/50" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-900/50 to-purple-900/50 flex items-center justify-center text-cyan-400 text-lg font-bold shrink-0 ring-2 ring-cyan-800/30">
                            {char.name[0]}
                          </div>
                        )}
                        <h3 className="text-xl font-bold text-cyan-100">{char.name}</h3>
                        <span className="ml-auto"><HeroStars stars={star.stars} active={star.active} /></span>
                      </div>
                      <div className="text-sm text-slate-600 font-mono mb-4">
                        {char.race} // {char.class} // Lv.{char.level}
                        {char.background && ` // ${char.background}`}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-mono">
                        <span className={char.hp >= char.maxHp ? "text-green-400" : char.hp <= char.maxHp * 0.3 ? "text-red-400" : "text-yellow-400"}>HP: {char.hp}/{char.maxHp}</span>
                        <span className="text-cyan-400">AC: {char.ac}</span>
                        <span className="text-slate-600">СИЛ:{s.str ?? 10} ЛВК:{s.dex ?? 10} ВЫН:{s.con ?? 10}</span>
                      </div>
                    </Link>
                    <HeroHoverPanel hero={char} accent="cyan" stars={star.stars} starActive={star.active} />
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

        {/* === RULES / MAPS / GALLERY — одной строкой === */}
        {mediaItems.length > 0 && <MediaSections items={mediaItems} accent="cyan" />}

        {/* === INTERACTIVE MAP === */}
        {visible("map") && (
        <section id="map">
          <Link
            href="/shards/map"
            className="group relative block overflow-hidden rounded-2xl border-2 border-cyan-800/50 bg-gradient-to-br from-[#122b33] via-slate-900 to-slate-950 p-6 font-mono transition hover:border-cyan-400/80 hover:shadow-xl hover:shadow-cyan-900/20"
          >
            <div className="pointer-events-none absolute -right-4 -top-6 select-none text-8xl opacity-10">[MAP]</div>
            <div className="relative flex items-start gap-4">
              <div className="rounded-xl border border-cyan-700/40 bg-cyan-900/40 p-3 text-2xl text-cyan-300">[#]</div>
              <div className="min-w-0">
                <p className="text-xs tracking-widest uppercase text-cyan-500/80">// Interactive Map //</p>
                <h2 className="text-xl font-black text-cyan-100">Интерактивная карта кампании</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Фишки-заметки, маршрут партии, поиск и ссылки на проведённые мероприятия. Зум и панорамирование работают и на телефоне.
                </p>
              </div>
              <span className="ml-auto self-center text-cyan-400 group-hover:translate-x-1 transition">→</span>
            </div>
          </Link>
        </section>
        )}

        {/* === GUIDE (перед летописью) === */}
        <Link
          href="/guide"
          className="group block relative overflow-hidden rounded-2xl border-2 border-cyan-800/40 bg-gradient-to-br from-cyan-950/40 via-slate-900 to-slate-950 p-6 transition hover:border-cyan-500/70 hover:shadow-xl hover:shadow-cyan-900/20 font-mono"
        >
          <div className="absolute -right-4 -top-6 text-8xl opacity-10 select-none pointer-events-none">📜</div>
          <div className="relative flex items-start gap-4">
            <div className="p-3 rounded-xl bg-cyan-900/40 border border-cyan-700/30 text-cyan-400">
              <Scroll size={26} />
            </div>
            <div className="min-w-0">
              <p className="text-xs tracking-widest uppercase text-cyan-600/80">// Свиток новичка</p>
              <h2 className="text-xl font-black text-cyan-200">Гайд: как играть</h2>
              <p className="text-sm text-slate-400 mt-1 font-sans">
                Какой кубик кидать, что прибавлять и что значат числа на листе. С мини-тренажёром.
              </p>
            </div>
            <span className="ml-auto self-center text-cyan-400 group-hover:translate-x-1 transition">→</span>
          </div>
        </Link>

        {/* === STATUSES (ЛЕТОПИСЬ) === */}
        {visible("statuses") && (
        <section id="statuses">
          <div className="flex items-center justify-between mb-6">
            <h2 className="section-title-neon text-2xl flex items-center gap-3 font-mono">
              <span className="text-cyan-600/40">[~]</span>
              Летопись
            </h2>
            {isAdmin && <StatusForm slug="shards" characters={characters.map((c) => ({ id: c.id, name: c.name }))} />}
          </div>
          <div className="cyber-divider mb-6" />
          {statuses.length === 0 ? (
            <p className="text-slate-500 font-mono">// Система: записи не найдены, проверьте свой интерфейс</p>
          ) : (
            <StatusTimeline
              statuses={statuses.map((s) => ({
                ...s,
                images: s.images as { id: string; url: string }[],
              }))}
              characters={characters.map((c) => ({ id: c.id, name: c.name }))}
              isAdmin={isAdmin}
              isApproved={isApproved}
              color="purple"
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