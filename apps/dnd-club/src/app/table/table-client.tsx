"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Crosshair,
  MapPin,
  RefreshCw,
  Send,
  Users,
  ZoomIn,
} from "lucide-react"
import {
  addHeroToken,
  listMessages,
  loadCampaign,
  moveToken,
  removeToken,
  resetTurn,
  saveTableMap,
  saveTableSettings,
  sendMessage,
  toggleDash,
} from "@/lib/table-actions"

type TableData = {
  id: string
  campaignId: string | null
  mapUrl: string
  mapScale: number
  mapX: number
  mapY: number
  cols: number
  rows: number
  cellSize: number
}

type TokenData = {
  id: string
  characterId: string | null
  name: string
  avatarUrl: string
  color: string
  x: number
  y: number
  speed: number
  movedFeet: number
  dashUsed: boolean
  actionUsed: boolean
  bonusUsed: boolean
  note: string
}

type MessageData = {
  id: string
  authorName: string
  body: string
  createdAt: string
}

type CampaignData = {
  id: string
  name: string
  kind: string
  characters: {
    id: string
    name: string
    className: string
    level: number
    avatarUrl: string
    speed: number
  }[]
}

const tokenColors: Record<string, string> = {
  amber: "border-amber-400 bg-amber-950/80 text-amber-200",
  cyan: "border-cyan-400 bg-cyan-950/80 text-cyan-200",
  emerald: "border-emerald-400 bg-emerald-950/80 text-emerald-200",
  rose: "border-rose-400 bg-rose-950/80 text-rose-200",
  violet: "border-violet-400 bg-violet-950/80 text-violet-200",
  orange: "border-orange-400 bg-orange-950/80 text-orange-200",
  lime: "border-lime-400 bg-lime-950/80 text-lime-200",
  sky: "border-sky-400 bg-sky-950/80 text-sky-200",
}

function remainingFeet(token: TokenData): number {
  const budget = (token.speed > 0 ? token.speed : 30) * (token.dashUsed ? 2 : 1)
  return Math.max(0, budget - token.movedFeet)
}

