"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Crosshair,
  Dices,
  Eye,
  Hand,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Ruler,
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
  getTableRevision,
  listEnemyCatalog,
  loadCampaign,
  moveToken,
  nextTurn,
  paintTableCells,
  prevTurn,
  removeMapMark,
  removeToken,
  resetTableLayout,
  resetTurn,
  rollAllInitiative,
  rollDice,
  saveTableMap,
  saveTableSettings,
  sendMessage,
  setAllTerrainRevealed,
  setEnemyHp,
  setEnemyReveal,
  setTokenInitiative,
  setTurnToken,
  spawnAllAtPoints,
  toggleActionUsed,
  toggleDash,
  toggleSpawnPoint,
  toggleTerrainReveal,
} from "@/lib/table-actions"
import { generateEnemies } from "@/lib/enemy-actions"
import TableBoard, { type BrushTool } from "@/components/table-board"
import TableChat from "@/components/table-chat"
import { CollapsiblePanel, DicePanel, PagedList, TurnPanel } from "@/components/table-side-panels"
import {
  DEFAULT_TABLE_LAYOUT,
  REVEAL_LABELS,
  TERRAIN_INFO,
  isHiddenTerrain,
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
  { id: "wall", label: "🏠 Стена / объект", hint: "Объект (дом и т.п.), полное укрытие, непроходимо" },
  { id: "cover", label: "🛡 Укрытие", hint: "Полуукрытие: +2 КД и +2 спасбросок Ловкости, проходимо" },
  { id: "difficult", label: "≈ Болото", hint: "10 фт за клетку (скрыто до осмотра)" },
  { id: "trap", label: "⚡ Ловушка", hint: "1d6 урона при входе (скрыто до осмотра)" },
  { id: "pit", label: "▼ Яма", hint: "Непроходимо, падение (скрыто до осмотра)" },
  { id: "reveal", label: "👁 Раскрыть объект", hint: "Клик по болоту/ловушке/яме показать или скрыть для героев (после осмотра)" },
  { id: "erase", label: "Ластик", hint: "Стереть раскраску клетки" },
  { id: "mark", label: "Отметка", hint: "Поставить метку на клетку" },
  { id: "spawn-hero", label: "🛡 Спавн героев", hint: "Клик по клетке: поставить/убрать точку спавна героев" },
  { id: "spawn-enemy", label: "☠ Спавн врагов", hint: "Клик по клетке: поставить/убрать точку спавна врагов" },
  { id: "pan", label: "Панорама", hint: "Перетаскивать карту мышью (до фиксации)" },
]

