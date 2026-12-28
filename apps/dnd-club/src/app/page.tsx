import Link from "next/link"
import { Sword, ArrowRight, Users, Scroll } from "lucide-react"
import { ClubHeader } from "club-nav"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import OneShotSection from "@/components/oneshot-section"
import HeroHoverPanel from "@/components/hero-hover-card"
import HeroStars from "@/components/hero-stars"
import SummaryTable, { type SummaryCampaign, type SummaryHero } from "@/components/summary-table"
import { getRecentSessions, heroStarInfo } from "@/lib/hero-stars"

export default async function Home() {
  const session = await auth()

  const [recentHeroes, oneshots, playedOneShots, summaryCampaigns, summaryHeroes, reportStats, statusStats] = await Promise.all([
    prisma.character.findMany({
      where: { isEnemy: false },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { campaign: true, user: true },
    }),
    prisma.campaign.findMany({
      where: {
        kind: "oneshot",
        OR: [
          { status: "approved" },
          ...(session?.user?.id ? [{ createdById: session.user.id }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { characters: true } } },
    }),
    prisma.campaign.count({ where: { kind: "oneshot", status: "approved" } }),
    prisma.campaign.findMany({
      where: { status: "approved" },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      include: {
        createdBy: { select: { name: true } },
        _count: { select: { characters: true } },
      },
    }),
    prisma.character.findMany({
      where: { isEnemy: false, campaign: { status: "approved" } },
      orderBy: [{ campaignId: "asc" }, { name: "asc" }],
      include: {
        campaign: { select: { name: true, slug: true } },
        user: { select: { name: true, schoolNick: true } },
      },
    }),
    prisma.sessionReport.groupBy({
      by: ["campaignId"],
      where: { status: "approved" },
      _sum: { xpAwarded: true },
    }),
    prisma.status.groupBy({
      by: ["campaignId"],
      where: { status: "done" },
      _count: { _all: true },
      _max: { date: true },
    }),
  ])

  const sessionsByCampaign = new Map<string, Awaited<ReturnType<typeof getRecentSessions>>>()
  await Promise.all(
    summaryCampaigns.map(async (campaign) => {
      sessionsByCampaign.set(campaign.id, await getRecentSessions(campaign.id))
    })
  )

  // Последние герои могут быть из черновых кампаний — звёзды для них тоже нужны.
  await Promise.all(
    Array.from(new Set(recentHeroes.map((hero) => hero.campaignId)))
      .filter((campaignId) => !sessionsByCampaign.has(campaignId))
      .map(async (campaignId) => {
        sessionsByCampaign.set(campaignId, await getRecentSessions(campaignId))
      })
  )

  // XP берём из одобренных отчётов, а число сессий и дату последней — из летописи.
  const xpByCampaign = new Map<string, number>()
  for (const row of reportStats) {
    xpByCampaign.set(row.campaignId, row._sum.xpAwarded ?? 0)
  }

  const statusByCampaign = new Map<string, { sessions: number; lastSession: Date | null }>()
  for (const row of statusStats) {
    statusByCampaign.set(row.campaignId, {
      sessions: row._count._all,
      lastSession: row._max.date ?? null,
    })
  }

  const summaryHeroRows: SummaryHero[] = summaryHeroes.map((hero) => {
    const star = heroStarInfo(hero, sessionsByCampaign.get(hero.campaignId) ?? [])
    return {
      id: hero.id,
      name: hero.name,
      campaignName: hero.campaign.name,
      campaignSlug: hero.campaign.slug,
      href: `/${hero.campaign.slug}/characters/${hero.id}`,
      ownerName: hero.user?.name || hero.user?.schoolNick || "—",
      race: hero.race,
      charClass: hero.class,
      level: hero.level,
      hp: hero.hp,
      maxHp: hero.maxHp,
      ac: hero.ac,
      xp: hero.experiencePoints,
      gold: hero.gold,
      sessions: star.filled,
      active: star.active,
    }
  })

  const summaryCampaignRows: SummaryCampaign[] = summaryCampaigns.map((campaign) => {
    const stats = statusByCampaign.get(campaign.id)
    return {
      id: campaign.id,
      name: campaign.name,
      slug: campaign.slug,
      kind: campaign.kind,
      heroes: campaign._count.characters,
      sessions: stats?.sessions ?? 0,
      xp: xpByCampaign.get(campaign.id) ?? 0,
      createdBy: campaign.createdBy?.name || "—",
      lastSession: stats?.lastSession?.toISOString() ?? null,
    }
  })

  const canCreateOneShot = !!session?.user && session.user.role !== "pending"

  function HeroCard({ hero }: { hero: typeof recentHeroes[number] }) {
    const isDeadBand = hero.campaign.slug === "dead-band"
    const star = heroStarInfo(hero, sessionsByCampaign.get(hero.campaignId) ?? [])
    const hoverHero = {
      name: hero.name,
      avatarUrl: hero.avatarUrl,
      race: hero.race,
      class: hero.class,
      level: hero.level,
      background: hero.background,
      alignment: hero.alignment,
      experiencePoints: hero.experiencePoints,
      gold: hero.gold,
      hp: hero.hp,
      maxHp: hero.maxHp,
      tempHp: hero.tempHp,
      ac: hero.ac,
      speed: hero.speed,
      inspiration: hero.inspiration,
      stats: hero.stats,
      backstory: hero.backstory,
      notes: hero.notes,
    }
    return (
      <div className="relative">
      <Link
        href={`/${hero.campaign.slug}`}
        className={`group block rounded-xl border-2 p-4 transition ${
          isDeadBand
            ? "border-amber-700/60 bg-slate-900 hover:border-amber-400 hover:shadow-lg hover:shadow-amber-900/30"
            : "border-cyan-700/60 bg-slate-900 hover:border-cyan-400 hover:shadow-lg hover:shadow-cyan-900/30"
        }`}
      >
        <div className="flex items-center gap-4">
          {hero.avatarUrl ? (
            <img src={hero.avatarUrl} alt="" className={`w-14 h-14 rounded-full object-cover shrink-0 ring-2 ${
              isDeadBand ? "ring-amber-700/50" : "ring-cyan-700/50"
            }`} />
          ) : (
            <div className={`w-14 h-14 rounded-full flex items-center justify-center font-black text-lg shrink-0 ring-2 ${
              isDeadBand
                ? "bg-amber-900 text-amber-300 ring-amber-700/50"
                : "bg-cyan-900 text-cyan-300 ring-cyan-700/50"
            }`}>
              {hero.name.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-base font-bold text-white truncate">{hero.name}</div>
            <div className="text-sm text-slate-200 font-mono truncate">
              {hero.race} {hero.class} {hero.level}
            </div>
            <div className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider font-semibold ${
              isDeadBand
                ? "bg-amber-800/80 text-amber-100"
                : "bg-cyan-800/80 text-cyan-100"
            }`}>
              {hero.campaign.name}
            </div>
            <div className="mt-1">
              <HeroStars stars={star.stars} active={star.active} />
            </div>
          </div>
        </div>
      </Link>
      <HeroHoverPanel
        hero={hoverHero}
        accent={isDeadBand ? "amber" : "cyan"}
        stars={star.stars}
        starActive={star.active}
      />
      </div>
    )
  }

  const heroCards = recentHeroes.length > 0 ? (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {recentHeroes.map((hero) => (
        <HeroCard key={hero.id} hero={hero} />
      ))}
    </div>
  ) : null

  return (
    <main className="min-h-screen text-white scanlines">
      {/* Hero */}
      <div
        className="relative cyber-grid"
        style={{
          backgroundImage: "url('/images/Fon_prime.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/10 to-slate-950/55 pointer-events-none" />

        <ClubHeader
          club="d21"
          showExam={session?.user?.role === "sadmin"}
          rightContent={heroCards ? (
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-amber-400/60 bg-slate-950/80 text-amber-200 text-[10px] font-mono tracking-[0.25em] uppercase mb-4">
                <Users size={12} className="text-amber-300" />
                Последние герои
              </div>
              {heroCards}
            </div>
          ) : undefined}
        />

          {/* Campaign cards */}
          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto pb-12">
            {/* Dead Band — medieval */}
            <Link
              href="/dead-band"
              className="group relative block rounded-2xl overflow-hidden border border-amber-900/40 hover:border-amber-500/70 transition-all duration-500 hover:shadow-xl hover:shadow-amber-900/30"
              style={{ minHeight: "360px" }}
            >
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: "url('/images/Fon_TDB.jpg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/70 to-slate-900/40 pointer-events-none" />
              <div className="relative p-8 flex flex-col justify-between h-full min-h-[360px]">
                <div className="flex items-start gap-4 mb-4">
                  <div className="p-3 bg-gradient-to-br from-amber-900/60 to-red-900/60 rounded-xl border border-amber-700/30 shadow-lg shadow-amber-900/20">
                    <Sword className="text-amber-400" size={28} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-amber-300/90 font-mono tracking-widest uppercase text-left">Company</p>
                    <h3 className="text-2xl font-black text-left">
                      <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
                        The Dead Band
                      </span>
                    </h3>
                  </div>
                </div>
                <div>
                  <div className="w-12 h-0.5 bg-gradient-to-r from-amber-500 to-transparent mb-3" />
                  <p className="text-slate-200/90 leading-relaxed text-left text-sm">
                    Серия сюжетных ролевых событий в сеттинге Средиземья эпохи Второй Великой войны,
                    где отряд наёмников-попаданцев выполняет опасные задания.
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-amber-400 group-hover:gap-4 transition-all">
                    <span className="text-sm font-semibold">Войти в мир</span>
                    <ArrowRight size={16} />
                  </div>
                </div>
              </div>
            </Link>

            {/* Shards — cyberpunk */}
            <Link
              href="/shards"
              className="group relative block rounded-2xl overflow-hidden border border-purple-900/40 hover:border-cyan-500/70 transition-all duration-500 hover:shadow-xl hover:shadow-cyan-900/30"
              style={{ minHeight: "360px" }}
            >
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: "url('/images/Fon_SoNC.jpg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/70 to-slate-900/40 pointer-events-none" />
              <div className="relative p-8 flex flex-col justify-between h-full min-h-[360px]">
                <div className="flex items-start gap-4 mb-4">
                  <div className="p-3 bg-gradient-to-br from-cyan-900/40 to-purple-900/60 rounded-xl border border-cyan-700/30 shadow-lg shadow-cyan-900/20">
                    <svg className="text-cyan-400" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2L2 7l10 5 10-5-10-5z" />
                      <path d="M2 17l10 5 10-5" />
                      <path d="M2 12l10 5 10-5" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-2xl font-black text-left">
                      <span className="bg-gradient-to-r from-cyan-300 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                        {/* Shards of Night City  */}
                      </span>
                    </h3>
                    <p className="text-xs text-cyan-300/90 font-mono tracking-widest uppercase text-left">Company</p>
                  </div>
                </div>
                <div>
                  <div className="w-12 h-0.5 bg-gradient-to-r from-cyan-500 to-transparent mb-3" />
                  <p className="text-slate-200/90 leading-relaxed text-left text-sm">
                    Те, кто выкупает битые нейротреки, продаёт чужие воспоминания и иногда
                    собирает человека заново из осколков того, кем он был.
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-cyan-400 group-hover:gap-4 transition-all">
                    <span className="text-sm font-semibold">Войти в мир</span>
                    <ArrowRight size={16} />
                  </div>
                </div>
              </div>
            </Link>
          </div>

          {/* One-shots — в том же блоке, что и основные кампании */}
          <OneShotSection
            played={playedOneShots}
            canCreate={canCreateOneShot}
            items={oneshots.map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              description: c.description,
              status: c.status,
              characters: c._count.characters,
              imageUrl: c.imageUrl,
            }))}
          />

      </div>

      <SummaryTable heroes={summaryHeroRows} campaigns={summaryCampaignRows} />

      {/* Guide banner — отдельный блок, чтобы не лип к подвалу */}
      <section className="container mx-auto px-4 pt-12 pb-10 max-w-5xl">
        <Link
          href="/guide"
          className="group block relative overflow-hidden rounded-2xl border-2 border-amber-800/40 bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-950 p-5 sm:p-6 transition hover:border-amber-500/70 hover:shadow-xl hover:shadow-amber-900/20"
        >
          <div className="absolute -right-4 -top-6 text-8xl opacity-10 select-none pointer-events-none">📜</div>
          <div className="relative flex items-start gap-4">
            <div className="p-3 rounded-xl bg-amber-900/40 border border-amber-700/30 text-amber-400">
              <Scroll size={26} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-mono tracking-widest uppercase text-amber-300/90">Свиток новичка</p>
              <h2 className="text-xl font-black text-amber-100">Гайд: как играть</h2>
              <p className="text-sm text-slate-300 mt-1">
                Какой кубик кидать, что прибавлять и что значат числа на листе. С мини-тренажёром.
              </p>
            </div>
            <span className="ml-auto self-center text-amber-400 group-hover:translate-x-1 transition">→</span>
          </div>
        </Link>
      </section>

      {/* Divider */}
      <div className="container mx-auto px-4">
        <div className="medieval-divider max-w-2xl mx-auto" />
      </div>

      {/* Footer */}
      <footer className="container mx-auto px-4 py-16 text-center">
        <div className="max-w-xl mx-auto">
          <div className="flex items-center justify-center gap-4 mb-6">
            <span className="text-amber-500/30 text-xl">⚜</span>
            <h2 className="text-3xl font-black tracking-wide">
              <span className="bg-gradient-to-r from-amber-300 via-amber-500 to-orange-600 bg-clip-text text-transparent">
                d21
              </span>
              <span className="text-slate-600 mx-2">—</span>
              <span className="bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                меч, киберпанк
              </span>
              <span className="text-slate-600 mx-2">—</span>
              <span className="text-slate-300">команда</span>
            </h2>
            <span className="text-cyan-500/30 text-xl">◆</span>
          </div>
          <div className="text-slate-500 leading-relaxed text-base space-y-1 font-mono text-sm">
            <p>Мы собираемся нечасто,</p>
            <p>Но каждый раз — как малый бой.</p>
            <p>Сыграем партию? Прекрасно.</p>
            <p>Команда будет за спиной.</p>
          </div>
          <div className="mt-8 cyber-divider max-w-xs mx-auto opacity-50" />
        </div>
      </footer>
    </main>
  )
}
