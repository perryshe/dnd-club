import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { createSessionReport } from "@/lib/report-actions"

const STATUS_LABEL: Record<string, string> = {
  pending: "На проверке",
  approved: "Одобрен",
  rejected: "Отклонён",
}
const STATUS_CLASS: Record<string, string> = {
  pending: "border-yellow-700/50 bg-yellow-950/40 text-yellow-300",
  approved: "border-green-700/50 bg-green-950/40 text-green-300",
  rejected: "border-red-700/50 bg-red-950/40 text-red-300",
}

function formatDate(value: Date): string {
  return new Date(value).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export default async function ReportsSection({
  slug,
  accent = "amber",
}: {
  slug: string
  accent?: "amber" | "cyan"
}) {
  const session = await auth()
  const campaign = await prisma.campaign.findUnique({ where: { slug } })
  if (!campaign) return null

  const isCyan = accent === "cyan"
  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "sadmin"
  const isApprovedUser = !!session?.user && session.user.role !== "pending"
  const isAuthor = session?.user?.id === campaign.createdById
  const canUse = isApprovedUser && (campaign.kind !== "oneshot" || campaign.status === "approved" || isAdmin || isAuthor)
  const currentUserId = session?.user?.id

  const [myCharacters, reports, sessions] = await Promise.all([
    currentUserId
      ? prisma.character.findMany({
          where: { campaignId: campaign.id, userId: currentUserId },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    prisma.sessionReport.findMany({
      where: {
        campaignId: campaign.id,
        ...(isAdmin ? {} : { OR: [{ status: "approved" }, ...(currentUserId ? [{ authorId: currentUserId }] : [])] }),
      },
      orderBy: { createdAt: "desc" },
      include: {
        character: { select: { name: true } },
        author: { select: { name: true } },
        reviewedBy: { select: { name: true } },
        gameSession: { select: { title: true, date: true } },
      },
    }),
    prisma.status.findMany({
      where: { campaignId: campaign.id, status: "done" },
      orderBy: { date: "desc" },
      select: { id: true, title: true, date: true },
    }),
  ])

  const titleClass = isCyan ? "text-cyan-100" : "text-amber-100"
  const sectionTitleClass = isCyan ? "section-title-neon" : "section-title-medieval"
  const dividerClass = isCyan ? "cyber-divider" : "medieval-divider"
  const inputClass = `w-full rounded-lg border bg-slate-900 px-3 py-2 text-sm text-white outline-none ${
    isCyan ? "border-slate-700 focus:border-cyan-500" : "border-slate-700 focus:border-amber-500"
  }`
  const buttonClass = isCyan
    ? "rounded-lg bg-gradient-to-r from-cyan-700 to-purple-800 px-4 py-2 text-sm transition hover:from-cyan-600 hover:to-purple-700"
    : "rounded-lg bg-gradient-to-r from-amber-700 to-amber-800 px-4 py-2 text-sm transition hover:from-amber-600 hover:to-amber-700"

  return (
    <section id="reports">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className={`${sectionTitleClass} flex items-center gap-3 text-2xl`}>
          <span
            className={`text-2xl ${
              isCyan
                ? "text-cyan-400/80 drop-shadow-[0_0_8px_rgba(34,211,238,0.4)]"
                : "text-amber-400/90 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]"
            }`}
          >
            ★
          </span>
          Отчёты о сессиях
        </h2>
        <span className="text-xs text-slate-400">
          +0,5 <span className={isCyan ? "text-cyan-400/80" : "text-amber-400/80"}>★</span> к славе за каждый отчёт
        </span>
      </div>
      <div className={`${dividerClass} mb-6`} />

      {canUse && (
        <div className="mb-8 rounded-xl border border-slate-700 bg-slate-800/60 p-5">
          <h3 className={`mb-1 font-bold ${titleClass}`}>Новый отчёт</h3>
          <p className="mb-4 text-xs text-slate-400">
            Один отчёт на сессию от каждого героя. Он даёт +0,5 звезды к славе;
            админ проверит отчёт и начислит опыт.
          </p>

          {sessions.length === 0 ? (
            <p className="text-sm text-slate-400">
              Сначала добавьте проведённую сессию в летопись кампании.
            </p>
          ) : myCharacters.length === 0 ? (
            <p className="text-sm text-slate-400">
              Сначала создайте героя в этой кампании — отчёт привязывается к персонажу.
            </p>
          ) : (
            <form action={createSessionReport.bind(null, campaign.slug)} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">Персонаж</span>
                  <select name="characterId" required defaultValue={myCharacters[0]?.id} className={inputClass}>
                    {myCharacters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">Сессия</span>
                  <select name="gameSessionId" required className={inputClass}>
                    {sessions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {formatDate(item.date)} — {item.title.length > 60 ? `${item.title.slice(0, 59)}…` : item.title}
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
              <button type="submit" className={buttonClass}>
                Отправить на проверку
              </button>
            </form>
          )}
        </div>
      )}

      {reports.length === 0 ? (
        <p className="text-sm text-slate-500">Пока нет отчётов.</p>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <details
              key={report.id}
              className="group rounded-xl border border-slate-700 bg-slate-800/50 p-4 transition hover:border-slate-600"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 [&::-webkit-details-marker]:hidden">
                <span className={`min-w-0 flex-1 font-bold ${titleClass}`}>{report.title}</span>
                <span className="text-xs text-slate-400">
                  {report.gameSession
                    ? `${formatDate(report.gameSession.date)} · ${report.gameSession.title}`
                    : formatDate(report.sessionDate)}
                </span>
                <span className="rounded border border-slate-600 bg-slate-900 px-2 py-0.5 text-xs text-slate-300">
                  {report.character.name}
                </span>
                <span className={`rounded border px-2 py-0.5 text-xs ${STATUS_CLASS[report.status] || "border-slate-700 text-slate-400"}`}>
                  {STATUS_LABEL[report.status] || report.status}
                </span>
                {report.status === "approved" && (
                  <span className="rounded border border-green-700/50 bg-green-950/40 px-2 py-0.5 text-xs text-green-300">
                    +{report.xpAwarded} XP
                  </span>
                )}
              </summary>
              <div className="mt-3 border-t border-slate-700/60 pt-3 text-sm text-slate-300">
                <p className="mb-2 text-xs text-slate-500">
                  Автор: {report.author.name}
                  {report.reviewedBy ? ` • Проверил: ${report.reviewedBy.name}` : ""}
                </p>
                <p className="whitespace-pre-wrap">{report.content || "Без описания."}</p>
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  )
}
