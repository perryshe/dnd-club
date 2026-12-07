"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowDown, ArrowUp, ExternalLink, Flame, RotateCcw, Search, SlidersHorizontal } from "lucide-react"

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
  /** Слава: участие в последних пяти сессиях + по 0,5 за отчёт. */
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

type HeroSortKey =
  | "name"
  | "campaign"
  | "owner"
  | "klass"
  | "level"
  | "hp"
  | "ac"
  | "xp"
  | "gold"
  | "sessions"

type CampaignSortKey =
  | "name"
  | "kind"
  | "heroes"
  | "sessions"
  | "xp"
  | "createdBy"
  | "lastSession"

type SortState<T extends string> = { key: T; dir: "asc" | "desc" } | null

/** По умолчанию герои идут по славе — самые активные сверху. */
const defaultHeroSort: SortState<HeroSortKey> = { key: "sessions", dir: "desc" }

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
    starClass: "text-amber-300 drop-shadow-[0_0_4px_rgba(251,191,36,0.8)]",
  },
  {
    min: 4,
    label: "Ветеран",
    className: "border-purple-400/60 bg-purple-500/10 text-purple-200",
    starClass: "text-purple-300 drop-shadow-[0_0_4px_rgba(192,132,252,0.7)]",
  },
  {
    min: 3,
    label: "Бывалый",
    className: "border-cyan-400/60 bg-cyan-500/10 text-cyan-200",
    starClass: "text-cyan-300 drop-shadow-[0_0_4px_rgba(103,232,249,0.7)]",
  },
  {
    min: 2,
    label: "Искатель",
    className: "border-emerald-400/60 bg-emerald-500/10 text-emerald-200",
    starClass: "text-emerald-300 drop-shadow-[0_0_4px_rgba(52,211,153,0.65)]",
  },
  {
    min: 1,
    label: "Новичок",
    className: "border-slate-500/70 bg-slate-600/20 text-slate-200",
    starClass: "text-slate-200",
  },
  {
    min: 0,
    label: "Не в деле",
    className: "border-slate-700 bg-slate-800/40 text-slate-500",
    starClass: "text-slate-600",
  },
]

function rankFor(sessions: number) {
  return RANKS.find((rank) => sessions >= rank.min) ?? RANKS[RANKS.length - 1]
}

/** 1 отчёт всегда даёт 0,5 звезды, поэтому слава бывает половинчатой. */
function renownStars(sessions: number): number[] {
  const total = Math.max(0, Math.min(5, sessions))
  return Array.from({ length: 5 }, (_, index) =>
    total >= index + 1 ? 1 : total > index ? 0.5 : 0,
  )
}

