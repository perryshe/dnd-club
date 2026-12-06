"use client"

import { useState } from "react"

export type SummaryHero = {
  id: string
  name: string
  campaignName: string
  campaignSlug: string
  ownerName: string
  race: string
  charClass: string
  level: number
  hp: number
  maxHp: number
  ac: number
  xp: number
  gold: number
  stars: number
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

function formatDate(value: string | null): string {
  if (!value) return "—"
  return new Date(value).toLocaleDateString("ru-RU")
}

export default function SummaryTable({
  heroes,
  campaigns,
}: {
  heroes: SummaryHero[]
  campaigns: SummaryCampaign[]
}) {
  const [tab, setTab] = useState<"heroes" | "campaigns">("heroes")

  const tabClass = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      active
        ? "bg-amber-700 text-white shadow-lg shadow-amber-900/20"
        : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
    }`

  const headClass = "border-b border-slate-700 px-3 py-2 text-left text-xs font-mono uppercase tracking-wider text-slate-400"
  const cellClass = "border-b border-slate-800 px-3 py-2 text-sm text-slate-300"

  return (
    <section className="container mx-auto max-w-5xl px-4 pt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title-medieval text-2xl">Сводка клуба</h2>
          <p className="text-xs text-slate-500">
            Общая информация по героям и кампаниям.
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

      <div className="overflow-x-auto rounded-xl border border-slate-700/70 bg-slate-900/70">
        {tab === "heroes" ? (
          heroes.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Пока нет героев.</p>
          ) : (
            <table className="w-full min-w-[820px]">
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
                  <th className={headClass}>Звёзды</th>
                </tr>
              </thead>
              <tbody>
                {heroes.map((hero) => (
                  <tr key={hero.id} className="hover:bg-slate-800/50">
                    <td className={`${cellClass} font-semibold text-amber-100`}>{hero.name}</td>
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
                    <td className={`${cellClass} whitespace-nowrap text-amber-400`}>
                      {"★".repeat(hero.stars)}
                      <span className="text-slate-700">{"★".repeat(Math.max(0, 5 - hero.stars))}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : campaigns.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">Пока нет кампаний.</p>
        ) : (
          <table className="w-full min-w-[760px]">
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
            </thead>
            <tbody>
              {campaigns.map((campaign) => (
                <tr key={campaign.id} className="hover:bg-slate-800/50">
                  <td className={`${cellClass} font-semibold text-amber-100`}>{campaign.name}</td>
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
    </section>
  )
}
