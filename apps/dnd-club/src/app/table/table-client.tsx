"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Crosshair,
  Dices,
  Hand,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Skull,
  Trash2,
  Users,
  ZoomIn,
} from "lucide-react"
import {
  addEnemyToken,
  addHeroToken,
  addMapMark,
  clearTableElements,
  clearTableTerrain,
  getMasterTableState,
  listEnemyCatalog,
  listMessages,
  loadCampaign,
  moveToken,
  paintTableCells,
  removeMapMark,
  removeToken,
  resetTableLayout,
  resetTurn,
  saveTableMap,
  saveTableSettings,
  sendMessage,
  setEnemyHp,
  setEnemyReveal,
  toggleDash,
  toggleSpawnPoint,
} from "@/lib/table-actions"
import { generateEnemies } from "@/lib/enemy-actions"
import TableBoard, { type BrushTool } from "@/components/table-board"
import TableChat from "@/components/table-chat"
import {
  DEFAULT_TABLE_LAYOUT,
  REVEAL_LABELS,
  TERRAIN_INFO,
  remainingFeet,
  tokenColors,
  type MarkData,
  type MessageData,
  type SpawnKind,
  type SpawnPointData,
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

type PendingPlacement = { kind: SpawnKind; characterId: string; name: string }
type ClearElementKind = Parameters<typeof clearTableElements>[1]

const MARK_ICONS = ["📍", "❗", "💎", "🚪", "🔥", "🗝️", "👣", "⚔️"]
const BRUSHES: { id: BrushTool; label: string; hint: string }[] = [
  { id: null, label: "Ход / выбор", hint: "Клик по клетке двигает выбранного героя" },
  { id: "wall", label: "✕ Стена", hint: "Непроходимо" },
  { id: "difficult", label: "≈ Трудная", hint: "10 фт за клетку" },
  { id: "trap", label: "⚡ Ловушка", hint: "1d6 урона при входе" },
  { id: "pit", label: "▼ Яма", hint: "Непроходимо, падение" },
  { id: "erase", label: "Ластик", hint: "Стереть раскраску клетки" },
  { id: "mark", label: "Отметка", hint: "Поставить метку на клетку" },
  { id: "spawn-hero", label: "🛡 Спавн героев", hint: "Клик по клетке: поставить/убрать точку спавна героев" },
  { id: "spawn-enemy", label: "☠ Спавн врагов", hint: "Клик по клетке: поставить/убрать точку спавна врагов" },
  { id: "pan", label: "Панорама", hint: "Перетаскивать карту мышью (до фиксации)" },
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

  const [fixedTable, setFixedTable] = useState(initialTable)
  const [tokens, setTokens] = useState(initialTokens)
  const [marks, setMarks] = useState(initialMarks)
  const [messages, setMessages] = useState(initialMessages)
  const [terrain, setTerrain] = useState<TerrainMap>(initialTable.terrain)
  const [spawnPoints, setSpawnPoints] = useState<SpawnPointData[]>(initialTable.spawnPoints ?? [])
  const [enemies, setEnemies] = useState(initialEnemies)

  const [cols, setCols] = useState(initialTable.cols)
  const [rows, setRows] = useState(initialTable.rows)
  const [cellSize, setCellSize] = useState(initialTable.cellSize)
  const [mapScale, setMapScale] = useState(initialTable.mapScale)
  const [mapX, setMapX] = useState(initialTable.mapX)
  const [mapY, setMapY] = useState(initialTable.mapY)

  const [brush, setBrush] = useState<BrushTool>(null)
  const [markIcon, setMarkIcon] = useState(MARK_ICONS[0])
  const [pendingPlacement, setPendingPlacement] = useState<PendingPlacement | null>(null)

  const pendingPaint = useRef<Map<string, TerrainKind | null>>(new Map())
  const paintedInStroke = useRef<Set<string>>(new Set())

  const table: TableData = {
    ...fixedTable,
    cols,
    rows,
    cellSize,
    mapScale,
    mapX,
    mapY,
    terrain,
    spawnPoints,
  }
  const layoutDirty =
    cols !== fixedTable.cols ||
    rows !== fixedTable.rows ||
    cellSize !== fixedTable.cellSize ||
    mapScale !== fixedTable.mapScale ||
    mapX !== fixedTable.mapX ||
    mapY !== fixedTable.mapY
  const dirtyRef = useRef(layoutDirty)
  dirtyRef.current = layoutDirty

  const selected = tokens.find((token) => token.id === selectedId) ?? null
  const campaign = campaigns.find((item) => item.id === campaignId) ?? null
  const onTable = new Set(tokens.map((token) => token.characterId).filter(Boolean) as string[])
  const heroTokens = tokens.filter((token) => !token.isEnemy)
  const enemyTokens = tokens.filter((token) => token.isEnemy)
  const heroSpawns = spawnPoints.filter((point) => point.kind === "hero")
  const enemySpawns = spawnPoints.filter((point) => point.kind === "enemy")

  const refreshState = useCallback(async () => {
    try {
      const state = await getMasterTableState(initialTable.id)
      setTokens(state.tokens)
      setMarks(state.marks)
      setMessages(state.messages)
      setSpawnPoints(state.table.spawnPoints)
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
        setSpawnPoints(state.table.spawnPoints)
        if (pendingPaint.current.size === 0) setTerrain(state.table.terrain)
        if (!dirtyRef.current) {
          setFixedTable(state.table)
          setCols(state.table.cols)
          setRows(state.table.rows)
          setCellSize(state.table.cellSize)
          setMapScale(state.table.mapScale)
          setMapX(state.table.mapX)
          setMapY(state.table.mapY)
        }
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

  async function handleCellClick(x: number, y: number) {
    if (pendingPlacement) {
      const result =
        pendingPlacement.kind === "hero"
          ? await addHeroToken(table.id, pendingPlacement.characterId, { x, y })
          : await addEnemyToken(table.id, pendingPlacement.characterId, { x, y })
      setNotice(result.message)
      if (result.ok) {
        setPendingPlacement(null)
        setBrush(null)
      }
      await refreshState()
      return
    }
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

  async function handleSpawnCell(kind: SpawnKind, x: number, y: number) {
    await toggleSpawnPoint(table.id, kind, x, y)
    await refreshState()
  }

  async function handleMarkCell(x: number, y: number) {
    const formData = new FormData()
    formData.set("x", String(x))
    formData.set("y", String(y))
    formData.set("icon", markIcon)
    await addMapMark(table.id, formData)
    await refreshState()
  }

  async function handleClearTerrain(kind: TerrainKind | "all") {
    await clearTableTerrain(table.id, kind)
    if (kind === "all") setTerrain({})
    else {
      setTerrain((previous) => {
        const next = { ...previous }
        for (const [key, value] of Object.entries(next)) if (value === kind) delete next[key]
        return next
      })
    }
    setNotice(kind === "all" ? "Раскраска клеток очищена." : `${TERRAIN_INFO[kind].title} очищены.`)
    await refreshState()
  }

  async function handleClearElement(kind: ClearElementKind) {
    await clearTableElements(table.id, kind)
    if (kind === "heroes") setTokens((prev) => prev.filter((token) => token.isEnemy))
    if (kind === "enemies") setTokens((prev) => prev.filter((token) => !token.isEnemy))
    if (kind === "marks") setMarks([])
    if (kind === "trails") setTokens((prev) => prev.map((token) => ({ ...token, trail: [] })))
    if (kind === "messages") setMessages([])
    if (kind === "spawns") setSpawnPoints([])
    if (kind === "spawn-hero") setSpawnPoints((prev) => prev.filter((point) => point.kind !== "hero"))
    if (kind === "spawn-enemy") setSpawnPoints((prev) => prev.filter((point) => point.kind !== "enemy"))
    setNotice("Очищено.")
    await refreshState()
  }

  async function handleFixLayout(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault()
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
      setFixedTable(table)
      setNotice("Стол и масштаб зафиксированы для всех участников.")
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось зафиксировать стол")
    }
    setSaving(false)
  }

  async function handleResetLayout() {
    setSaving(true)
    try {
      await resetTableLayout(table.id)
      const next = { ...fixedTable, ...DEFAULT_TABLE_LAYOUT }
      setFixedTable(next)
      setCols(DEFAULT_TABLE_LAYOUT.cols)
      setRows(DEFAULT_TABLE_LAYOUT.rows)
      setCellSize(DEFAULT_TABLE_LAYOUT.cellSize)
      setMapScale(DEFAULT_TABLE_LAYOUT.mapScale)
      setMapX(DEFAULT_TABLE_LAYOUT.mapX)
      setMapY(DEFAULT_TABLE_LAYOUT.mapY)
      setNotice("Стол сброшен к 21×16, клетка 48px, масштаб 1× и зафиксирован.")
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось сбросить стол")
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

  async function handleLoadCampaign(random: boolean) {
    if (!campaignId) {
      setNotice("Выберите кампанию.")
      return
    }
    setSaving(true)
    try {
      await loadCampaign(table.id, campaignId, random)
      setNotice(random ? "Кампания загружена, герои выставлены случайно." : "Кампания загружена, герои выставлены на стол.")
      await refreshState()
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось загрузить кампанию")
    }
    setSaving(false)
  }

  function startPlacement(kind: SpawnKind, characterId: string, name: string) {
    setPendingPlacement({ kind, characterId, name })
    setBrush("place")
    setNotice(`Кликните клетку на карте, чтобы выставить ${kind === "hero" ? "героя" : "врага"} «${name}».`)
  }

  async function handleRandomPlacement(kind: SpawnKind, characterId: string) {
    const result =
      kind === "hero"
        ? await addHeroToken(table.id, characterId, { random: true })
        : await addEnemyToken(table.id, characterId, { random: true })
    setNotice(result.message)
    await refreshState()
  }

  async function handleGenerateEnemies() {
    setSaving(true)
    try {
      const formData = new FormData()
      formData.set("count", "1")
      const created = await generateEnemies(formData)
      setNotice(`Сгенерирован враг: ${created[0]?.name ?? "?"}. Выберите клетку или нажмите 🎲.`)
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

  async function handleSend(formData: FormData) {
    await sendMessage(table.id, formData)
    setMessages(await listMessages(table.id))
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-[1900px] px-4 py-6">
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
              Карта, клетки местности, герои и враги, точки спавна, путь с бусинками, раскрытие врагов и чат.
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

        <div className="flex flex-row items-start gap-3">
          {/* Чат всегда отдельной колонкой слева */}
          <aside className="w-[220px] shrink-0 self-start sm:w-[260px] xl:sticky xl:top-4 xl:w-[300px]">
            <TableChat messages={messages} onSend={handleSend} onClear={() => handleClearElement("messages")} />
          </aside>

          <div className="min-w-0 flex-1 space-y-3">
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-200">
                  <MapPin size={15} className="text-amber-400" />
                  Карта
                  {selected && (
                    <span className="rounded-full border border-amber-700/60 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
                      Выбран: {selected.name}
                    </span>
                  )}
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-normal ${
                      layoutDirty
                        ? "border-amber-600/70 bg-amber-950/50 text-amber-300"
                        : "border-emerald-700/60 bg-emerald-950/40 text-emerald-300"
                    }`}
                  >
                    {layoutDirty ? "Не зафиксировано" : "Зафиксировано для всех"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-500">
                    {cols}×{rows} · клетка {cellSize}px · {mapScale.toFixed(2)}× · 1 клетка = 5 фт
                  </span>
                  <button
                    type="button"
                    onClick={() => handleFixLayout()}
                    disabled={saving}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition disabled:opacity-50 ${
                      layoutDirty
                        ? "border-amber-400 bg-amber-700/40 text-amber-100"
                        : "border-emerald-700/60 bg-emerald-950/40 text-emerald-200 hover:border-emerald-500"
                    }`}
                  >
                    <Lock size={12} />
                    Зафиксировать стол
                  </button>
                </div>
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
                <button
                  type="button"
                  onClick={() => handleClearTerrain("all")}
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-rose-800/60 px-2 py-1 text-[11px] text-rose-300 hover:border-rose-500"
                >
                  <Trash2 size={11} />
                  Очистить клетки
                </button>
                <button
                  type="button"
                  onClick={() => handleClearElement("marks")}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-800/60 px-2 py-1 text-[11px] text-rose-300 hover:border-rose-500"
                >
                  <Trash2 size={11} />
                  Очистить отметки
                </button>
              </div>

              {pendingPlacement && (
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-600/60 bg-cyan-950/40 px-3 py-1.5 text-xs text-cyan-100">
                  <span>
                    Выберите клетку для {pendingPlacement.kind === "hero" ? "героя" : "врага"} «{pendingPlacement.name}»
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPlacement(null)
                      setBrush(null)
                    }}
                    className="text-cyan-300 underline hover:text-white"
                  >
                    Отмена
                  </button>
                </div>
              )}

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
                onSpawnCell={handleSpawnCell}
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
                  ? `${BRUSHES.find((item) => item.id === brush)?.hint}. Зажмите и ведите мышью, чтобы обработать несколько клеток.`
                  : "Выберите героя и кликните клетку. Путь строится по клеткам, объезжая стены и ямы; ловушки наносят 1d6, трудная местность стоит 10 фт. Дорожка отмечается бусинками."}
              </p>
            </section>

            {/* Все подменю в одну горизонтальную ленту: без вертикального стека */}
            <div className="flex gap-3 overflow-x-auto pb-2">
              <section className="w-72 shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
                    <Crosshair size={15} className="text-cyan-400" />
                    Герои ({heroTokens.length})
                  </div>
                  {heroTokens.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleClearElement("heroes")}
                      className="inline-flex items-center gap-1 rounded border border-rose-800/60 px-1.5 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                    >
                      <Trash2 size={10} />
                      Очистить
                    </button>
                  )}
                </div>
                <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                  {heroTokens.length === 0 ? (
                    <p className="text-xs text-slate-500">Пока пусто. Загрузите кампанию или добавьте героя.</p>
                  ) : (
                    heroTokens.map((token) => (
                      <div
                        key={token.id}
                        className={`rounded-lg border p-2 ${
                          token.id === selectedId ? "border-amber-500/70 bg-amber-950/20" : "border-slate-700 bg-slate-950/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(token.id)}
                          className="flex w-full items-center gap-2 text-left"
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${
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
                            <span className="block truncate text-xs font-semibold text-slate-100">{token.name}</span>
                            <span className="block text-[10px] text-slate-400">
                              кл. {token.x + 1}:{token.y + 1} · осталось {remainingFeet(token)} фт
                            </span>
                          </span>
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {token.dashUsed && (
                            <span className="rounded border border-amber-700/60 bg-amber-950/50 px-1 py-0.5 text-[9px] text-amber-300">
                              Рывок
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDash(token.id)}
                            className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-600"
                          >
                            {token.dashUsed ? "Без рывка" : "Рывок"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(token.id)}
                            className="ml-auto rounded px-1.5 py-0.5 text-[10px] text-red-400 hover:text-red-300"
                          >
                            Убрать
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="w-72 shrink-0 rounded-xl border border-rose-900/50 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                    <Skull size={15} className="text-rose-400" />
                    Враги ({enemyTokens.length})
                  </div>
                  {enemyTokens.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleClearElement("enemies")}
                      className="inline-flex items-center gap-1 rounded border border-rose-800/60 px-1.5 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                    >
                      <Trash2 size={10} />
                      Очистить
                    </button>
                  )}
                </div>
                <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                  {enemyTokens.length === 0 ? (
                    <p className="text-xs text-slate-500">Выставьте врагов из бестиария или сгенерируйте новых.</p>
                  ) : (
                    enemyTokens.map((token) => (
                      <div
                        key={token.id}
                        className={`rounded-lg border p-2 ${
                          token.id === selectedId ? "border-rose-500/70 bg-rose-950/20" : "border-slate-700 bg-slate-950/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(token.id)}
                          className="flex w-full items-center gap-2 text-left"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-rose-500 bg-rose-950 text-sm">
                            ☠
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-slate-100">{token.name}</span>
                            <span className="block text-[10px] text-slate-400">
                              кл. {token.x + 1}:{token.y + 1} · раскрытие {token.revealLevel}%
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
                              className={`rounded border px-1 py-0.5 text-[9px] ${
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
                    ))
                  )}
                </div>
              </section>

              <section className="w-80 shrink-0 rounded-xl border border-rose-900/50 bg-slate-900/70 p-3">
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
                <div className="max-h-[380px] space-y-1 overflow-y-auto pr-1">
                  {enemies.length === 0 ? (
                    <p className="text-xs text-slate-500">Каталог пуст — сгенерируйте первого врага.</p>
                  ) : (
                    enemies.map((enemy) => {
                      const onBoard = enemyTokens.some((token) => token.characterId === enemy.id)
                      return (
                        <div
                          key={enemy.id}
                          className="flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/50 px-2 py-1"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs text-slate-200">{enemy.name}</span>
                            <span className="block text-[10px] text-slate-500">
                              {enemy.enemyKind} · {enemy.hp}/{enemy.maxHp} HP · КД {enemy.ac}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => startPlacement("enemy", enemy.id, enemy.name)}
                            title="Выбрать клетку на карте"
                            className="shrink-0 rounded border border-rose-700/60 px-1.5 py-0.5 text-[10px] text-rose-200 hover:border-rose-500"
                          >
                            {onBoard ? "перест." : "+ клетка"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRandomPlacement("enemy", enemy.id)}
                            title="Выставить случайно"
                            className="shrink-0 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-amber-200 hover:border-amber-500"
                          >
                            🎲
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </section>

              <section className="w-80 shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-cyan-200">
                  <Users size={15} className="text-cyan-400" />
                  Кампания и герои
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
                <div className="mb-2 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLoadCampaign(false)}
                    disabled={saving || !campaignId}
                    className="rounded-lg bg-cyan-700 px-2 py-1.5 text-xs transition hover:bg-cyan-600 disabled:opacity-50"
                  >
                    Загрузить всех
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadCampaign(true)}
                    disabled={saving || !campaignId}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-cyan-700/60 bg-cyan-950/40 px-2 py-1.5 text-xs text-cyan-200 transition hover:border-cyan-500 disabled:opacity-50"
                  >
                    <Dices size={12} />
                    Случайно
                  </button>
                </div>
                {campaign ? (
                  <div className="max-h-[320px] space-y-1 overflow-y-auto pr-1">
                    {campaign.characters.map((character) => {
                      const added = onTable.has(character.id)
                      return (
                        <div
                          key={character.id}
                          className="flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/50 px-2 py-1"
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
                            onClick={() => startPlacement("hero", character.id, character.name)}
                            className="shrink-0 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-cyan-300 enabled:hover:border-cyan-600 disabled:opacity-40"
                            title={added ? "Уже на столе" : "Выбрать клетку"}
                          >
                            {added ? "на столе" : "+ клетка"}
                          </button>
                          <button
                            type="button"
                            disabled={added}
                            onClick={() => handleRandomPlacement("hero", character.id)}
                            className="shrink-0 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-amber-200 enabled:hover:border-amber-500 disabled:opacity-40"
                            title="Выставить случайно"
                          >
                            🎲
                          </button>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Выберите кампанию, чтобы выставлять героев.</p>
                )}
              </section>

              <section className="w-80 shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-200">
                  <ZoomIn size={15} className="text-emerald-400" />
                  Карта и масштаб
                </div>
                <form onSubmit={handleMapUpload} className="mb-2">
                  <input
                    name="map"
                    type="file"
                    accept="image/*"
                    className="mb-1.5 w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-700 file:px-2 file:py-1 file:text-xs file:text-white"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-emerald-700 px-3 py-1.5 text-xs transition hover:bg-emerald-600 disabled:opacity-50"
                  >
                    Загрузить карту
                  </button>
                </form>
                <form onSubmit={handleFixLayout} className="space-y-2">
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
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="text-[11px] text-slate-400">
                      Колонки
                      <input
                        type="number"
                        min={4}
                        max={80}
                        value={cols}
                        onChange={(event) => setCols(Number(event.target.value))}
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-white"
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
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-white"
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
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-white"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="text-[11px] text-slate-400">
                      Сдвиг X
                      <input
                        type="number"
                        value={mapX}
                        onChange={(event) => setMapX(Number(event.target.value))}
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Сдвиг Y
                      <input
                        type="number"
                        value={mapY}
                        onChange={(event) => setMapY(Number(event.target.value))}
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-white"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs transition hover:bg-emerald-600 disabled:opacity-50"
                  >
                    <Lock size={12} />
                    Зафиксировать для всех
                  </button>
                </form>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  disabled={saving}
                  className="mt-1.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-500 disabled:opacity-50"
                >
                  <RotateCcw size={11} />
                  По умолчанию 21×16 · 48px
                </button>
                <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-800 pt-2">
                  {(Object.keys(TERRAIN_INFO) as TerrainKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => handleClearTerrain(kind)}
                      className="rounded border border-rose-900/60 px-1.5 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                    >
                      Очистить {TERRAIN_INFO[kind].short}
                    </button>
                  ))}
                </div>
                <div className="pt-1 text-[10px] text-slate-500">
                  Легенда: {Object.entries(TERRAIN_INFO).map(([, info]) => `${info.short} ${info.title}`).join(" · ")}
                </div>
              </section>

              <section className="w-72 shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <MapPin size={15} className="text-amber-400" />
                  Спавны и очистка
                </div>
                <p className="mb-2 text-[11px] text-slate-400">
                  Точки спавна ставить кистью на карте. При выставлении герои и враги идут по своим точкам, а при 🎲 —
                  на случайную точку или случайную свободную клетку.
                </p>
                <div className="mb-2 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between rounded border border-emerald-800/50 bg-slate-950/50 px-2 py-1">
                    <span className="text-emerald-300">🛡 Спавн героев: {heroSpawns.length}</span>
                    {heroSpawns.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearElement("spawn-hero")}
                        className="text-rose-400 hover:text-rose-300"
                      >
                        Очистить
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between rounded border border-rose-800/50 bg-slate-950/50 px-2 py-1">
                    <span className="text-rose-300">☠ Спавн врагов: {enemySpawns.length}</span>
                    {enemySpawns.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearElement("spawn-enemy")}
                        className="text-rose-400 hover:text-rose-300"
                      >
                        Очистить
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-1 border-t border-slate-800 pt-2">
                  <button
                    type="button"
                    onClick={() => handleClearElement("trails")}
                    className="flex w-full items-center justify-between rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-600"
                  >
                    <span>Дорожки бусинок</span>
                    <Trash2 size={11} className="text-rose-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearElement("marks")}
                    className="flex w-full items-center justify-between rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-600"
                  >
                    <span>Отметки на карте</span>
                    <Trash2 size={11} className="text-rose-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearElement("messages")}
                    className="flex w-full items-center justify-between rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-600"
                  >
                    <span>История чата</span>
                    <Trash2 size={11} className="text-rose-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearElement("spawns")}
                    className="flex w-full items-center justify-between rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-600"
                  >
                    <span>Все точки спавна</span>
                    <Trash2 size={11} className="text-rose-400" />
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-500">
                  <Hand size={11} />
                  Панорама и масштаб фиксируются кнопкой «Зафиксировать стол»
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