export default function TableClient({
  table,
  tokens,
  messages: initialMessages,
  campaigns,
}: {
  table: TableData
  tokens: TokenData[]
  messages: MessageData[]
  campaigns: CampaignData[]
}) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const [saving, setSaving] = useState(false)
  const [campaignId, setCampaignId] = useState(table.campaignId ?? "")
  const [messages, setMessages] = useState(initialMessages)

  const [cols, setCols] = useState(table.cols)
  const [rows, setRows] = useState(table.rows)
  const [cellSize, setCellSize] = useState(table.cellSize)
  const [mapScale, setMapScale] = useState(table.mapScale)
  const [mapX, setMapX] = useState(table.mapX)
  const [mapY, setMapY] = useState(table.mapY)

  const chatRef = useRef<HTMLDivElement>(null)

  const selected = tokens.find((token) => token.id === selectedId) ?? null
  const campaign = campaigns.find((item) => item.id === campaignId) ?? null
  const onTable = new Set(tokens.map((token) => token.characterId).filter(Boolean) as string[])
  const width = cols * cellSize
  const height = rows * cellSize

  useEffect(() => {
    let active = true
    const tick = async () => {
      try {
        const data = await listMessages(table.id)
        if (active) setMessages(data)
      } catch {
        /* тихо: поллинг не должен ломать стол */
      }
    }
    const timer = setInterval(tick, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [table.id])

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight })
  }, [messages.length])

  async function handleBoardClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!selected) {
      setNotice("Сначала выберите героя в списке справа.")
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left) / cellSize)
    const y = Math.floor((event.clientY - rect.top) / cellSize)
    if (x < 0 || y < 0 || x >= cols || y >= rows) return
    const result = await moveToken(selected.id, x, y)
    setNotice(result.message)
    if (result.ok) router.refresh()
  }

  async function handleSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const formData = new FormData()
      formData.set("cols", String(cols))
      formData.set("rows", String(rows))
      formData.set("cellSize", String(cellSize))
      formData.set("mapScale", String(mapScale))
      formData.set("mapX", String(mapX))
      formData.set("mapY", String(mapY))
      await saveTableSettings(table.id, formData)
      setNotice("Настройки стола сохранены.")
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось сохранить настройки")
    }
    setSaving(false)
  }

  async function handleMapUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setSaving(true)
    try {
      await saveTableMap(table.id, new FormData(form))
      form.reset()
      setNotice("Карта загружена.")
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось загрузить карту")
    }
    setSaving(false)
  }

  async function handleLoadCampaign() {
    if (!campaignId) {
      setNotice("Выберите кампанию.")
      return
    }
    setSaving(true)
    try {
      await loadCampaign(table.id, campaignId)
      setNotice("Кампания загружена, герои выставлены на стол.")
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось загрузить кампанию")
    }
    setSaving(false)
  }

  async function handleAddHero(characterId: string) {
    try {
      await addHeroToken(table.id, characterId)
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось добавить героя")
    }
  }

  async function handleDash(token: TokenData) {
    const result = await toggleDash(token.id)
    setNotice(result.message)
    if (result.ok) router.refresh()
  }

  async function handleRemove(token: TokenData) {
    if (!confirm(`Убрать ${token.name} со стола?`)) return
    await removeToken(token.id)
    if (selectedId === token.id) setSelectedId(null)
    router.refresh()
  }

  async function handleResetTurn() {
    await resetTurn(table.id)
    setNotice("Новый ход: скорость, рывок и действие восстановлены.")
    router.refresh()
  }

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    if (!String(formData.get("body") || "").trim()) return
    await sendMessage(table.id, formData)
    form.reset()
    setMessages(await listMessages(table.id))
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="container mx-auto max-w-7xl px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/admin"
              className="mb-2 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
            >
              <ArrowLeft size={16} />
              В админку
            </Link>
            <h1 className="text-2xl font-black text-amber-100">Стол мастера</h1>
            <p className="text-xs text-slate-500">
              Тестовый режим для садмина: карта, герои, скорость и рывок по правилам 5e.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetTurn}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-200 transition hover:border-amber-500"
            >
              <RefreshCw size={13} />
              Новый ход
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 transition hover:text-white"
            >
              На главную
            </Link>
          </div>
        </div>

        {notice && (
          <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-amber-800/50 bg-amber-950/30 px-3 py-2 text-sm text-amber-100">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} className="text-amber-400 hover:text-amber-200">
              ×
            </button>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <MapPin size={15} className="text-amber-400" />
                  Карта
                  {selected && (
                    <span className="rounded-full border border-amber-700/60 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
                      Выбран: {selected.name}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">
                  Сетка {cols}×{rows} · клетка {cellSize}px · 1 клетка = 5 фт
                </span>
              </div>

              <div className="max-h-[68vh] overflow-auto rounded-lg border border-slate-800 bg-slate-950">
                <div
                  onClick={handleBoardClick}
                  className="relative cursor-crosshair"
                  style={{ width, height, minWidth: width, minHeight: height }}
                >
                  {table.mapUrl ? (
                    <img
                      src={table.mapUrl}
                      alt="Карта"
                      draggable={false}
                      className="pointer-events-none absolute left-0 top-0 select-none"
                      style={{
                        width,
                        height,
                        objectFit: "cover",
                        transform: `translate(${mapX}px, ${mapY}px) scale(${mapScale})`,
                        transformOrigin: "top left",
                        opacity: 0.9,
                      }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-600">
                      Загрузите карту в блоке справа
                    </div>
                  )}

                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage:
                        "linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)",
                      backgroundSize: `${cellSize}px ${cellSize}px`,
                    }}
                  />

                  {tokens.map((token) => {
                    const isSelected = token.id === selectedId
                    return (
                      <button
                        key={token.id}
                        type="button"
                        title={`${token.name} · ${remainingFeet(token)} фт осталось`}
                        onClick={(event) => {
                          event.stopPropagation()
                          setSelectedId(token.id)
                          setNotice(`${token.name}: осталось ${remainingFeet(token)} фт.`)
                        }}
                        className={`absolute flex items-center justify-center rounded-full border-2 shadow-lg transition hover:scale-105 ${
                          tokenColors[token.color] ?? tokenColors.amber
                        } ${isSelected ? "z-20 ring-4 ring-amber-300/80" : "z-10"}`}
                        style={{
                          left: token.x * cellSize + 3,
                          top: token.y * cellSize + 3,
                          width: cellSize - 6,
                          height: cellSize - 6,
                        }}
                      >
                        {token.avatarUrl ? (
                          <img
                            src={token.avatarUrl}
                            alt=""
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-black">{token.name.charAt(0)}</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <p className="mt-2 text-[11px] text-slate-500">
                Выберите героя справа и кликните клетку. До скорости — обычное движение; дальше
                автоматически тратится рывок (действие). Свыше 2× скорости 5e не разрешает.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Crosshair size={15} className="text-cyan-400" />
                Герои на столе
              </div>
              {tokens.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Пока пусто. Загрузите кампанию или добавьте героя вручную.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {tokens.map((token) => {
                    const isSelected = token.id === selectedId
                    return (
                      <div
                        key={token.id}
                        className={`rounded-lg border p-2 transition ${
                          isSelected
                            ? "border-amber-500/70 bg-amber-950/20"
                            : "border-slate-700 bg-slate-950/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(token.id)}
                          className="flex w-full items-center gap-2 text-left"
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${
                              tokenColors[token.color] ?? tokenColors.amber
                            }`}
                          >
                            {token.avatarUrl ? (
                              <img src={token.avatarUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-xs font-black">{token.name.charAt(0)}</span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-slate-100">
                              {token.name}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              Скорость {token.speed} фт · осталось {remainingFeet(token)} фт
                            </span>
                          </span>
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {token.dashUsed && (
                            <span className="rounded border border-amber-700/60 bg-amber-950/50 px-1.5 py-0.5 text-[10px] text-amber-300">
                              Рывок
                            </span>
                          )}
                          {token.actionUsed && (
                            <span className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                              Действие
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDash(token)}
                            className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-cyan-300 transition hover:border-cyan-600"
                          >
                            {token.dashUsed ? "Без рывка" : "Рывок"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(token)}
                            className="ml-auto rounded px-1.5 py-0.5 text-[10px] text-red-400 transition hover:text-red-300"
                          >
                            Убрать
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <form onSubmit={handleMapUpload} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <ZoomIn size={15} className="text-emerald-400" />
                Карта и сетка
              </div>
              <input
                name="map"
                type="file"
                accept="image/*"
                className="mb-2 w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-700 file:px-2 file:py-1 file:text-xs file:text-white"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-emerald-700 px-3 py-1.5 text-xs transition hover:bg-emerald-600 disabled:opacity-50"
              >
                Загрузить карту
              </button>
            </form>

            <form onSubmit={handleSettings} className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-1 text-sm font-semibold text-slate-200">Масштаб и размеры</div>
              <label className="block text-[11px] text-slate-400">
                Масштаб карты: <span className="font-mono text-slate-200">{mapScale.toFixed(2)}×</span>
                <input
                  type="range"
                  min={0.25}
                  max={3}
                  step={0.05}
                  value={mapScale}
                  onChange={(event) => setMapScale(Number(event.target.value))}
                  className="mt-1 w-full accent-emerald-500"
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-slate-400">
                  Колонки
                  <input
                    type="number"
                    min={4}
                    max={80}
                    value={cols}
                    onChange={(event) => setCols(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
                <label className="text-[11px] text-slate-400">
                  Ряды
                  <input
                    type="number"
                    min={4}
                    max={60}
                    value={rows}
                    onChange={(event) => setRows(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
                <label className="text-[11px] text-slate-400">
                  Клетка, px
                  <input
                    type="number"
                    min={24}
                    max={96}
                    value={cellSize}
                    onChange={(event) => setCellSize(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400">
                  Сдвиг X
                  <input
                    type="number"
                    value={mapX}
                    onChange={(event) => setMapX(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
                <label className="text-[11px] text-slate-400">
                  Сдвиг Y
                  <input
                    type="number"
                    value={mapY}
                    onChange={(event) => setMapY(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-slate-700 px-3 py-1.5 text-xs transition hover:bg-slate-600 disabled:opacity-50"
              >
                Сохранить сетку
              </button>
            </form>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Users size={15} className="text-cyan-400" />
                Кампания
              </div>
              <select
                value={campaignId}
                onChange={(event) => setCampaignId(event.target.value)}
                className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              >
                <option value="">Выберите кампанию</option>
                {campaigns.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.characters.length} гер.
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleLoadCampaign}
                disabled={saving || !campaignId}
                className="w-full rounded-lg bg-cyan-700 px-3 py-1.5 text-xs transition hover:bg-cyan-600 disabled:opacity-50"
              >
                Загрузить кампанию с героями
              </button>
              {campaign && (
                <div className="mt-3 space-y-1">
                  {campaign.characters.map((character) => {
                    const added = onTable.has(character.id)
                    return (
                      <div
                        key={character.id}
                        className="flex items-center gap-2 rounded border border-slate-800 bg-slate-950/50 px-2 py-1"
                      >
                        <span className="min-w-0 flex-1 truncate text-xs text-slate-300">
                          {character.name}
                          <span className="ml-1 text-[10px] text-slate-500">
                            {character.className} {character.level}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => handleAddHero(character.id)}
                          className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-cyan-300 transition enabled:hover:border-cyan-600 disabled:opacity-40"
                          title={added ? "Уже на столе" : "Добавить на стол"}
                        >
                          {added ? "на столе" : "+"}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 text-sm font-semibold text-slate-200">Внутренний чат</div>
              <div ref={chatRef} className="mb-2 max-h-64 space-y-2 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500">Сообщений пока нет.</p>
                ) : (
                  messages.map((message) => (
                    <div key={message.id} className="rounded-lg bg-slate-950/70 px-2 py-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[11px] font-semibold text-cyan-300">
                          {message.authorName}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-600">
                          {new Date(message.createdAt).toLocaleTimeString("ru-RU", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-xs text-slate-300">
                        {message.body}
                      </p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  name="body"
                  maxLength={1000}
                  placeholder="Сообщение столу…"
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-600"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-700 px-2.5 py-1.5 text-xs transition hover:bg-cyan-600"
                >
                  <Send size={12} />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
