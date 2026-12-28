"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Crosshair,
  Hand,
  MapPin,
  RefreshCw,
  Send,
  Skull,
  Trash2,
  Users,
  ZoomIn,
} from "lucide-react"
import {
  addEnemyToken,
  addHeroToken,
  addMapMark,
  clearTableTerrain,
  getMasterTableState,
  listEnemyCatalog,
  listMessages,
  loadCampaign,
  moveToken,
  paintTableCells,
  removeMapMark,
  removeToken,
  resetTurn,
  saveTableMap,
  saveTableSettings,
  sendMessage,
  setEnemyHp,
  setEnemyReveal,
  toggleDash,
} from "@/lib/table-actions"
import { generateEnemies } from "@/lib/enemy-actions"
import TableBoard, { type BrushTool } from "@/components/table-board"
import {
  REVEAL_LABELS,
  TERRAIN_INFO,
  remainingFeet,
  tokenColors,
  type MarkData,
  type MessageData,
  type TableData,
  type TerrainKind,
  type TerrainMap,
  type TokenData,
} from "@/lib/table-types"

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

type EnemyCatalogItem = {
  id: string
  name: string
  race: string
  class: string
  level: number
  enemyKind: string
  hp: number
  maxHp: number
  ac: number
  speed: number
}

const MARK_ICONS = ["📍", "❗", "💎", "🚪", "🔥", "🗝️", "👣", "⚔️"]
const BRUSHES: { id: BrushTool; label: string; hint: string }[] = [
  { id: null, label: "Ход / выбор", hint: "Клик по клетке двигает выбранного героя" },
  { id: "wall", label: "✕ Стена", hint: "Непроходимо" },
  { id: "difficult", label: "≈ Трудная", hint: "10 фт за клетку" },
  { id: "trap", label: "⚡ Ловушка", hint: "1d6 урона при входе" },
  { id: "pit", label: "▼ Яма", hint: "Непроходимо, падение" },
  { id: "erase", label: "Ластик", hint: "Стереть раскраску клетки" },
  { id: "mark", label: "Отметка", hint: "Поставить метку на клетку" },
  { id: "pan", label: "Панорама", hint: "Перетаскивать карту мышью" },
]

