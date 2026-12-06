"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ExternalLink, Flame, RotateCcw, Search } from "lucide-react"

export type SummaryHero = {
  id: string
  name: string
  campaignName: string
  campaignSlug: string
  href: string
  ownerName: string
  race: string
  charClass: string
  level: number
  hp: number
  maxHp: number
  ac: number
  xp: number
  gold: number
  /** Участие в последних пяти сессиях кампании. */
  sessions: number
  /** Характеристики героя когда-либо менялись. */
  active: boolean
}

export type SummaryCampaign = {
  id: string
  name: string
  slug: string
  kind: string
  heroes: number
  sessions: number
  xp: number
  createdBy: string
  lastSession: string | null
}

type HeroFilters = {
  name: string
  campaign: string
  owner: string
  klass: string
  level: string
  hp: string
  ac: string
  xp: string
  gold: string
  renown: string
}

type CampaignFilters = {
  name: string
  kind: string
  heroes: string
  sessions: string
  xp: string
  author: string
  lastSession: string
}

const emptyHeroFilters: HeroFilters = {
  name: "",
  campaign: "",
  owner: "",
  klass: "",
  level: "",
  hp: "",
  ac: "",
  xp: "",
  gold: "",
  renown: "",
}

const emptyCampaignFilters: CampaignFilters = {
  name: "",
  kind: "",
  heroes: "",
  sessions: "",
  xp: "",
  author: "",
  lastSession: "",
}

const RANKS = [
  {
    min: 5,
    label: "Легенда",
    className:
      "border-amber-400/70 bg-gradient-to-r from-amber-500/20 to-orange-500/10 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.25)]",
  },
  {
    min: 4,
    label: "Ветеран",
    className: "border-purple-400/60 bg-purple-500/10 text-purple-200",
  },
  {
    min: 3,
    label: "Бывалый",
    className: "border-cyan-400/60 bg-cyan-500/10 text-cyan-200",
  },
  {
    min: 2,
    label: "Искатель",
    className: "border-emerald-400/60 bg-emerald-500/10 text-emerald-200",
  },
  {
    min: 1,
    label: "Новичок",
    className: "border-slate-500/70 bg-slate-600/20 text-slate-200",
  },
  {
    min: 0,
    label: "Не в деле",
    className: "border-slate-700 bg-slate-800/40 text-slate-500",
  },
]

function rankFor(sessions: number) {
  return RANKS.find((rank) => sessions >= rank.min) ?? RANKS[RANKS.length - 1]
}

function renownPips(sessions: number): string {
  const filled = Math.max(0, Math.min(5, sessions))
  return "◆".repeat(filled) + "◇".repeat(5 - filled)
}

function formatDate(value: string | null): string {
  if (!value) return "—"
  return new Date(value).toLocaleDateString("ru-RU")
}

function includesText(value: string | null | undefined, filter: string): boolean {
  const needle = filter.trim().toLowerCase()
  if (!needle) return true
  return (value ?? "").toLowerCase().includes(needle)
}

/** «Не меньше» для числовых фильтров. */
function atLeast(value: number, filter: string): boolean {
  const needle = filter.trim()
  if (!needle) return true
  const min = Number(needle)
  return Number.isFinite(min) ? value >= min : true
}