function rulerFeet(points: { x: number; y: number }[]) {
  return points
    .slice(1)
    .reduce((sum, point, index) => sum + Math.round(Math.hypot(point.x - points[index].x, point.y - points[index].y) * 5), 0)
}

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
  const [rulerEnabled, setRulerEnabled] = useState(false)
  const [rulerPoints, setRulerPoints] = useState<{ x: number; y: number }[]>([])

  const pendingPaint = useRef<Map<string, TerrainKind | null>>(new Map())
  const paintedInStroke = useRef<Set<string>>(new Set())
  const revisionRef = useRef(initialTable.revision)
  const dirtyRef = useRef(false)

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
  dirtyRef.current = layoutDirty

  const selected = tokens.find((token) => token.id === selectedId) ?? null
  const campaign = campaigns.find((item) => item.id === campaignId) ?? null
  const onTable = new Set(tokens.map((token) => token.characterId).filter(Boolean) as string[])
  const heroTokens = tokens.filter((token) => !token.isEnemy)
  const enemyTokens = tokens.filter((token) => token.isEnemy)
  const heroSpawns = spawnPoints.filter((point) => point.kind === "hero")
  const enemySpawns = spawnPoints.filter((point) => point.kind === "enemy")
  const orderedTokens = table.turnOrder
    .map((id) => tokens.find((token) => token.id === id))
    .filter((token): token is TokenData => !!token)
  const hiddenCells = Object.entries(terrain)
    .filter(([, kind]) => isHiddenTerrain(kind))
    .sort(([a], [b]) => {
      const [ax, ay] = a.split(":").map(Number)
      const [bx, by] = b.split(":").map(Number)
      return ay - by || ax - bx
    })

  /** Полная загрузка состояния: вызывается сразу после действий и при смене ревизии. */
  const refreshState = useCallback(async () => {
    try {
      const state = await getMasterTableState(initialTable.id)
      revisionRef.current = state.table.revision
      setFixedTable(state.table)
      setTokens(state.tokens)
      setMarks(state.marks)
      setMessages(state.messages)
      setSpawnPoints(state.table.spawnPoints)
      setTerrain(state.table.terrain)
      setEnemies(await listEnemyCatalog())
      if (!dirtyRef.current) {
        setCols(state.table.cols)
        setRows(state.table.rows)
        setCellSize(state.table.cellSize)
        setMapScale(state.table.mapScale)
        setMapX(state.table.mapX)
        setMapY(state.table.mapY)
      }
    } catch {
      /* не ломаем интерфейс */
    }
  }, [initialTable.id])

  // Автообновление по факту любого хода или изменения стола у всех участников.
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const { revision } = await getTableRevision(initialTable.id)
        if (!revision || revision === revisionRef.current) return
        await refreshState()
      } catch {
        /* тихо */
      }
    }, 1500)
    return () => clearInterval(timer)
  }, [initialTable.id, refreshState])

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
    if (!selected) {
      setNotice("Сначала выберите героя или врага в правой панели.")
      return
    }
    const result = await moveToken(selected.id, x, y)
    setNotice(result.message)
    if (result.ok) await refreshState()
  }

  function handlePaintCell(x: number, y: number) {
    const key = `${x}:${y}`
    if (paintedInStroke.current.has(key)) return
    paintedInStroke.current.add(key)
    const kind: TerrainKind | null =
      brush === "erase"
        ? null
        : brush === "wall" ||
            brush === "cover" ||
            brush === "difficult" ||
            brush === "trap" ||
            brush === "pit"
          ? brush
          : null
    pendingPaint.current.set(key, kind)
    setTerrain((previous) => {
      const next = { ...previous }
      if (kind === null) delete next[key]
      else next[key] = kind
      return next
    })
  }

  async function handleRevealCell(x: number, y: number) {
    const result = await toggleTerrainReveal(table.id, x, y)
    setNotice(result.message)
    await refreshState()
  }

  async function handleSetAllRevealed(revealedAll: boolean) {
    const result = await setAllTerrainRevealed(table.id, revealedAll)
    setNotice(result.message)
    await refreshState()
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
      await refreshState()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось зафиксировать стол")
    }
    setSaving(false)
  }

  async function handleResetLayout() {
    setSaving(true)
    try {
      await resetTableLayout(table.id)
      setFixedTable((prev) => ({ ...prev, ...DEFAULT_TABLE_LAYOUT }))
      setCols(DEFAULT_TABLE_LAYOUT.cols)
      setRows(DEFAULT_TABLE_LAYOUT.rows)
      setCellSize(DEFAULT_TABLE_LAYOUT.cellSize)
      setMapScale(DEFAULT_TABLE_LAYOUT.mapScale)
      setMapX(DEFAULT_TABLE_LAYOUT.mapX)
      setMapY(DEFAULT_TABLE_LAYOUT.mapY)
      setNotice("Стол сброшен к 21×16, клетка 48px, масштаб 1× и зафиксирован.")
      await refreshState()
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
      await refreshState()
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
      setNotice(random ? "Кампания загружена, герои выставлены вокруг случайных точек спавна." : "Кампания загружена.")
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
    setRulerEnabled(false)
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

  async function handleSpawnAll(kind: SpawnKind) {
    const result = await spawnAllAtPoints(table.id, kind)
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

  async function handleRollAllInitiative() {
    const result = await rollAllInitiative(table.id)
    setNotice(result.message)
    await refreshState()
  }

  async function handleSend(formData: FormData) {
    await sendMessage(table.id, formData)
    await refreshState()
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-[1900px] px-3 py-4 sm:px-4 sm:py-6">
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
              Чат слева, стол по центру, все подменю и очередь хода справа. Подменю сворачиваются. Автообновление по факту хода.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetTurn}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-200 transition hover:border-amber-500"
            >
              <RefreshCw size={13} />
              Сбросить ход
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

        <div className="flex flex-col items-start gap-3 lg:flex-row">
          {/* Чат всегда отдельной колонкой слева */}
          <aside className="order-2 w-full shrink-0 lg:sticky lg:top-4 lg:order-1 lg:w-[200px] xl:w-[250px] 2xl:w-[290px]">
            <TableChat messages={messages} onSend={handleSend} onClear={() => handleClearElement("messages")} />
          </aside>

          {/* Стол строго по центру между чатом и подменю */}
          <div className="order-1 w-full min-w-0 flex-1 lg:order-2">
            <CollapsiblePanel
              title="Карта"
              icon={<MapPin size={15} className="text-amber-400" />}
              badge={selected ? `Выбран: ${selected.name}` : undefined}
              autoOpenDesktop
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-200">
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
                      setRulerEnabled(false)
                      if (item.id !== "mark") paintedInStroke.current.clear()
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] transition ${
                      brush === item.id && !rulerEnabled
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
                <div className="ml-auto flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    title="Измерять расстояние в футах по клеткам"
                    onClick={() => {
                      setRulerEnabled((prev) => !prev)
                      setBrush(null)
                      setPendingPlacement(null)
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition ${
                      rulerEnabled
                        ? "border-cyan-400 bg-cyan-700/30 text-cyan-100"
                        : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-cyan-600"
                    }`}
                  >
                    <Ruler size={12} />
                    Линейка
                  </button>
                  {rulerEnabled && (
                    <>
                      <button
                        type="button"
                        title="Стереть последнюю точку"
                        onClick={() => setRulerPoints((prev) => prev.slice(0, -1))}
                        className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500"
                      >
                        Стереть
                      </button>
                      <button
                        type="button"
                        title="Очистить линейку"
                        onClick={() => setRulerPoints([])}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-800/60 px-2 py-1 text-[11px] text-rose-300 hover:border-rose-500"
                      >
                        <Trash2 size={11} />
                        Очистить
                      </button>
                      <span className="font-mono text-[11px] text-cyan-200">{rulerFeet(rulerPoints)} фт</span>
                    </>
                  )}
                </div>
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
                activeTokenId={table.activeTokenId}
                rulerEnabled={rulerEnabled}
                rulerPoints={rulerPoints}
                onRulerPoint={(x, y) => setRulerPoints((prev) => [...prev, { x, y }])}
                onCellClick={handleCellClick}
                onSelectToken={(token) => {
                  setSelectedId(token.id)
                  setNotice(`${token.name}: осталось ${remainingFeet(token)} фт.`)
                }}
                onPaintCell={handlePaintCell}
                onRevealCell={handleRevealCell}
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
                onToggleBonusAction={async (tokenId) => {
                  await toggleActionUsed(tokenId, "bonusUsed")
                  await refreshState()
                }}
                onRemoveToken={handleRemove}
              />

              <p className="mt-2 text-[11px] text-slate-500">
                {rulerEnabled
                  ? "Линейка: кликайте клетки, чтобы проложить отрезки; «Стереть» убирает последнюю точку, «Очистить» — всю линию."
                  : brush
                    ? `${BRUSHES.find((item) => item.id === brush)?.hint}. Зажмите и ведите мышью, чтобы обработать несколько клеток.`
                    : "Выберите героя и кликните клетку. Путь строится по клеткам, объезжая стены, объекты и ямы; укрытия проходимы, ловушки наносят 1d6, болото стоит 10 фт."}
              </p>
            </CollapsiblePanel>
          </div>

          {/* Очередь хода первой, затем остальные сворачиваемые подменю без полос прокрутки */}
          <aside className="order-3 w-full shrink-0 space-y-2 lg:sticky lg:top-4 lg:w-[300px] xl:w-[340px] 2xl:w-[380px]">
            <CollapsiblePanel
              title="Очередь хода"
              icon={<Crosshair size={15} className="text-cyan-400" />}
              badge={`Раунд ${table.round}`}
            >
              <TurnPanel
                table={table}
                tokens={tokens}
                isMaster
                canAdvance={orderedTokens.length > 0}
                onNextTurn={async () => {
                  await nextTurn(table.id)
                  await refreshState()
                }}
                onPrevTurn={async () => {
                  await prevTurn(table.id)
                  await refreshState()
                }}
                onSelectTurn={async (tokenId) => {
                  await setTurnToken(table.id, tokenId)
                  await refreshState()
                }}
                onRollAll={handleRollAllInitiative}
                onToggleAction={async (tokenId, field) => {
                  await toggleActionUsed(tokenId, field)
                  await refreshState()
                }}
                onSetInitiative={async (tokenId, value) => {
                  await setTokenInitiative(tokenId, value)
                  await refreshState()
                }}
              />
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Объекты и укрытия"
              icon={<Eye size={15} className="text-amber-400" />}
              badge={`${hiddenCells.filter(([key]) => table.revealedCells.includes(key)).length}/${hiddenCells.length}`}
            >
              <div className="space-y-2 text-xs">
                <div
                  className={`rounded-lg border px-2 py-1.5 text-[11px] ${
                    table.inspected
                      ? "border-emerald-700/60 bg-emerald-950/30 text-emerald-200"
                      : "border-amber-700/60 bg-amber-950/30 text-amber-200"
                  }`}
                >
                  {table.inspected
                    ? "Герой осматривался в этом раунде — можно раскрывать объекты кликом по клетке."
                    : "Герой ещё не осматривался: болото, ловушки и ямы скрыты. Попросите нажать «🔍 Осмотреться»."}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBrush("reveal")
                      setRulerEnabled(false)
                    }}
                    className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                      brush === "reveal"
                        ? "border-cyan-400 bg-cyan-700/30 text-cyan-100"
                        : "border-slate-700 text-slate-300 hover:border-cyan-600"
                    }`}
                  >
                    👁 Кисть раскрытия
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllRevealed(true)}
                    className="rounded-lg border border-emerald-700/60 bg-emerald-950/40 px-2 py-1 text-[11px] text-emerald-200 hover:border-emerald-500"
                  >
                    Показать все
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllRevealed(false)}
                    className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-600"
                  >
                    Скрыть все
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px] text-slate-400">
                  <span>🏠 Стена / объект — полное укрытие, непроходимо</span>
                  <span>🛡 Укрытие — +2 КД, проходимо</span>
                </div>
                <PagedList
                  items={hiddenCells}
                  pageSize={8}
                  empty={<p className="text-[11px] text-slate-500">Скрытых объектов (болото, ловушки, ямы) пока нет.</p>}
                  renderItem={([key, kind]) => {
                    const [x, y] = key.split(":").map(Number)
                    const shown = table.revealedCells.includes(key)
                    const info = TERRAIN_INFO[kind]
                    return (
                      <div className="flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/50 px-2 py-1 text-[11px]">
                        <span className="min-w-0 flex-1 truncate text-slate-300">
                          {info.short} {info.title} · кл. {x + 1}:{y + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRevealCell(x, y)}
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${
                            shown
                              ? "border-cyan-500 bg-cyan-950/50 text-cyan-200"
                              : "border-slate-700 text-slate-400 hover:border-cyan-600"
                          }`}
                        >
                          {shown ? "👁 Показан" : "Показать"}
                        </button>
                      </div>
                    )
                  }}
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Герои на столе"
              icon={<Users size={15} className="text-cyan-400" />}
              badge={String(heroTokens.length)}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-cyan-200">Герои на столе ({heroTokens.length})</div>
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
                <PagedList
                  items={heroTokens}
                  pageSize={6}
                  empty={<p className="text-xs text-slate-500">Пока пусто. Загрузите кампанию или добавьте героя.</p>}
                  renderItem={(token) => (
                    <div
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
                            иниц. {token.initiative} · кл. {token.x + 1}:{token.y + 1} · осталось {remainingFeet(token)} фт
                          </span>
                        </span>
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {token.dashUsed && (
                          <span className="rounded border border-amber-700/60 bg-amber-950/50 px-1 py-0.5 text-[9px] text-amber-300">
                            Рывок
                          </span>
                        )}
                        {token.hasBonusAction && (
                          <span className="rounded border border-cyan-700/60 bg-cyan-950/50 px-1 py-0.5 text-[9px] text-cyan-300">
                            ⚡ Бонус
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
                  )}
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Враги на столе"
              icon={<Skull size={15} className="text-rose-400" />}
              badge={String(enemyTokens.length)}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-rose-200">Враги на столе ({enemyTokens.length})</div>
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
                <PagedList
                  items={enemyTokens}
                  pageSize={6}
                  empty={<p className="text-xs text-slate-500">Выставьте врагов из бестиария или сгенерируйте новых.</p>}
                  renderItem={(token) => (
                    <div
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
                            иниц. {token.initiative} · кл. {token.x + 1}:{token.y + 1} · раскрытие {token.revealLevel}%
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
                  )}
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Бестиарий"
              icon={<Skull size={15} className="text-rose-400" />}
              badge={String(enemies.length)}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">Бестиарий</div>
                  <Link href="/admin/enemies" className="text-[11px] text-rose-300 hover:text-rose-100">
                    Каталог →
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateEnemies}
                  disabled={saving}
                  className="w-full rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold transition hover:bg-rose-600 disabled:opacity-50"
                >
                  🎲 Случайно сгенерировать врага
                </button>
                <button
                  type="button"
                  onClick={() => handleSpawnAll("enemy")}
                  className="w-full rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-1.5 text-xs text-rose-200 transition hover:border-rose-500"
                >
                  🎲 Расставить всех врагов вокруг точек
                </button>
                <PagedList
                  items={enemies}
                  pageSize={6}
                  empty={<p className="text-xs text-slate-500">Каталог пуст — сгенерируйте первого врага.</p>}
                  renderItem={(enemy) => {
                    const onBoard = enemyTokens.some((token) => token.characterId === enemy.id)
                    return (
                      <div className="flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/50 px-2 py-1">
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
                          title="Выставить на случайную точку спавна или рядом"
                          className="shrink-0 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-amber-200 hover:border-amber-500"
                        >
                          🎲
                        </button>
                      </div>
                    )
                  }}
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Кампания и герои"
              icon={<Users size={15} className="text-cyan-400" />}
            >
              <div className="space-y-2">
                <select
                  value={campaignId}
                  onChange={(event) => setCampaignId(event.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                >
                  <option value="">Выберите кампанию</option>
                  {campaigns.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.characters.length} гер.
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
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
                  <PagedList
                    items={campaign.characters}
                    pageSize={6}
                    empty={<p className="text-xs text-slate-500">В кампании нет героев.</p>}
                    renderItem={(character) => {
                      const added = onTable.has(character.id)
                      return (
                        <div className="flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/50 px-2 py-1">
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
                            title="Выставить на случайную точку спавна или рядом"
                          >
                            🎲
                          </button>
                        </div>
                      )
                    }}
                  />
                ) : (
                  <p className="text-xs text-slate-500">Выберите кампанию, чтобы выставлять героев.</p>
                )}
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Карта и масштаб"
              icon={<ZoomIn size={15} className="text-emerald-400" />}
            >
              <div className="space-y-2">
                <form onSubmit={handleMapUpload}>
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
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-500 disabled:opacity-50"
                >
                  <RotateCcw size={11} />
                  По умолчанию 21×16 · 48px
                </button>
                <div className="flex flex-wrap gap-1 border-t border-slate-800 pt-2">
                  <button
                    type="button"
                    onClick={() => handleClearTerrain("all")}
                    className="rounded border border-rose-800/60 px-1.5 py-0.5 text-[10px] text-rose-300 hover:border-rose-500"
                  >
                    Очистить все клетки
                  </button>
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
                <div className="text-[10px] text-slate-500">
                  Легенда: {Object.entries(TERRAIN_INFO).map(([, info]) => `${info.short} ${info.title}`).join(" · ")}
                </div>
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Спавны и очистка"
              icon={<MapPin size={14} className="text-amber-400" />}
            >
              <div className="space-y-2">
                <p className="text-[11px] text-slate-400">
                  Точки спавна ставятся кистями над картой. При расстановке герои и враги выбирают случайную свою точку и
                  выставляются на ней или на соседних клетках.
                </p>
                <div className="space-y-1 text-[11px]">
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
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSpawnAll("hero")}
                    className="rounded-lg border border-emerald-700/60 bg-emerald-950/40 px-2 py-1.5 text-[11px] text-emerald-200 hover:border-emerald-500"
                  >
                    🎲 Все герои к точкам
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpawnAll("enemy")}
                    className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-2 py-1.5 text-[11px] text-rose-200 hover:border-rose-500"
                  >
                    🎲 Все враги к точкам
                  </button>
                </div>
                <div className="space-y-1 border-t border-slate-800 pt-2">
                  {(
                    [
                      ["trails", "Дорожки бусинок"],
                      ["marks", "Отметки на карте"],
                      ["messages", "История чата"],
                      ["spawns", "Все точки спавна"],
                    ] as [ClearElementKind, string][]
                  ).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => handleClearElement(kind)}
                      className="flex w-full items-center justify-between rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-600"
                    >
                      <span>{label}</span>
                      <Trash2 size={11} className="text-rose-400" />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <Hand size={11} />
                  Панорама и масштаб фиксируются кнопкой «Зафиксировать стол»
                </div>
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel title="Кубики" icon={<Dices size={15} className="text-amber-300" />}>
              <DicePanel
                busy={saving}
                onRoll={async (expression, label) => {
                  const result = await rollDice(table.id, expression, label)
                  setNotice(result.message)
                  await refreshState()
                }}
              />
            </CollapsiblePanel>
          </aside>
        </div>
      </div>
    </main>
  )
}