export default function TableClient({
  table: initialTable,
  tokens: initialTokens,
  marks: initialMarks,
  messages: initialMessages,
  campaigns,
  enemies: initialEnemies,
}: {
  table: TableData
  tokens: TokenData[]
  marks: MarkData[]
  messages: MessageData[]
  campaigns: CampaignData[]
  enemies: EnemyCatalogItem[]
}) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const [saving, setSaving] = useState(false)
  const [campaignId, setCampaignId] = useState(initialTable.campaignId ?? "")

  const [tokens, setTokens] = useState(initialTokens)
  const [marks, setMarks] = useState(initialMarks)
  const [messages, setMessages] = useState(initialMessages)
  const [terrain, setTerrain] = useState<TerrainMap>(initialTable.terrain)
  const [enemies, setEnemies] = useState(initialEnemies)

  const [cols, setCols] = useState(initialTable.cols)
  const [rows, setRows] = useState(initialTable.rows)
  const [cellSize, setCellSize] = useState(initialTable.cellSize)
  const [mapScale, setMapScale] = useState(initialTable.mapScale)
  const [mapX, setMapX] = useState(initialTable.mapX)
  const [mapY, setMapY] = useState(initialTable.mapY)

  const [brush, setBrush] = useState<BrushTool>(null)
  const [markIcon, setMarkIcon] = useState(MARK_ICONS[0])

  const chatRef = useRef<HTMLDivElement>(null)
  const pendingPaint = useRef<Map<string, TerrainKind | null>>(new Map())
  const paintedInStroke = useRef<Set<string>>(new Set())

  const table: TableData = {
    ...initialTable,
    cols,
    rows,
    cellSize,
    mapScale,
    mapX,
    mapY,
    terrain,
  }

  const selected = tokens.find((token) => token.id === selectedId) ?? null
  const campaign = campaigns.find((item) => item.id === campaignId) ?? null
  const onTable = new Set(tokens.map((token) => token.characterId).filter(Boolean) as string[])
  const heroTokens = tokens.filter((token) => !token.isEnemy)
  const enemyTokens = tokens.filter((token) => token.isEnemy)

  const refreshState = useCallback(async () => {
    try {
      const state = await getMasterTableState(initialTable.id)
      setTokens(state.tokens)
      setMarks(state.marks)
      setMessages(state.messages)
      setTerrain(state.table.terrain)
      setEnemies(await listEnemyCatalog())
    } catch {
      /* поллинг не должен ломать стол */
    }
  }, [initialTable.id])

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const state = await getMasterTableState(initialTable.id)
        setTokens(state.tokens)
        setMarks(state.marks)
        setMessages(state.messages)
        if (pendingPaint.current.size === 0) setTerrain(state.table.terrain)
      } catch {
        /* тихо */
      }
    }, 6000)
    return () => clearInterval(timer)
  }, [initialTable.id])

  useEffect(() => {
    const flush = () => {
      paintedInStroke.current.clear()
      if (pendingPaint.current.size === 0) return
      const updates = Array.from(pendingPaint.current.entries()).map(([key, kind]) => {
        const [x, y] = key.split(":").map(Number)
        return { x, y, terrain: kind }
      })
      pendingPaint.current.clear()
      paintTableCells(initialTable.id, updates).catch(() => setNotice("Не удалось сохранить раскраску клеток"))
    }
    window.addEventListener("pointerup", flush)
    return () => window.removeEventListener("pointerup", flush)
  }, [initialTable.id])

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight })
  }, [messages.length])

  async function handleCellClick(x: number, y: number) {
    if (!brush && !selected) {
      setNotice("Сначала выберите героя или врага в списке.")
      return
    }
    if (!selected) return
    const result = await moveToken(selected.id, x, y)
    setNotice(result.message)
    if (result.ok) await refreshState()
  }

  function handlePaintCell(x: number, y: number) {
    const key = `${x}:${y}`
    if (paintedInStroke.current.has(key)) return
    paintedInStroke.current.add(key)
    const kind: TerrainKind | null =
      brush === "erase" ? null : brush === "wall" || brush === "difficult" || brush === "trap" || brush === "pit" ? brush : null
    pendingPaint.current.set(key, kind)
    setTerrain((previous) => {
      const next = { ...previous }
      if (kind === null) delete next[key]
      else next[key] = kind
      return next
    })
  }

  async function handleMarkCell(x: number, y: number) {
    const formData = new FormData()
    formData.set("x", String(x))
    formData.set("y", String(y))
    formData.set("icon", markIcon)
    await addMapMark(table.id, formData)
    await refreshState()
  }

  async function handleClearTerrain() {
    if (!confirm("Стереть всю раскраску клеток на карте?")) return
    await clearTableTerrain(table.id)
    setTerrain({})
    setNotice("Раскраска клеток очищена.")
    await refreshState()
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
      await refreshState()
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось загрузить кампанию")
    }
    setSaving(false)
  }

  async function handleAddHero(characterId: string) {
    try {
      await addHeroToken(table.id, characterId)
      await refreshState()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось добавить героя")
    }
  }

  async function handleAddEnemy(characterId: string) {
    try {
      await addEnemyToken(table.id, characterId)
      setNotice("Враг выставлен на стол.")
      await refreshState()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось выставить врага")
    }
  }

  async function handleGenerateEnemies() {
    setSaving(true)
    try {
      const formData = new FormData()
      formData.set("count", "1")
      const created = await generateEnemies(formData)
      setNotice(`Сгенерирован враг: ${created[0]?.name ?? "?"}.`)
      await refreshState()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось сгенерировать врага")
    }
    setSaving(false)
  }

  async function handleDash(tokenId: string) {
    const result = await toggleDash(tokenId)
    setNotice(result.message)
    if (result.ok) await refreshState()
  }

  async function handleRemove(tokenId: string) {
    const token = tokens.find((item) => item.id === tokenId)
    if (!confirm(`Убрать ${token?.name ?? "токен"} со стола?`)) return
    await removeToken(tokenId)
    if (selectedId === tokenId) setSelectedId(null)
    await refreshState()
  }

  async function handleReveal(tokenId: string, level: number) {
    await setEnemyReveal(tokenId, level)
    await refreshState()
  }

  async function handleEnemyHp(tokenId: string, hp: number) {
    await setEnemyHp(tokenId, hp)
    await refreshState()
  }

  async function handleRemoveMark(markId: string) {
    await removeMapMark(markId)
    await refreshState()
  }

  async function handleResetTurn() {
    await resetTurn(table.id)
    setNotice("Новый ход: скорость, рывок, бусинки пути и действие восстановлены.")
    await refreshState()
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
              Карта, клетки местности, герои и враги, путь с бусинками, раскрытие врагов и чат.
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
              href="/table/play"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-700/60 bg-cyan-950/40 px-3 py-2 text-xs text-cyan-200 transition hover:border-cyan-500"
            >
              Вид героя
            </Link>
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
                  Сетка {cols}×{rows} · клетка {cellSize}px · масштаб {mapScale.toFixed(2)}× · 1 клетка = 5 фт
                </span>
              </div>

              <div className="mb-2 flex flex-wrap gap-1.5">
                {BRUSHES.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    title={item.hint}
                    onClick={() => {
                      setBrush(item.id)
                      if (item.id !== "mark") paintedInStroke.current.clear()
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] transition ${
                      brush === item.id
                        ? "border-amber-400 bg-amber-700/30 text-amber-100"
                        : "border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-500 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                {brush === "mark" && (
                  <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/60 px-1.5 py-0.5">
                    {MARK_ICONS.map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setMarkIcon(icon)}
                        className={`rounded px-1 text-sm ${markIcon === icon ? "bg-amber-700/40" : "hover:bg-slate-800"}`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                )}
                {Object.keys(terrain).length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTerrain}
                    className="ml-auto inline-flex items-center gap-1 rounded-md border border-rose-800/60 px-2 py-1 text-[11px] text-rose-300 hover:border-rose-500"
                  >
                    <Trash2 size={11} />
                    Очистить клетки
                  </button>
                )}
              </div>

              <TableBoard
                table={table}
                tokens={tokens}
                marks={marks}
                mode="master"
                selectedId={selectedId}
                brush={brush}
                markIcon={markIcon}
                onCellClick={handleCellClick}
                onSelectToken={(token) => {
                  setSelectedId(token.id)
                  setNotice(`${token.name}: осталось ${remainingFeet(token)} фт.`)
                }}
                onPaintCell={handlePaintCell}
                onMarkCell={handleMarkCell}
                onRemoveMark={handleRemoveMark}
                onPan={(x, y) => {
                  setMapX(x)
                  setMapY(y)
                }}
                onSetReveal={handleReveal}
                onSetHp={handleEnemyHp}
                onToggleDash={handleDash}
                onRemoveToken={handleRemove}
              />

              <p className="mt-2 text-[11px] text-slate-500">
                {brush
                  ? `${BRUSHES.find((item) => item.id === brush)?.hint}. Зажмите и ведите мышью, чтобы закрасить несколько клеток.`
                  : "Выберите героя и кликните клетку. Путь строится по клеткам, объезжая стены и ямы; ловушки наносят 1d6, трудная местность стоит 10 фт. Дорожка отмечается бусинками."}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Crosshair size={15} className="text-cyan-400" />
                Герои на столе ({heroTokens.length})
              </div>
              {heroTokens.length === 0 ? (
                <p className="text-sm text-slate-500">Пока пусто. Загрузите кампанию или добавьте героя вручную.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {heroTokens.map((token) => {
                    const isSelected = token.id === selectedId
                    return (
                      <div
                        key={token.id}
                        className={`rounded-lg border p-2 transition ${
                          isSelected ? "border-amber-500/70 bg-amber-950/20" : "border-slate-700 bg-slate-950/50"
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
                            <span className="block truncate text-sm font-semibold text-slate-100">{token.name}</span>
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
                            onClick={() => handleDash(token.id)}
                            className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-cyan-300 transition hover:border-cyan-600"
                          >
                            {token.dashUsed ? "Без рывка" : "Рывок"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(token.id)}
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

            <div className="rounded-xl border border-rose-900/50 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-rose-200">
                <Skull size={15} className="text-rose-400" />
                Враги на столе ({enemyTokens.length})
              </div>
              {enemyTokens.length === 0 ? (
                <p className="text-sm text-slate-500">Выставьте врагов из каталога справа или сгенерируйте новых.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {enemyTokens.map((token) => (
                    <div
                      key={token.id}
                      className={`rounded-lg border p-2 transition ${
                        token.id === selectedId ? "border-rose-500/70 bg-rose-950/20" : "border-slate-700 bg-slate-950/50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(token.id)}
                        className="flex w-full items-center gap-2 text-left"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-rose-500 bg-rose-950 text-sm">
                          ☠
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-slate-100">{token.name}</span>
                          <span className="block text-[11px] text-slate-400">
                            {token.enemy ? `${token.enemy.hp}/${token.enemy.maxHp} HP · КД ${token.enemy.ac}` : "Враг"} ·
                            раскрытие {token.revealLevel}%
                          </span>
                        </span>
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {[0, 5, 20, 50, 70, 95].map((level) => (
                          <button
                            key={level}
                            type="button"
                            title={REVEAL_LABELS[level]}
                            onClick={() => handleReveal(token.id, level)}
                            className={`rounded border px-1.5 py-0.5 text-[10px] ${
                              token.revealLevel === level
                                ? "border-amber-400 bg-amber-700/30 text-amber-100"
                                : "border-slate-700 text-slate-400 hover:border-amber-600"
                            }`}
                          >
                            {level}%
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => handleRemove(token.id)}
                          className="ml-auto rounded px-1.5 py-0.5 text-[10px] text-red-400 hover:text-red-300"
                        >
                          Убрать
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-rose-900/50 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                  <Skull size={15} className="text-rose-400" />
                  Бестиарий
                </div>
                <Link href="/admin/enemies" className="text-[11px] text-rose-300 hover:text-rose-100">
                  Каталог →
                </Link>
              </div>
              <button
                type="button"
                onClick={handleGenerateEnemies}
                disabled={saving}
                className="mb-2 w-full rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold transition hover:bg-rose-600 disabled:opacity-50"
              >
                🎲 Случайно сгенерировать врага
              </button>
              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {enemies.length === 0 ? (
                  <p className="text-xs text-slate-500">Каталог пуст — сгенерируйте первого врага.</p>
                ) : (
                  enemies.map((enemy) => {
                    const onBoard = enemyTokens.some((token) => token.characterId === enemy.id)
                    return (
                      <div
                        key={enemy.id}
                        className="flex items-center gap-2 rounded border border-slate-800 bg-slate-950/50 px-2 py-1"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs text-slate-200">{enemy.name}</span>
                          <span className="block text-[10px] text-slate-500">
                            {enemy.enemyKind} · {enemy.hp}/{enemy.maxHp} HP · КД {enemy.ac}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddEnemy(enemy.id)}
                          className="rounded border border-rose-700/60 px-1.5 py-0.5 text-[10px] text-rose-200 transition hover:border-rose-500"
                          title={onBoard ? "Переставить на стол" : "Выставить на стол"}
                        >
                          {onBoard ? "перест." : "+ стол"}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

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
              <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Hand size={14} className="text-emerald-400" />
                Масштаб и размеры
              </div>
              <label className="block text-[11px] text-slate-400">
                Масштаб карты и сетки: <span className="font-mono text-slate-200">{mapScale.toFixed(2)}×</span>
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
              <div className="pt-1 text-[10px] text-slate-500">
                Легенда: {Object.entries(TERRAIN_INFO).map(([key, info]) => `${info.short} ${info.title} (${info.hint})`).join(" · ")}
              </div>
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
                <div className="mt-3 max-h-40 space-y-1 overflow-y-auto pr-1">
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
                        <span className="truncate text-[11px] font-semibold text-cyan-300">{message.authorName}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-600">
                          {new Date(message.createdAt).toLocaleTimeString("ru-RU", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-xs text-slate-300">{message.body}</p>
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