export default function SummaryTable({
  heroes,
  campaigns,
}: {
  heroes: SummaryHero[]
  campaigns: SummaryCampaign[]
}) {
  const [tab, setTab] = useState<"heroes" | "campaigns">("heroes")
  const [heroQuery, setHeroQuery] = useState("")
  const [campaignQuery, setCampaignQuery] = useState("")
  const [heroFilters, setHeroFilters] = useState<HeroFilters>(emptyHeroFilters)
  const [campaignFilters, setCampaignFilters] = useState<CampaignFilters>(emptyCampaignFilters)

  const filteredHeroes = useMemo(() => {
    const query = heroQuery.trim().toLowerCase()
    return heroes.filter((hero) => {
      if (
        query &&
        ![hero.name, hero.campaignName, hero.ownerName, hero.race, hero.charClass].some((value) =>
          value.toLowerCase().includes(query)
        )
      ) {
        return false
      }
      if (!includesText(hero.name, heroFilters.name)) return false
      if (!includesText(hero.campaignName, heroFilters.campaign)) return false
      if (!includesText(hero.ownerName, heroFilters.owner)) return false
      if (!includesText(`${hero.charClass} / ${hero.race}`, heroFilters.klass)) return false
      if (!atLeast(hero.level, heroFilters.level)) return false
      if (!atLeast(hero.hp, heroFilters.hp)) return false
      if (!atLeast(hero.ac, heroFilters.ac)) return false
      if (!atLeast(hero.xp, heroFilters.xp)) return false
      if (!atLeast(hero.gold, heroFilters.gold)) return false
      if (!atLeast(hero.sessions, heroFilters.renown)) return false
      return true
    })
  }, [heroes, heroQuery, heroFilters])

  const filteredCampaigns = useMemo(() => {
    const query = campaignQuery.trim().toLowerCase()
    return campaigns.filter((campaign) => {
      if (
        query &&
        ![
          campaign.name,
          campaign.kind === "oneshot" ? "вылазка" : "кампания",
          campaign.createdBy,
        ].some((value) => value.toLowerCase().includes(query))
      ) {
        return false
      }
      if (!includesText(campaign.name, campaignFilters.name)) return false
      if (campaignFilters.kind && campaign.kind !== campaignFilters.kind) return false
      if (!atLeast(campaign.heroes, campaignFilters.heroes)) return false
      if (!atLeast(campaign.sessions, campaignFilters.sessions)) return false
      if (!atLeast(campaign.xp, campaignFilters.xp)) return false
      if (!includesText(campaign.createdBy, campaignFilters.author)) return false
      if (campaignFilters.lastSession) {
        const last = campaign.lastSession?.slice(0, 10) ?? ""
        if (!last || last < campaignFilters.lastSession) return false
      }
      return true
    })
  }, [campaigns, campaignQuery, campaignFilters])

  const tabClass = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      active
        ? "bg-amber-700 text-white shadow-lg shadow-amber-900/20"
        : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
    }`

  const headClass =
    "border-b border-slate-700 px-3 py-2 text-left text-xs font-mono uppercase tracking-wider text-slate-400"
  const cellClass = "border-b border-slate-800 px-3 py-2 text-sm text-slate-300"
  const filterCell = "border-b border-slate-800 px-2 py-1.5 align-top"
  const filterInput =
    "w-full min-w-0 rounded border border-slate-700 bg-slate-950/80 px-1.5 py-1 text-[11px] font-sans font-normal normal-case tracking-normal text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-500"

  const heroFiltersDirty =
    heroQuery !== "" || Object.values(heroFilters).some((value) => value !== "")
  const campaignFiltersDirty =
    campaignQuery !== "" || Object.values(campaignFilters).some((value) => value !== "")

  return (
    <section className="container mx-auto max-w-5xl px-4 pt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title-medieval text-2xl">Сводка клуба</h2>
          <p className="text-xs text-slate-500">
            Общая информация по героям и кампаниям. Фильтруй по любому столбцу.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={tabClass(tab === "heroes")} onClick={() => setTab("heroes")}>
            По героям
          </button>
          <button type="button" className={tabClass(tab === "campaigns")} onClick={() => setTab("campaigns")}>
            По кампаниям
          </button>
        </div>
      </div>
      <div className="medieval-divider mb-6" />

      {tab === "heroes" ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="relative min-w-[240px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-2.5 text-slate-500" />
            <input
              value={heroQuery}
              onChange={(event) => setHeroQuery(event.target.value)}
              placeholder="Поиск по героям: имя, кампания, игрок, класс, раса…"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 pl-9 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-500"
            />
          </label>
          <button
            type="button"
            disabled={!heroFiltersDirty}
            onClick={() => {
              setHeroQuery("")
              setHeroFilters(emptyHeroFilters)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 transition enabled:hover:border-amber-600 enabled:hover:text-amber-200 disabled:opacity-40"
          >
            <RotateCcw size={13} />
            Сбросить
          </button>
          <span className="text-xs text-slate-500">
            Найдено: <span className="font-mono text-amber-300">{filteredHeroes.length}</span> из{" "}
            {heroes.length}
          </span>
        </div>
      ) : (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="relative min-w-[240px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-2.5 text-slate-500" />
            <input
              value={campaignQuery}
              onChange={(event) => setCampaignQuery(event.target.value)}
              placeholder="Поиск по кампаниям: название, тип, автор…"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 pl-9 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-500"
            />
          </label>
          <button
            type="button"
            disabled={!campaignFiltersDirty}
            onClick={() => {
              setCampaignQuery("")
              setCampaignFilters(emptyCampaignFilters)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 transition enabled:hover:border-amber-600 enabled:hover:text-amber-200 disabled:opacity-40"
          >
            <RotateCcw size={13} />
            Сбросить
          </button>
          <span className="text-xs text-slate-500">
            Найдено: <span className="font-mono text-amber-300">{filteredCampaigns.length}</span> из{" "}
            {campaigns.length}
          </span>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-700/70 bg-slate-900/70">
        {tab === "heroes" ? (
          heroes.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Пока нет героев.</p>
          ) : filteredHeroes.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Под фильтры ничего не подходит.</p>
          ) : (
            <table className="w-full min-w-[1020px]">
              <thead>
                <tr>
                  <th className={headClass}>Герой</th>
                  <th className={headClass}>Кампания</th>
                  <th className={headClass}>Игрок</th>
                  <th className={headClass}>Класс / раса</th>
                  <th className={headClass}>Ур.</th>
                  <th className={headClass}>HP</th>
                  <th className={headClass}>КД</th>
                  <th className={headClass}>XP</th>
                  <th className={headClass}>Золото</th>
                  <th className={headClass}>Слава</th>
                  <th className={headClass} title="Прямая ссылка на героя">↗</th>
                </tr>
                <tr>
                  <th className={filterCell}>
                    <input
                      value={heroFilters.name}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, name: event.target.value }))
                      }
                      placeholder="имя"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      value={heroFilters.campaign}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, campaign: event.target.value }))
                      }
                      placeholder="кампания"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      value={heroFilters.owner}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, owner: event.target.value }))
                      }
                      placeholder="игрок"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      value={heroFilters.klass}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, klass: event.target.value }))
                      }
                      placeholder="класс / раса"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      type="number"
                      min={0}
                      value={heroFilters.level}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, level: event.target.value }))
                      }
                      placeholder="≥"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      type="number"
                      min={0}
                      value={heroFilters.hp}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, hp: event.target.value }))
                      }
                      placeholder="≥"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      type="number"
                      min={0}
                      value={heroFilters.ac}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, ac: event.target.value }))
                      }
                      placeholder="≥"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      type="number"
                      min={0}
                      value={heroFilters.xp}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, xp: event.target.value }))
                      }
                      placeholder="≥"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      type="number"
                      min={0}
                      value={heroFilters.gold}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, gold: event.target.value }))
                      }
                      placeholder="≥"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell}>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={heroFilters.renown}
                      onChange={(event) =>
                        setHeroFilters((prev) => ({ ...prev, renown: event.target.value }))
                      }
                      placeholder="≥"
                      className={filterInput}
                    />
                  </th>
                  <th className={filterCell} />
                </tr>
              </thead>
              <tbody>
                {filteredHeroes.map((hero) => (
                  <tr key={hero.id} className="hover:bg-slate-800/50">
                    <td className={`${cellClass} font-semibold`}>
                      <Link href={hero.href} className="text-amber-100 hover:text-amber-300">
                        {hero.name}
                      </Link>
                    </td>
                    <td className={cellClass}>{hero.campaignName}</td>
                    <td className={cellClass}>{hero.ownerName}</td>
                    <td className={cellClass}>
                      {hero.charClass} / {hero.race}
                    </td>
                    <td className={cellClass}>{hero.level}</td>
                    <td className={cellClass}>
                      {hero.hp}/{hero.maxHp}
                    </td>
                    <td className={cellClass}>{hero.ac}</td>
                    <td className={cellClass}>{hero.xp}</td>
                    <td className={cellClass}>{hero.gold}</td>
                    <td className={`${cellClass} whitespace-nowrap`}>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${rankFor(hero.sessions).className}`}
                        title={`Участие в ${hero.sessions} из 5 последних сессий`}
                      >
                        <span className="font-mono tracking-tighter" aria-hidden="true">
                          {renownPips(hero.sessions)}
                        </span>
                        {rankFor(hero.sessions).label}
                      </span>
                      {hero.active && (
                        <span
                          className="ml-1 inline-block align-middle text-orange-400"
                          title="Характеристики менялись после сессий"
                        >
                          <Flame size={13} className="inline" />
                        </span>
                      )}
                    </td>
                    <td className={`${cellClass} text-center`}>
                      <Link
                        href={hero.href}
                        title="Открыть лист героя"
                        className="inline-flex rounded p-1 text-amber-400 transition hover:bg-amber-900/40 hover:text-amber-200"
                      >
                        <ExternalLink size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : campaigns.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Пока нет кампаний.</p>
        ) : filteredCampaigns.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Под фильтры ничего не подходит.</p>
        ) : (
          <table className="w-full min-w-[860px]">
            <thead>
              <tr>
                <th className={headClass}>Кампания</th>
                <th className={headClass}>Тип</th>
                <th className={headClass}>Героев</th>
                <th className={headClass}>Сессий</th>
                <th className={headClass}>XP всего</th>
                <th className={headClass}>Автор</th>
                <th className={headClass}>Последняя сессия</th>
              </tr>
              <tr>
                <th className={filterCell}>
                  <input
                    value={campaignFilters.name}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="название"
                    className={filterInput}
                  />
                </th>
                <th className={filterCell}>
                  <select
                    value={campaignFilters.kind}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, kind: event.target.value }))
                    }
                    className={filterInput}
                  >
                    <option value="">все</option>
                    <option value="campaign">кампании</option>
                    <option value="oneshot">вылазки</option>
                  </select>
                </th>
                <th className={filterCell}>
                  <input
                    type="number"
                    min={0}
                    value={campaignFilters.heroes}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, heroes: event.target.value }))
                    }
                    placeholder="≥"
                    className={filterInput}
                  />
                </th>
                <th className={filterCell}>
                  <input
                    type="number"
                    min={0}
                    value={campaignFilters.sessions}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, sessions: event.target.value }))
                    }
                    placeholder="≥"
                    className={filterInput}
                  />
                </th>
                <th className={filterCell}>
                  <input
                    type="number"
                    min={0}
                    value={campaignFilters.xp}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, xp: event.target.value }))
                    }
                    placeholder="≥"
                    className={filterInput}
                  />
                </th>
                <th className={filterCell}>
                  <input
                    value={campaignFilters.author}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, author: event.target.value }))
                    }
                    placeholder="автор"
                    className={filterInput}
                  />
                </th>
                <th className={filterCell}>
                  <input
                    type="date"
                    value={campaignFilters.lastSession}
                    onChange={(event) =>
                      setCampaignFilters((prev) => ({ ...prev, lastSession: event.target.value }))
                    }
                    title="Показать кампании с последней сессией не раньше этой даты"
                    className={filterInput}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredCampaigns.map((campaign) => (
                <tr key={campaign.id} className="hover:bg-slate-800/50">
                  <td className={`${cellClass} font-semibold`}>
                    <Link href={`/${campaign.slug}`} className="text-amber-100 hover:text-amber-300">
                      {campaign.name}
                    </Link>
                  </td>
                  <td className={cellClass}>{campaign.kind === "oneshot" ? "Вылазка" : "Кампания"}</td>
                  <td className={cellClass}>{campaign.heroes}</td>
                  <td className={cellClass}>{campaign.sessions}</td>
                  <td className={cellClass}>{campaign.xp}</td>
                  <td className={cellClass}>{campaign.createdBy}</td>
                  <td className={cellClass}>{formatDate(campaign.lastSession)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-2 text-right text-xs text-slate-500">
        Героев: {heroes.length} · Кампаний: {campaigns.length}
      </p>
      {tab === "heroes" && (
        <p className="mt-1 text-right text-xs text-slate-500">
          Слава: ◆ — участие в одной из 5 последних сессий, ранг растёт с числом сессий.{" "}
          <Flame size={11} className="inline text-orange-400" /> — характеристики менялись.
        </p>
      )}
    </section>
  )
}
