"use client"

import { useEffect, useState } from "react"
import {
  approveSessionReport,
  createSessionReport,
  deleteSessionReport,
  rejectSessionReport,
} from "@/lib/report-actions"
import type { HubCampaign, HubReport } from "./reports-hub-types"

const STATUS_LABEL: Record<string, string> = {
  pending: "На проверке",
  approved: "Одобрен",
  rejected: "Отклонён",
}
const STATUS_CLASS: Record<string, string> = {
  pending: "border-yellow-700/50 bg-yellow-950/50 text-yellow-300",
  approved: "border-green-700/50 bg-green-950/50 text-green-300",
  rejected: "border-red-700/50 bg-red-950/50 text-red-300",
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export default function ReportsHubClient({
  campaignSlug,
  groups,
  canCreate,
  characters,
  sessions,
  isAdmin,
  isSAdmin = false,
  total,
  pending,
  accent = "amber",
}: {
  campaignSlug: string
  groups: HubCampaign[]
  canCreate: boolean
  characters: { id: string; name: string }[]
  sessions: { id: string; title: string; date: string }[]
  isAdmin: boolean
  isSAdmin?: boolean
  total: number
  pending: number
  accent?: "amber" | "cyan"
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<{ report: HubReport; campaignName: string } | null>(null)

  const isCyan = accent === "cyan"

  useEffect(() => {
    if (!open && !selected) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      if (selected) setSelected(null)
      else setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, selected])

  const buttonClass = isCyan
    ? "border-cyan-800/70 bg-cyan-950/60 text-cyan-200 hover:border-cyan-500/70 hover:text-cyan-100"
    : "border-amber-800/70 bg-amber-950/50 text-amber-200 hover:border-amber-500/70 hover:text-amber-100"
  const headingClass = isCyan ? "text-cyan-100" : "text-amber-100"
  const dividerClass = isCyan ? "bg-cyan-500/30" : "bg-amber-500/30"
  const groupTitleClass = isCyan ? "text-cyan-300/80" : "text-amber-400/80"
  const inputClass = `w-full rounded-lg border border-amber-900/60 bg-slate-950/70 px-3 py-2 text-sm text-amber-50 outline-none ${
    isCyan ? "focus:border-cyan-500" : "focus:border-amber-500"
  }`
  const submitClass = isCyan
    ? "rounded-lg bg-gradient-to-r from-cyan-700 to-purple-800 px-4 py-2 text-sm text-white transition hover:from-cyan-600 hover:to-purple-700"
    : "rounded-lg bg-gradient-to-r from-amber-700 to-amber-800 px-4 py-2 text-sm text-white transition hover:from-amber-600 hover:to-amber-700"

  const badge = isAdmin ? pending : total

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${buttonClass}`}
      >
        <span aria-hidden="true" className="text-sm leading-none">★</span>
        <span className="font-semibold">Отчёты</span>
        {badge > 0 && (
          <span
            className={`rounded-full px-1.5 text-[10px] font-bold ${
              isAdmin && pending > 0 ? "bg-amber-600 text-white" : "bg-slate-800 text-slate-300"
            }`}
          >
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Отчёты"
          onClick={() => setOpen(false)}
        >
          <div
            className={`mx-auto my-6 w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl shadow-black/60 ${
              isCyan
                ? "border-cyan-800/70 bg-gradient-to-b from-slate-950 to-slate-900"
                : "border-amber-800/70 bg-gradient-to-b from-slate-950 to-slate-900"
            }`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={`h-1.5 ${isCyan ? "bg-cyan-600/50" : "bg-amber-600/50"}`} />
            <div className="p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className={`flex items-center gap-2 text-xl font-bold ${headingClass}`}>
                  <span aria-hidden="true">★</span>
                  Отчёты
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-2xl leading-none text-slate-500 transition hover:text-slate-200"
                  aria-label="Закрыть"
                >
                  ×
                </button>
              </div>

              {canCreate && (
                <details className="group mb-5 rounded-xl border border-amber-900/50 bg-slate-900/70">
                  <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-amber-200 [&::-webkit-details-marker]:hidden">
                    ＋ Новый отчёт
                    <span className="ml-2 text-xs font-normal text-slate-500">один отчёт на сессию</span>
                  </summary>
                  <div className="border-t border-amber-900/40 p-4">
                    {sessions.length === 0 ? (
                      <p className="text-sm text-slate-400">
                        Сначала добавьте проведённую сессию в летопись кампании.
                      </p>
                    ) : characters.length === 0 ? (
                      <p className="text-sm text-slate-400">
                        Сначала создайте героя в этой кампании — отчёт привязывается к персонажу.
                      </p>
                    ) : (
                      <form action={createSessionReport.bind(null, campaignSlug)} className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className="mb-1 block text-xs text-slate-400">Герой</span>
                            <select name="characterId" required className={inputClass}>
                              {characters.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-xs text-slate-400">Сессия</span>
                            <select name="gameSessionId" required className={inputClass}>
                              {sessions.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {formatDate(item.date)} — {item.title}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <label className="block">
                          <span className="mb-1 block text-xs text-slate-400">Название</span>
                          <input
                            name="title"
                            required
                            minLength={2}
                            maxLength={120}
                            placeholder="Например: Сессия 12 — подземелья у реки"
                            className={inputClass}
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-xs text-slate-400">Что произошло</span>
                          <textarea
                            name="content"
                            rows={4}
                            maxLength={8000}
                            placeholder="Коротко: цель, ключевые события, чем закончилось."
                            className={`${inputClass} resize-none`}
                          />
                        </label>
                        <p className="text-xs text-amber-200/60">
                          Отчёт даёт +0,5 ★ к славе героя; опыт начислит админ после проверки.
                        </p>
                        <button type="submit" className={submitClass}>
                          Отправить на проверку
                        </button>
                      </form>
                    )}
                  </div>
                </details>
              )}

              <div className="space-y-5">
                {groups.map((group) => (
                  <section key={group.id}>
                    <div className="mb-2 flex items-center gap-3">
                      <h3 className={`text-xs font-mono uppercase tracking-[0.2em] ${groupTitleClass}`}>
                        {group.name}
                      </h3>
                      <div className={`h-px flex-1 ${dividerClass}`} />
                    </div>
                    {group.reports.length === 0 ? (
                      <p className="text-sm text-slate-500">Пока нет отчётов.</p>
                    ) : (
                      <div className="space-y-2">
                        {group.reports.map((report) => (
                          <button
                            key={report.id}
                            type="button"
                            onClick={() => setSelected({ report, campaignName: group.name })}
                            className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-left transition hover:border-amber-700/70 hover:bg-slate-800/70"
                          >
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-amber-100">
                              {report.title}
                            </span>
                            <span className={`shrink-0 rounded border px-2 py-0.5 text-[11px] ${STATUS_CLASS[report.status] ?? "border-slate-700 text-slate-400"}`}>
                              {STATUS_LABEL[report.status] ?? report.status}
                            </span>
                            <span className="w-full text-xs text-slate-500 sm:w-auto">
                              {formatDate(report.sessionDate)} · {report.characterName}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-[60] overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={selected.report.title}
          onClick={() => setSelected(null)}
        >
          <div
            className="mx-auto my-8 w-full max-w-xl overflow-hidden rounded-2xl border border-amber-700/60 bg-gradient-to-b from-amber-950 via-amber-950/95 to-slate-950 shadow-2xl shadow-black/70"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="h-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
            <div className="px-6 py-5 text-amber-100">
              <div className="mb-3 flex items-start justify-between gap-3">
                <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber-500/70">
                  Свиток отчёта · {selected.campaignName}
                </p>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-2xl leading-none text-amber-500/70 transition hover:text-amber-200"
                  aria-label="Закрыть"
                >
                  ×
                </button>
              </div>
              <h3 className="font-serif text-2xl font-bold text-amber-100">{selected.report.title}</h3>
              <p className="mt-1 text-xs text-amber-200/60">
                {formatDate(selected.report.sessionDate)}
                {selected.report.sessionTitle ? ` · ${selected.report.sessionTitle}` : ""}
                {" · "}
                {selected.report.characterName}
              </p>
              <div className="my-4 h-px bg-amber-600/30" />
              <p className="whitespace-pre-wrap font-serif text-sm leading-relaxed text-amber-50/90">
                {selected.report.content || "Без описания."}
              </p>
              <div className="my-4 h-px bg-amber-600/30" />
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200/60">
                <span>Автор: {selected.report.authorName}</span>
                <span className={`rounded border px-2 py-0.5 ${STATUS_CLASS[selected.report.status] ?? "border-slate-700 text-slate-400"}`}>
                  {STATUS_LABEL[selected.report.status] ?? selected.report.status}
                </span>
                {selected.report.status === "approved" && (
                  <span className="rounded border border-green-700/50 bg-green-950/40 px-2 py-0.5 text-green-300">
                    +{selected.report.xpAwarded} XP
                  </span>
                )}
                {selected.report.reviewedByName && <span>Проверил: {selected.report.reviewedByName}</span>}
              </div>

              {isAdmin && selected.report.status === "pending" && (
                <div className="mt-5 rounded-xl border border-amber-700/40 bg-black/20 p-3">
                  <form
                    action={approveSessionReport.bind(null, selected.report.id)}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <label className="text-xs text-amber-200/70">
                      XP
                      <input
                        name="xp"
                        type="number"
                        min={0}
                        defaultValue={0}
                        className="ml-2 w-24 rounded-lg border border-amber-900/60 bg-slate-950/70 px-2 py-1 text-sm text-amber-50 outline-none focus:border-amber-500"
                      />
                    </label>
                    <button type="submit" className={submitClass}>
                      Одобрить
                    </button>
                  </form>
                  <form action={rejectSessionReport.bind(null, selected.report.id)} className="mt-2">
                    <button
                      type="submit"
                      className="rounded-lg border border-red-800/60 px-3 py-1.5 text-xs text-red-300 transition hover:border-red-500 hover:text-red-200"
                    >
                      Отклонить
                    </button>
                  </form>
                </div>
              )}

              {isSAdmin && (
                <form
                  action={deleteSessionReport.bind(null, selected.report.id)}
                  className="mt-3"
                  onSubmit={(event) => {
                    if (!window.confirm("Удалить отчёт навсегда? Начисленный опыт будет откачен.")) {
                      event.preventDefault()
                    }
                  }}
                >
                  <button
                    type="submit"
                    className="rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-400 transition hover:border-red-500 hover:text-red-200"
                  >
                    Удалить отчёт
                  </button>
                </form>
              )}
            </div>
            <div className="h-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
          </div>
        </div>
      )}
    </>
  )
}
