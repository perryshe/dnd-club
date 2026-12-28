import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { ArrowLeft, Shield } from "lucide-react"
import { ApproveButton } from "./approve-button"
import { DeleteButton } from "./delete-button"
import { setUserRole, resetUserPassword, rejectUser } from "./actions"
import { approveOneShot, rejectOneShot, deleteOneShot } from "@/lib/oneshot-actions"
import { approveSessionReport, rejectSessionReport } from "@/lib/report-actions"

export default async function AdminPage() {
  const session = await auth()
  if (!session?.user?.role || (session.user.role !== "admin" && session.user.role !== "sadmin")) {
    redirect("/login")
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  })

  const ROLE_RANK: Record<string, number> = { pending: 0, user: 1, admin: 2, sadmin: 3 }
  const actorRank = ROLE_RANK[session.user.role] ?? 0

  const oneShots = await prisma.campaign.findMany({
    where: { kind: "oneshot" },
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: { select: { name: true, email: true } },
      _count: { select: { characters: true } },
    },
  })
  const pendingOneShots = oneShots.filter((c) => c.status === "pending")

  const pendingReports = await prisma.sessionReport.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    include: {
      character: { select: { name: true } },
      campaign: { select: { name: true, slug: true } },
      author: { select: { name: true, email: true } },
      gameSession: { select: { title: true, date: true } },
    },
  })

  const statusLabel: Record<string, string> = {
    approved: "Одобрен",
    pending: "На модерации",
    rejected: "Отклонён",
  }
  const statusClass: Record<string, string> = {
    approved: "bg-green-900/50 text-green-300",
    pending: "bg-yellow-900/50 text-yellow-300",
    rejected: "bg-red-900/50 text-red-300",
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="container mx-auto px-4 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition"
        >
          <ArrowLeft size={20} />
          На главную
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Shield className="text-amber-400" size={32} />
            <h1 className="text-3xl font-bold">Админ-панель</h1>
          </div>
          {session.user.role === "sadmin" && (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/catalog"
                className="rounded-lg border border-amber-700/60 bg-amber-950/40 px-4 py-2 text-sm text-amber-200 transition hover:border-amber-500 hover:text-amber-100"
              >
                📚 Каталоги D&amp;D
              </Link>
              <Link
                href="/admin/logs"
                className="rounded-lg border border-cyan-700/60 bg-cyan-950/40 px-4 py-2 text-sm text-cyan-200 transition hover:border-cyan-500 hover:text-cyan-100"
              >
                📜 Лог действий
              </Link>
              <Link
                href="/admin/enemies"
                className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-4 py-2 text-sm text-rose-200 transition hover:border-rose-500 hover:text-rose-100"
              >
                ☠ Бестиарий
              </Link>
              <Link
                href="/table"
                className="rounded-lg border border-cyan-700/60 bg-cyan-950/40 px-4 py-2 text-sm text-cyan-200 transition hover:border-cyan-500 hover:text-cyan-100"
              >
                🗺 Стол мастера
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="container mx-auto px-4 pb-16">
        {session.user.role === "sadmin" && (
          <section className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-700/40 bg-amber-950/20 p-5">
            <div>
              <h2 className="text-lg font-bold text-amber-200">Каталоги D&amp;D</h2>
              <p className="text-xs text-amber-200/60">
                Редактор вещей, заклинаний и навыков D&amp;D 5e, из которых выбирают игроки в листах героев.
              </p>
            </div>
            <Link
              href="/admin/catalog"
              className="rounded-lg border border-amber-600/60 bg-amber-600/20 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:border-amber-400"
            >
              Открыть редактор
            </Link>
          </section>
        )}

        <section className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
          <h2 className="text-xl font-bold mb-4">Отчёты на проверке</h2>
          {pendingReports.length === 0 ? (
            <p className="text-sm text-slate-400">Новых отчётов нет.</p>
          ) : (
            <div className="space-y-3">
              {pendingReports.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-700 bg-slate-900/60 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/${r.campaign.slug}`}
                      className="font-bold text-amber-200 hover:text-amber-100"
                    >
                      {r.title}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {r.campaign.name} • Герой: {r.character.name} • Автор: {r.author.name} ({r.author.email})
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.gameSession
                        ? `Сессия: ${new Date(r.gameSession.date).toLocaleDateString("ru-RU")} — ${r.gameSession.title}`
                        : `Сессия: ${new Date(r.sessionDate).toLocaleDateString("ru-RU")}`}
                    </p>
                    {r.content && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{r.content}</p>
                    )}
                  </div>
                  <form
                    action={approveSessionReport.bind(null, r.id)}
                    className="flex items-center gap-2"
                  >
                    <label className="flex items-center gap-1 text-xs text-slate-400">
                      XP
                      <input
                        name="xp"
                        type="number"
                        min={0}
                        max={100000}
                        defaultValue={100}
                        className="w-20 rounded border border-slate-600 bg-slate-950 px-2 py-1 text-sm text-white"
                      />
                    </label>
                    <button className="rounded bg-green-700 px-3 py-1.5 text-sm transition hover:bg-green-600">
                      Одобрить
                    </button>
                  </form>
                  <form action={rejectSessionReport.bind(null, r.id)}>
                    <button className="rounded bg-red-800 px-3 py-1.5 text-sm transition hover:bg-red-700">
                      Отклонить
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
          <h2 className="text-xl font-bold mb-4">Заявки на вылазки</h2>
          {pendingOneShots.length === 0 ? (
            <p className="text-sm text-slate-400">Новых заявок нет.</p>
          ) : (
            <div className="space-y-3">
              {pendingOneShots.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-700 bg-slate-900/60 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <Link href={`/${c.slug}`} className="font-bold text-amber-200 hover:text-amber-100">
                      {c.name}
                    </Link>
                    <p className="text-xs text-slate-400">
                      Автор: {c.createdBy?.name || "—"} ({c.createdBy?.email || "—"})
                    </p>
                    {c.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{c.description}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <form action={approveOneShot.bind(null, c.id)}>
                      <button className="rounded bg-green-700 px-3 py-1.5 text-sm transition hover:bg-green-600">
                        Одобрить
                      </button>
                    </form>
                    <form action={rejectOneShot.bind(null, c.id)}>
                      <button className="rounded bg-red-800 px-3 py-1.5 text-sm transition hover:bg-red-700">
                        Отклонить
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
          <h2 className="text-xl font-bold mb-4">Все вылазки</h2>
          {oneShots.length === 0 ? (
            <p className="text-sm text-slate-400">Вылазок пока нет.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400">
                    <th className="px-2 py-2 text-left">Название</th>
                    <th className="px-2 py-2 text-left">Автор</th>
                    <th className="px-2 py-2 text-left">Статус</th>
                    <th className="px-2 py-2 text-left">Героев</th>
                    <th className="px-2 py-2 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {oneShots.map((c) => (
                    <tr key={c.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                      <td className="px-2 py-3">
                        <Link href={`/${c.slug}`} className="text-amber-200 hover:text-amber-100">
                          {c.name}
                        </Link>
                      </td>
                      <td className="px-2 py-3 text-slate-400">
                        {c.createdBy?.name || "—"}
                      </td>
                      <td className="px-2 py-3">
                        <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${statusClass[c.status] || "bg-slate-700 text-slate-300"}`}>
                          {statusLabel[c.status] || c.status}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-slate-400">{c._count.characters}</td>
                      <td className="px-2 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {c.status === "pending" && (
                            <form action={approveOneShot.bind(null, c.id)}>
                              <button className="rounded bg-green-700 px-2 py-1 text-xs transition hover:bg-green-600">
                                Одобрить
                              </button>
                            </form>
                          )}
                          {c.status !== "rejected" && (
                            <form action={rejectOneShot.bind(null, c.id)}>
                              <button className="rounded bg-slate-600 px-2 py-1 text-xs transition hover:bg-slate-500">
                                Отклонить
                              </button>
                            </form>
                          )}
                          <form action={deleteOneShot.bind(null, c.id)}>
                            <button className="rounded bg-red-800 px-2 py-1 text-xs transition hover:bg-red-700">
                              Удалить
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-xl font-bold mb-4">Пользователи</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 border-b border-slate-700">
                  <th className="text-left py-2 px-2">Email</th>
                  <th className="text-left py-2 px-2">Имя</th>
                  <th className="text-left py-2 px-2">Роль</th>
                  <th className="text-left py-2 px-2">Дата</th>
                  <th className="text-right py-2 px-2">Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user: any) => {
                  const canResetPassword =
                    user.id !== session.user.id && (ROLE_RANK[user.role] ?? 0) < actorRank
                  return (
                  <tr
                    key={user.id}
                    className="border-b border-slate-700/50 hover:bg-slate-700/30"
                  >
                    <td className="py-3 px-2">{user.email}</td>
                    <td className="py-3 px-2">{user.name}</td>
                    <td className="py-3 px-2">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          user.role === "sadmin"
                            ? "bg-purple-900/50 text-purple-300"
                            : user.role === "admin"
                              ? "bg-amber-900/50 text-amber-300"
                              : user.role === "user"
                                ? "bg-green-900/50 text-green-300"
                                : "bg-yellow-900/50 text-yellow-300"
                        }`}
                      >
                        {user.role === "sadmin"
                          ? "SAdmin"
                          : user.role === "admin"
                            ? "Админ"
                            : user.role === "user"
                              ? "Подтверждён"
                              : "Ожидает"}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-slate-400">
                      {new Date(user.createdAt).toLocaleDateString("ru-RU")}
                    </td>
                    <td className="py-3 px-2 text-right">
                      <div className="flex gap-2 justify-end">
                        {user.role === "pending" && (
                          <>
                            <ApproveButton userId={user.id} />
                            <form action={setUserRole.bind(null, user.id, "admin")}>
                              <button className="text-xs px-2 py-1 bg-amber-700 hover:bg-amber-600 rounded transition">
                                Сделать админом
                              </button>
                            </form>
                            {session.user.email === process.env.ADMIN_EMAIL && (
                              <form action={setUserRole.bind(null, user.id, "sadmin")}>
                                <button className="text-xs px-2 py-1 bg-purple-700 hover:bg-purple-600 rounded transition">
                                  Сделать SAdmin
                                </button>
                              </form>
                            )}
                          </>
                        )}
                        {user.role === "user" && (
                          <>
                            {session.user.email === process.env.ADMIN_EMAIL && (
                              <form action={setUserRole.bind(null, user.id, "sadmin")}>
                                <button className="text-xs px-2 py-1 bg-purple-700 hover:bg-purple-600 rounded transition">
                                  Сделать SAdmin
                                </button>
                              </form>
                            )}
                            <form action={setUserRole.bind(null, user.id, "admin")}>
                              <button className="text-xs px-2 py-1 bg-amber-700 hover:bg-amber-600 rounded transition">
                                Сделать админом
                              </button>
                            </form>
                            <form action={rejectUser.bind(null, user.id)}>
                              <button className="text-xs px-2 py-1 bg-slate-600 hover:bg-slate-500 rounded transition">
                                Заблокировать
                              </button>
                            </form>
                          </>
                        )}
                        {user.role === "admin" && session.user.id !== user.id && session.user.email === process.env.ADMIN_EMAIL && (
                          <form action={setUserRole.bind(null, user.id, "sadmin")}>
                            <button className="text-xs px-2 py-1 bg-purple-700 hover:bg-purple-600 rounded transition">
                              Сделать SAdmin
                            </button>
                          </form>
                        )}
                        {user.role === "admin" && session.user.id !== user.id && (
                          <form action={setUserRole.bind(null, user.id, "user")}>
                            <button className="text-xs px-2 py-1 bg-red-800 hover:bg-red-700 rounded transition">
                              Забрать админа
                            </button>
                          </form>
                        )}
                        {user.role === "sadmin" && session.user.id !== user.id && (
                          <form action={setUserRole.bind(null, user.id, "admin")}>
                            <button className="text-xs px-2 py-1 bg-red-800 hover:bg-red-700 rounded transition">
                              Понизить до админа
                            </button>
                          </form>
                        )}
                        {user.role !== "admin" && user.role !== "sadmin" && <DeleteButton userId={user.id} />}
                        {canResetPassword && (
                          <details className="relative">
                            <summary className="cursor-pointer list-none rounded bg-slate-700 px-2 py-1 text-xs transition hover:bg-slate-600 [&::-webkit-details-marker]:hidden">
                              Пароль
                            </summary>
                            <form
                              action={resetUserPassword.bind(null, user.id)}
                              className="absolute right-0 z-20 mt-1 flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 p-2 shadow-xl"
                            >
                              <input
                                name="password"
                                type="password"
                                minLength={6}
                                maxLength={128}
                                required
                                autoComplete="new-password"
                                placeholder="Новый пароль"
                                className="w-40 rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white outline-none focus:border-amber-500"
                              />
                              <button className="rounded bg-amber-600 px-2 py-1 text-xs transition hover:bg-amber-500">
                                OK
                              </button>
                            </form>
                          </details>
                        )}
                      </div>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}
