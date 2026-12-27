"use client"

import { useCallback, useEffect, useState } from "react"

type Row = {
  id: string
  userId: string | null
  userName: string
  action: string
  target: string
  createdAt: string
}

type UserOption = {
  id: string
  name: string
  schoolNick: string | null
  email: string
}

type ResponseBody = {
  rows: Row[]
  total: number
  page: number
  pages: number
  users: UserOption[]
}

export default function ActionLogView() {
  const [q, setQ] = useState("")
  const [userId, setUserId] = useState("")
  const [page, setPage] = useState(1)
  const [data, setData] = useState<ResponseBody | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams({ page: String(page) })
      if (q.trim()) params.set("q", q.trim())
      if (userId) params.set("userId", userId)
      const res = await fetch(`/api/admin/action-logs?${params.toString()}`, {
        cache: "no-store",
      })
      if (!res.ok) throw new Error("Не удалось загрузить лог")
      setData((await res.json()) as ResponseBody)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка")
    } finally {
      setLoading(false)
    }
  }, [q, userId, page])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250)
    return () => window.clearTimeout(timer)
  }, [load])

  const rows = data?.rows ?? []
  const users = data?.users ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
          placeholder="Поиск по пользователю, действию или пути…"
          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
        />
        <select
          value={userId}
          onChange={(e) => {
            setUserId(e.target.value)
            setPage(1)
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
        >
          <option value="">Все пользователи</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name || u.schoolNick || u.email}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-200 transition hover:border-amber-500/60"
        >
          Обновить
        </button>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      <p className="text-xs text-slate-400">
        Записей: {data?.total ?? 0}
        {loading ? " · загрузка…" : ""}
      </p>

      <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900/60">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-xs text-slate-400">
              <th className="px-3 py-2">Время</th>
              <th className="px-3 py-2">Пользователь</th>
              <th className="px-3 py-2">Действие</th>
              <th className="px-3 py-2">Адрес</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-slate-500">
                  {loading ? "Загрузка…" : "Записей пока нет."}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-400">
                    {new Date(row.createdAt).toLocaleString("ru-RU")}
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-200">
                    {row.userName || "—"}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-amber-300">{row.action}</td>
                  <td className="break-all px-3 py-2 font-mono text-xs text-slate-400">
                    {row.target}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(data?.pages ?? 1) > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 disabled:opacity-40"
          >
            ← Назад
          </button>
          <span className="text-slate-400">
            {page} / {data?.pages}
          </span>
          <button
            type="button"
            disabled={page >= (data?.pages ?? 1)}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 disabled:opacity-40"
          >
            Вперёд →
          </button>
        </div>
      )}
    </div>
  )
}