function RenownBadge({ sessions, active }: { sessions: number; active?: boolean }) {
  const rank = rankFor(sessions)
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold sm:gap-1.5 sm:px-2 sm:text-[11px] ${rank.className}`}
        title={`${rank.label}: слава ${sessions.toLocaleString("ru-RU")} из 5 (участие + отчёты)`}
      >
        <span className="font-mono tracking-tight" aria-hidden="true">
          {renownStars(sessions).map((filled, index) => (
            <span key={index} className={`relative inline-block ${filled ? rank.starClass : "text-slate-600"}`}>
              <span className="absolute left-0 top-0 overflow-hidden" style={{ width: `${filled * 100}%` }}>
                ★
              </span>
              ☆
            </span>
          ))}
        </span>
        <span className="hidden sm:inline">{rank.label}</span>
      </span>
      {active && (
        <span className="inline-block align-middle text-orange-400" title="Характеристики менялись после сессий">
          <Flame size={13} className="inline" />
        </span>
      )}
    </span>
  )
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

function compareValues(a: string | number | null, b: string | number | null): number {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), "ru", { sensitivity: "base", numeric: true })
}

function heroSortValue(hero: SummaryHero, key: HeroSortKey): string | number {
  switch (key) {
    case "campaign":
      return hero.campaignName
    case "owner":
      return hero.ownerName
    case "klass":
      return `${hero.charClass} ${hero.race}`
    case "level":
      return hero.level
    case "hp":
      return hero.hp
    case "ac":
      return hero.ac
    case "xp":
      return hero.xp
    case "gold":
      return hero.gold
    case "sessions":
      return hero.sessions
    default:
      return hero.name
  }
}

function campaignSortValue(campaign: SummaryCampaign, key: CampaignSortKey): string | number | null {
  switch (key) {
    case "kind":
      return campaign.kind === "oneshot" ? "Вылазка" : "Кампания"
    case "heroes":
      return campaign.heroes
    case "sessions":
      return campaign.sessions
    case "xp":
      return campaign.xp
    case "createdBy":
      return campaign.createdBy
    case "lastSession":
      return campaign.lastSession
    default:
      return campaign.name
  }
}

function SortButton({
  label,
  active,
  dir,
  onClick,
  title,
}: {
  label: string
  active: boolean
  dir: "asc" | "desc"
  onClick: () => void
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? `Сортировать по «${label}»`}
      className={`inline-flex w-full items-center gap-1 text-left uppercase tracking-wider transition hover:text-amber-200 ${
        active ? "text-amber-300" : ""
      }`}
    >
      <span className="truncate">{label}</span>
      {active ? (
        dir === "asc" ? (
          <ArrowUp size={11} className="shrink-0" />
        ) : (
          <ArrowDown size={11} className="shrink-0" />
        )
      ) : (
        <span className="text-[9px] text-slate-600">↕</span>
      )}
    </button>
  )
}

export default function SummaryTable({
  heroes,
  campaigns,
}: {
  heroes: SummaryHero[]
  campaigns: SummaryCampaign[]
}) {
  const [tab, setTab] = useState<"heroes" | "campaigns">("heroes")
  const [showFilters, setShowFilters] = useState(false)
  const [heroQuery, setHeroQuery] = useState("")
  const [campaignQuery, setCampaignQuery] = useState("")
  const [heroFilters, setHeroFilters] = useState<HeroFilters>(emptyHeroFilters)
  const [campaignFilters, setCampaignFilters] = useState<CampaignFilters>(emptyCampaignFilters)
  const [heroSort, setHeroSort] = useState<SortState<HeroSortKey>>(defaultHeroSort)
  const [campaignSort, setCampaignSort] = useState<SortState<CampaignSortKey>>(null)

  function toggleHeroSort(key: HeroSortKey) {
    setHeroSort((prev) =>
      prev?.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }
    )
  }

  function toggleCampaignSort(key: CampaignSortKey) {
    setCampaignSort((prev) =>
      prev?.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }
    )
  }

  const filteredHeroes = useMemo(() => {
    const query = heroQuery.trim().toLowerCase()
    const rows = heroes.filter((hero) => {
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
    if (!heroSort) return rows
    const sorted = [...rows].sort((a, b) =>
      compareValues(heroSortValue(a, heroSort.key), heroSortValue(b, heroSort.key))
    )
    return heroSort.dir === "desc" ? sorted.reverse() : sorted
  }, [heroes, heroQuery, heroFilters, heroSort])

  const filteredCampaigns = useMemo(() => {
    const query = campaignQuery.trim().toLowerCase()
    const rows = campaigns.filter((campaign) => {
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
    if (!campaignSort) return rows
    const sorted = [...rows].sort((a, b) =>
      compareValues(
        campaignSortValue(a, campaignSort.key),
        campaignSortValue(b, campaignSort.key)
      )
    )
    return campaignSort.dir === "desc" ? sorted.reverse() : sorted
  }, [campaigns, campaignQuery, campaignFilters, campaignSort])

  const tabClass = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      active
        ? "bg-amber-700 text-white shadow-lg shadow-amber-900/20"
        : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
    }`

  const headClass =
    "border-b border-slate-700 px-2 py-2 text-left text-[10px] font-mono uppercase tracking-wider text-slate-400 sm:px-3 sm:text-xs"
  const cellClass = "border-b border-slate-800 px-2 py-2 text-slate-300 sm:px-3"
  const filterCell = "border-b border-slate-800 px-2 py-1.5 align-top"
  const filterInput =
    "w-full min-w-0 rounded border border-slate-700 bg-slate-950/80 px-1.5 py-1 text-[11px] font-sans font-normal normal-case tracking-normal text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-500"

  const heroFilterCount =
    (heroQuery.trim() ? 1 : 0) + Object.values(heroFilters).filter((value) => value !== "").length
  const campaignFilterCount =
    (campaignQuery.trim() ? 1 : 0) +
    Object.values(campaignFilters).filter((value) => value !== "").length
  const activeFilterCount = tab === "heroes" ? heroFilterCount : campaignFilterCount
  const foundCount = tab === "heroes" ? filteredHeroes.length : filteredCampaigns.length
  const totalCount = tab === "heroes" ? heroes.length : campaigns.length
  const heroSortIsDefault = heroSort?.key === "sessions" && heroSort.dir === "desc"
  const resetDisabled = activeFilterCount === 0 && (tab === "heroes" ? heroSortIsDefault : !campaignSort)

  function resetFilters() {
    if (tab === "heroes") {
      setHeroQuery("")
      setHeroFilters(emptyHeroFilters)
      setHeroSort(defaultHeroSort)
    } else {
      setCampaignQuery("")
      setCampaignFilters(emptyCampaignFilters)
      setCampaignSort(null)
    }
  }

  return (
    <section className="container mx-auto max-w-6xl px-4 pt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title-medieval text-2xl">Сводка клуба</h2>
          <p className="text-xs text-slate-500">
            Общая информация по героям и кампаниям. По умолчанию — по славе, клик по заголовку меняет
            сортировку.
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
      <div className="medieval-divider mb-4" />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          aria-expanded={showFilters}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
            showFilters || activeFilterCount > 0
              ? "border-amber-600/70 bg-amber-950/40 text-amber-200"
              : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600 hover:text-slate-100"
          }`}
        >
          <SlidersHorizontal size={13} />
          Фильтры
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
          <span className="text-[10px] text-slate-400">{showFilters ? "▲" : "▼"}</span>
        </button>
        <button
          type="button"
          disabled={resetDisabled}
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 transition enabled:hover:border-amber-600 enabled:hover:text-amber-200 disabled:opacity-40"
        >
          <RotateCcw size={13} />
          Сбросить
        </button>
        <span className="text-xs text-slate-500">
          Найдено: <span className="font-mono text-amber-300">{foundCount}</span> из {totalCount}
        </span>
        {tab === "heroes" && heroSort && (
          <span className="text-[11px] text-slate-500">
            Сортировка: {heroSort.key === "sessions" ? "слава" : heroSort.key} ·{" "}
            {heroSort.dir === "asc" ? "по возрастанию" : "по убыванию"}
          </span>
        )}
        {tab === "campaigns" && campaignSort && (
          <span className="text-[11px] text-slate-500">
            Сортировка: {campaignSort.key} ·{" "}
            {campaignSort.dir === "asc" ? "по возрастанию" : "по убыванию"}
          </span>
        )}
      </div>

      {showFilters && (
        <div className="mb-3">
          {tab === "heroes" ? (
            <label className="relative block">
              <Search size={14} className="pointer-events-none absolute left-3 top-2.5 text-slate-500" />
              <input
                value={heroQuery}
                onChange={(event) => setHeroQuery(event.target.value)}
                placeholder="Поиск по героям: имя, кампания, игрок, класс, раса…"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 pl-9 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-500"
              />
            </label>
          ) : (
            <label className="relative block">
              <Search size={14} className="pointer-events-none absolute left-3 top-2.5 text-slate-500" />
              <input
                value={campaignQuery}
                onChange={(event) => setCampaignQuery(event.target.value)}
                placeholder="Поиск по кампаниям: название, тип, автор…"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 pl-9 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-500"
              />
            </label>
          )}

          {/* На телефоне таблица превращается в карточки, поэтому фильтры по столбцам живут отдельно. */}
          {tab === "heroes" ? (
            <div className="mt-2 grid grid-cols-2 gap-2 md:hidden">
              <input
                value={heroFilters.campaign}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, campaign: event.target.value }))}
                placeholder="кампания"
                className={filterInput}
              />
              <input
                value={heroFilters.owner}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, owner: event.target.value }))}
                placeholder="игрок"
                className={filterInput}
              />
              <input
                value={heroFilters.klass}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, klass: event.target.value }))}
                placeholder="класс / раса"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={heroFilters.level}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, level: event.target.value }))}
                placeholder="уровень ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={heroFilters.hp}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, hp: event.target.value }))}
                placeholder="HP ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={heroFilters.ac}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, ac: event.target.value }))}
                placeholder="КД ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={heroFilters.xp}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, xp: event.target.value }))}
                placeholder="XP ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={heroFilters.gold}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, gold: event.target.value }))}
                placeholder="золото ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                max={5}
                step={0.5}
                value={heroFilters.renown}
                onChange={(event) => setHeroFilters((prev) => ({ ...prev, renown: event.target.value }))}
                placeholder="слава ≥"
                className={filterInput}
              />
            </div>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-2 md:hidden">
              <select
                value={campaignFilters.kind}
                onChange={(event) => setCampaignFilters((prev) => ({ ...prev, kind: event.target.value }))}
                className={filterInput}
              >
                <option value="">все типы</option>
                <option value="campaign">кампании</option>
                <option value="oneshot">вылазки</option>
              </select>
              <input
                type="number"
                min={0}
                value={campaignFilters.heroes}
                onChange={(event) => setCampaignFilters((prev) => ({ ...prev, heroes: event.target.value }))}
                placeholder="героев ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={campaignFilters.sessions}
                onChange={(event) => setCampaignFilters((prev) => ({ ...prev, sessions: event.target.value }))}
                placeholder="сессий ≥"
                className={filterInput}
              />
              <input
                type="number"
                min={0}
                value={campaignFilters.xp}
                onChange={(event) => setCampaignFilters((prev) => ({ ...prev, xp: event.target.value }))}
                placeholder="XP ≥"
                className={filterInput}
              />
              <input
                value={campaignFilters.author}
                onChange={(event) => setCampaignFilters((prev) => ({ ...prev, author: event.target.value }))}
                placeholder="автор"
                className={filterInput}
              />
              <input
                type="date"
                value={campaignFilters.lastSession}
                onChange={(event) => setCampaignFilters((prev) => ({ ...prev, lastSession: event.target.value }))}
                title="Последняя сессия не раньше этой даты"
                className={filterInput}
              />
            </div>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900/70">
        {tab === "heroes" ? (
          heroes.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Пока нет героев.</p>
          ) : filteredHeroes.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Под фильтры ничего не подходит.</p>
          ) : (
            <>
              <div className="divide-y divide-slate-800 md:hidden">
                {filteredHeroes.map((hero) => (
                  <div key={hero.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={hero.href} className="block truncate font-semibold text-amber-100 hover:text-amber-300">
                          {hero.name}
                        </Link>
                        <p className="truncate text-[11px] text-slate-500">
                          {hero.campaignName} · {hero.charClass} / {hero.race}
                        </p>
                      </div>
                      <RenownBadge sessions={hero.sessions} active={hero.active} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                      <span>Ур. {hero.level}</span>
                      <span>HP {hero.hp}/{hero.maxHp}</span>
                      <span>КД {hero.ac}</span>
                      <span>XP {hero.xp}</span>
                      <span className="text-amber-300/80">Золото {hero.gold}</span>
                      <Link href={hero.href} className="ml-auto text-amber-400 hover:text-amber-200">
                        Лист ↗
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
              <table className="hidden w-full table-fixed text-[13px] md:table">
              <thead>
                <tr>
                  <th className={headClass}>
                    <SortButton label="Герой" active={heroSort?.key === "name"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("name")} />
                  </th>
                  <th className={`${headClass} hidden md:table-cell`}>
                    <SortButton label="Кампания" active={heroSort?.key === "campaign"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("campaign")} />
                  </th>
                  <th className={`${headClass} hidden lg:table-cell`}>
                    <SortButton label="Игрок" active={heroSort?.key === "owner"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("owner")} />
                  </th>
                  <th className={`${headClass} hidden lg:table-cell`}>
                    <SortButton label="Класс / раса" active={heroSort?.key === "klass"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("klass")} />
                  </th>
                  <th className={headClass}>
                    <SortButton label="Ур." active={heroSort?.key === "level"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("level")} />
                  </th>
                  <th className={headClass}>
                    <SortButton label="HP" active={heroSort?.key === "hp"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("hp")} />
                  </th>
                  <th className={`${headClass} hidden sm:table-cell`}>
                    <SortButton label="КД" active={heroSort?.key === "ac"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("ac")} />
                  </th>
                  <th className={`${headClass} hidden lg:table-cell`}>
                    <SortButton label="XP" active={heroSort?.key === "xp"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("xp")} />
                  </th>
                  <th className={`${headClass} hidden lg:table-cell`}>
                    <SortButton label="Золото" active={heroSort?.key === "gold"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("gold")} />
                  </th>
                  <th className={headClass}>
                    <SortButton label="Слава" active={heroSort?.key === "sessions"} dir={heroSort?.dir ?? "asc"} onClick={() => toggleHeroSort("sessions")} title="Сортировать по славе (участие + отчёты)" />
                  </th>
                  <th className={`${headClass} text-center`} title="Прямая ссылка на героя">↗</th>
                </tr>
                {showFilters && (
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
                    <th className={`${filterCell} hidden md:table-cell`}>
                      <input
                        value={heroFilters.campaign}
                        onChange={(event) =>
                          setHeroFilters((prev) => ({ ...prev, campaign: event.target.value }))
                        }
                        placeholder="кампания"
                        className={filterInput}
                      />
                    </th>
                    <th className={`${filterCell} hidden lg:table-cell`}>
                      <input
                        value={heroFilters.owner}
                        onChange={(event) =>
                          setHeroFilters((prev) => ({ ...prev, owner: event.target.value }))
                        }
                        placeholder="игрок"
                        className={filterInput}
                      />
                    </th>
                    <th className={`${filterCell} hidden lg:table-cell`}>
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
                    <th className={`${filterCell} hidden sm:table-cell`}>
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
                    <th className={`${filterCell} hidden lg:table-cell`}>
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
                    <th className={`${filterCell} hidden lg:table-cell`}>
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
                        step={0.5}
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
                )}
              </thead>
              <tbody>
                {filteredHeroes.map((hero) => {
                  return (
                  <tr key={hero.id} className="hover:bg-slate-800/50">
                    <td className={`${cellClass} font-semibold`}>
                      <Link href={hero.href} className="block truncate text-amber-100 hover:text-amber-300">
                        {hero.name}
                      </Link>
                      <div className="truncate text-[10px] font-normal text-slate-500 lg:hidden">
                        <span className="md:hidden">{hero.campaignName} · </span>
                        {hero.charClass}
                      </div>
                    </td>
                    <td className={`${cellClass} hidden truncate md:table-cell`} title={hero.campaignName}>
                      {hero.campaignName}
                    </td>
                    <td className={`${cellClass} hidden truncate lg:table-cell`} title={hero.ownerName}>
                      {hero.ownerName}
                    </td>
                    <td className={`${cellClass} hidden truncate lg:table-cell`} title={`${hero.charClass} / ${hero.race}`}>
                      {hero.charClass} / {hero.race}
                    </td>
                    <td className={cellClass}>{hero.level}</td>
                    <td className={`${cellClass} whitespace-nowrap`}>
                      {hero.hp}/{hero.maxHp}
                    </td>
                    <td className={`${cellClass} hidden sm:table-cell`}>{hero.ac}</td>
                    <td className={`${cellClass} hidden lg:table-cell`}>{hero.xp}</td>
                    <td className={`${cellClass} hidden lg:table-cell`}>{hero.gold}</td>
                    <td className={`${cellClass} whitespace-nowrap`}>
                      <RenownBadge sessions={hero.sessions} active={hero.active} />
                    </td>
                    <td className={`${cellClass} text-center`}>
                      <Link
                        href={hero.href}
                        title="Открыть лист героя"
                        className="inline-flex rounded p-0.5 text-amber-400 transition hover:bg-amber-900/40 hover:text-amber-200 sm:p-1"
                      >
                        <ExternalLink size={14} />
                      </Link>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
              </table>
            </>
          )
        ) : campaigns.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Пока нет кампаний.</p>
        ) : filteredCampaigns.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Под фильтры ничего не подходит.</p>
        ) : (
          <>
            <div className="divide-y divide-slate-800 md:hidden">
              {filteredCampaigns.map((campaign) => (
                <div key={campaign.id} className="p-3">
                  <Link href={`/${campaign.slug}`} className="block truncate font-semibold text-amber-100 hover:text-amber-300">
                    {campaign.name}
                  </Link>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {campaign.kind === "oneshot" ? "Вылазка" : "Кампания"} · героев: {campaign.heroes} · автор:{" "}
                    {campaign.createdBy}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                    <span>Сессий: {campaign.sessions}</span>
                    <span className="text-amber-300/80">XP: {campaign.xp}</span>
                    <span className="ml-auto">Последняя: {formatDate(campaign.lastSession)}</span>
                  </div>
                </div>
              ))}
            </div>
            <table className="hidden w-full table-fixed text-[13px] md:table">
            <thead>
              <tr>
                <th className={headClass}>
                  <SortButton label="Кампания" active={campaignSort?.key === "name"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("name")} />
                </th>
                <th className={`${headClass} hidden sm:table-cell`}>
                  <SortButton label="Тип" active={campaignSort?.key === "kind"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("kind")} />
                </th>
                <th className={`${headClass} hidden md:table-cell`}>
                  <SortButton label="Героев" active={campaignSort?.key === "heroes"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("heroes")} />
                </th>
                <th className={headClass}>
                  <SortButton label="Сессий" active={campaignSort?.key === "sessions"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("sessions")} />
                </th>
                <th className={`${headClass} hidden lg:table-cell`}>
                  <SortButton label="XP всего" active={campaignSort?.key === "xp"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("xp")} />
                </th>
                <th className={`${headClass} hidden lg:table-cell`}>
                  <SortButton label="Автор" active={campaignSort?.key === "createdBy"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("createdBy")} />
                </th>
                <th className={headClass}>
                  <SortButton label="Последняя сессия" active={campaignSort?.key === "lastSession"} dir={campaignSort?.dir ?? "asc"} onClick={() => toggleCampaignSort("lastSession")} />
                </th>
              </tr>
              {showFilters && (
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
                  <th className={`${filterCell} hidden sm:table-cell`}>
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
                  <th className={`${filterCell} hidden md:table-cell`}>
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
                  <th className={`${filterCell} hidden lg:table-cell`}>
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
                  <th className={`${filterCell} hidden lg:table-cell`}>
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
              )}
            </thead>
            <tbody>
              {filteredCampaigns.map((campaign) => (
                <tr key={campaign.id} className="hover:bg-slate-800/50">
                  <td className={`${cellClass} font-semibold`}>
                    <Link href={`/${campaign.slug}`} className="block truncate text-amber-100 hover:text-amber-300">
                      {campaign.name}
                    </Link>
                    <div className="truncate text-[10px] font-normal text-slate-500 md:hidden">
                      {campaign.kind === "oneshot" ? "Вылазка" : "Кампания"} · героев: {campaign.heroes}
                    </div>
                  </td>
                  <td className={`${cellClass} hidden truncate sm:table-cell`}>
                    {campaign.kind === "oneshot" ? "Вылазка" : "Кампания"}
                  </td>
                  <td className={`${cellClass} hidden md:table-cell`}>{campaign.heroes}</td>
                  <td className={cellClass}>{campaign.sessions}</td>
                  <td className={`${cellClass} hidden lg:table-cell`}>{campaign.xp}</td>
                  <td className={`${cellClass} hidden truncate lg:table-cell`} title={campaign.createdBy}>
                    {campaign.createdBy}
                  </td>
                  <td className={`${cellClass} whitespace-nowrap`}>{formatDate(campaign.lastSession)}</td>
                </tr>
              ))}
            </tbody>
            </table>
          </>
        )}
      </div>
      <p className="mt-2 text-right text-xs text-slate-500">
        Героев: {heroes.length} · Кампаний: {campaigns.length}
      </p>
    </section>
  )
}
