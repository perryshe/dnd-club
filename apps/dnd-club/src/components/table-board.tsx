"use client"

import { useEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import {
  REVEAL_LEVELS,
  REVEAL_LABELS,
  TERRAIN_INFO,
  abilityMod,
  isHiddenTerrain,
  remainingFeet,
  revealEnemy,
  tokenColors,
  type MarkData,
  type SpawnKind,
  type TableData,
  type TerrainKind,
  type TokenData,
  type TokenTrailPoint,
} from "@/lib/table-types"

export type BrushTool = TerrainKind | "erase" | "reveal" | "mark" | "pan" | "place" | "spawn-hero" | "spawn-enemy" | null

type BoardProps = {
  table: TableData
  tokens: TokenData[]
  marks: MarkData[]
  mode: "master" | "play"
  selectedId: string | null
  brush?: BrushTool
  markIcon?: string
  ownerTokenIds?: string[]
  ownerUserId?: string
  activeTokenId?: string | null
  rulerEnabled?: boolean
  rulerPoints?: { x: number; y: number }[]
  onRulerPoint?: (x: number, y: number) => void
  onCellClick: (x: number, y: number) => void
  onSelectToken: (token: TokenData) => void
  onPaintCell?: (x: number, y: number) => void
  onRevealCell?: (x: number, y: number) => void
  onSpawnCell?: (kind: SpawnKind, x: number, y: number) => void
  onMarkCell?: (x: number, y: number) => void
  onRemoveMark?: (markId: string) => void
  onPan?: (x: number, y: number) => void
  onSetReveal?: (tokenId: string, level: number) => void
  onSetHp?: (tokenId: string, hp: number) => void
  onToggleDash?: (tokenId: string) => void
  onToggleBonusAction?: (tokenId: string) => void
  onRemoveToken?: (tokenId: string) => void
}

function cellFromEvent(
  event: React.MouseEvent<HTMLDivElement> | React.PointerEvent<HTMLDivElement>,
  cols: number,
  rows: number,
  cellSize: number,
): { x: number; y: number } | null {
  const rect = event.currentTarget.getBoundingClientRect()
  const scaleX = rect.width / (cols * cellSize) || 1
  const scaleY = rect.height / (rows * cellSize) || 1
  const x = Math.floor((event.clientX - rect.left) / scaleX / cellSize)
  const y = Math.floor((event.clientY - rect.top) / scaleY / cellSize)
  if (x < 0 || y < 0 || x >= cols || y >= rows) return null
  return { x, y }
}

function beadPoints(trail: TokenTrailPoint[], cellSize: number) {
  return trail.map((point) => ({
    cx: (point.x + 0.5) * cellSize,
    cy: (point.y + 0.5) * cellSize,
  }))
}

export default function TableBoard({
  table,
  tokens,
  marks,
  mode,
  selectedId,
  brush = null,
  markIcon = "📍",
  ownerTokenIds = [],
  ownerUserId = "",
  activeTokenId = null,
  rulerEnabled = false,
  rulerPoints = [],
  onRulerPoint,
  onCellClick,
  onSelectToken,
  onPaintCell,
  onRevealCell,
  onSpawnCell,
  onMarkCell,
  onRemoveMark,
  onPan,
  onSetReveal,
  onSetHp,
  onToggleDash,
  onToggleBonusAction,
  onRemoveToken,
}: BoardProps) {
  const { cols, rows, cellSize, mapScale, mapX, mapY, terrain, revealedCells, spawnPoints } = table
  const width = cols * cellSize
  const height = rows * cellSize
  // Сдвиг влево/вверх тоже должен быть доступен прокруткой на телефоне.
  const offsetX = Math.max(0, -mapX)
  const offsetY = Math.max(0, -mapY)
  const shiftX = mapX + offsetX
  const shiftY = mapY + offsetY
  const viewportWidth = offsetX + Math.max(width, width * mapScale + Math.max(0, mapX)) + 12
  const viewportHeight = offsetY + Math.max(height, height * mapScale + Math.max(0, mapY)) + 12

  const painting = useRef(false)
  const spawnedInStroke = useRef<Set<string>>(new Set())
  const panning = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null)
  const [popupTokenId, setPopupTokenId] = useState<string | null>(null)
  const [popupHidden, setPopupHidden] = useState(false)

  useEffect(() => {
    setPopupHidden(false)
  }, [selectedId])

  useEffect(() => {
    const release = () => {
      painting.current = false
      panning.current = null
      spawnedInStroke.current.clear()
    }
    window.addEventListener("pointerup", release)
    return () => window.removeEventListener("pointerup", release)
  }, [])

  const isMaster = mode === "master"
  const popupOrSelectedId = popupTokenId ?? selectedId
  const selected = popupHidden ? null : tokens.find((token) => token.id === popupOrSelectedId) ?? null
  const canPaint =
    isMaster &&
    (brush === "wall" ||
      brush === "cover" ||
      brush === "difficult" ||
      brush === "trap" ||
      brush === "pit" ||
      brush === "erase")
  const spawnKind: SpawnKind | null =
    isMaster && brush === "spawn-hero" ? "hero" : isMaster && brush === "spawn-enemy" ? "enemy" : null
  const canSpawn = spawnKind !== null && !!onSpawnCell

  function applySpawn(event: React.PointerEvent<HTMLDivElement>) {
    if (!spawnKind || !onSpawnCell) return
    const cell = cellFromEvent(event, cols, rows, cellSize)
    if (!cell) return
    const key = `${cell.x}:${cell.y}`
    if (spawnedInStroke.current.has(key)) return
    spawnedInStroke.current.add(key)
    onSpawnCell(spawnKind, cell.x, cell.y)
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (brush === "pan" && onPan) {
      panning.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: mapX,
        originY: mapY,
      }
      return
    }
    if (canSpawn) {
      painting.current = true
      applySpawn(event)
      return
    }
    if (canPaint) {
      painting.current = true
      const cell = cellFromEvent(event, cols, rows, cellSize)
      if (cell) onPaintCell?.(cell.x, cell.y)
    }
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (panning.current && onPan) {
      const dx = event.clientX - panning.current.startX
      const dy = event.clientY - panning.current.startY
      onPan(Math.round(panning.current.originX + dx), Math.round(panning.current.originY + dy))
      return
    }
    if (painting.current && canSpawn) {
      applySpawn(event)
      return
    }
    if (painting.current && canPaint) {
      const cell = cellFromEvent(event, cols, rows, cellSize)
      if (cell) onPaintCell?.(cell.x, cell.y)
    }
  }

  function handlePointerUp() {
    painting.current = false
    panning.current = null
    spawnedInStroke.current.clear()
  }

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (brush === "pan" || canPaint || canSpawn) return
    const cell = cellFromEvent(event, cols, rows, cellSize)
    if (!cell) return
    if (rulerEnabled && onRulerPoint) {
      onRulerPoint(cell.x, cell.y)
      return
    }
    if (brush === "reveal" && onRevealCell) {
      onRevealCell(cell.x, cell.y)
      return
    }
    if (brush === "mark" && onMarkCell) {
      onMarkCell(cell.x, cell.y)
      return
    }
    onCellClick(cell.x, cell.y)
  }

  const popupLeft = selected
    ? Math.min(
        Math.max(8, (selected.x + 0.5) * cellSize * mapScale + shiftX + cellSize * mapScale * 0.6),
        Math.max(8, viewportWidth - 300),
      )
    : 0
  const popupTop = selected
    ? Math.min(
        Math.max(8, (selected.y + 0.5) * cellSize * mapScale + shiftY - 40),
        Math.max(8, viewportHeight - 360),
      )
    : 0

  const nativeTouchScroll = !isMaster || (!canPaint && !canSpawn && brush !== "pan")

  return (
    <div
      className="h-[min(68vh,620px)] min-h-[260px] w-full overflow-auto overscroll-contain rounded-lg border border-slate-800 bg-slate-950"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <div className="relative" style={{ width: viewportWidth, height: viewportHeight }}>
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClick={handleClick}
          className={`relative select-none ${
            brush === "pan"
              ? "cursor-grab active:cursor-grabbing"
              : rulerEnabled
                ? "cursor-copy"
                : brush === "reveal"
                  ? "cursor-pointer"
                  : canPaint || canSpawn
                  ? "cursor-cell"
                  : brush === "mark"
                    ? "cursor-copy"
                    : "cursor-crosshair"
          }`}
          style={{
            width,
            height,
            transform: `translate(${shiftX}px, ${shiftY}px) scale(${mapScale})`,
            transformOrigin: "top left",
            touchAction: nativeTouchScroll ? "pan-x pan-y" : "none",
          }}
        >
          {table.mapUrl ? (
            <img
              src={table.mapUrl}
              alt="Карта"
              draggable={false}
              className="pointer-events-none absolute left-0 top-0 select-none"
              style={{ width, height, objectFit: "cover", opacity: 0.9 }}
            />
          ) : (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-600">
              {isMaster ? "Загрузите карту в блоке справа" : "Карта ещё не загружена"}
            </div>
          )}

          {/* Единая сетка в том же масштабе, что и карта и токены */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)",
              backgroundSize: `${cellSize}px ${cellSize}px`,
            }}
          />

          {/* Зарисованные мастером клетки */}
          {Object.entries(terrain).map(([key, kind]) => {
            const [x, y] = key.split(":").map(Number)
            if (x < 0 || y < 0 || x >= cols || y >= rows) return null
            const info = TERRAIN_INFO[kind]
            if (!info) return null
            const revealed = isMaster && isHiddenTerrain(kind) && revealedCells.includes(key)
            return (
              <div
                key={key}
                title={`${info.title}: ${info.hint}${isMaster && isHiddenTerrain(kind) ? revealed ? " · раскрыто героям" : " · скрыто от героев" : ""}`}
                className={`pointer-events-none absolute flex items-center justify-center border ${info.cellClass} ${
                  revealed ? "ring-2 ring-cyan-300/80" : ""
                }`}
                style={{
                  left: x * cellSize,
                  top: y * cellSize,
                  width: cellSize,
                  height: cellSize,
                  fontSize: Math.max(10, cellSize * 0.36),
                }}
              >
                <span className="opacity-75">{info.short}</span>
                {revealed && (
                  <span
                    className="absolute -right-0.5 -top-0.5 rounded-full bg-cyan-900 px-0.5 text-[8px] leading-tight text-cyan-100"
                    title="Раскрыто героям"
                  >
                    👁
                  </span>
                )}
              </div>
            )
          })}

          {/* Точки спавна героев и врагов */}
          {spawnPoints.map((point) => (
            <div
              key={point.id}
              title={point.kind === "hero" ? "Точка спавна героев" : "Точка спавна врагов"}
              className={`pointer-events-none absolute z-[4] flex items-center justify-center rounded-md border text-[10px] font-bold ${
                point.kind === "hero"
                  ? "border-emerald-400/80 bg-emerald-950/70 text-emerald-200"
                  : "border-rose-400/80 bg-rose-950/70 text-rose-200"
              }`}
              style={{
                left: (point.x + 0.5) * cellSize,
                top: (point.y + 0.5) * cellSize,
                width: cellSize * 0.36,
                height: cellSize * 0.36,
                transform: "translate(-50%, -50%)",
              }}
            >
              {point.kind === "hero" ? "🛡" : "☠"}
            </div>
          ))}

          {/* Дорожки из бусинок */}
          <svg className="pointer-events-none absolute inset-0 z-[5]" width={width} height={height}>
            {tokens.map((token) => {
              if (token.trail.length === 0) return null
              const points = beadPoints(token.trail, cellSize)
              const color = token.isEnemy ? "#fb7185" : token.color === "cyan" ? "#22d3ee" : "#fbbf24"
              return (
                <g key={token.id}>
                  {points.length > 1 && (
                    <polyline
                      points={points.map((p) => `${p.cx},${p.cy}`).join(" ")}
                      fill="none"
                      stroke={color}
                      strokeOpacity={0.45}
                      strokeWidth={Math.max(1.5, cellSize * 0.06)}
                      strokeDasharray={`${Math.max(3, cellSize * 0.12)} ${Math.max(3, cellSize * 0.12)}`}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {points.map((p, index) => (
                    <circle
                      key={`${token.id}-${index}`}
                      cx={p.cx}
                      cy={p.cy}
                      r={Math.max(2.5, cellSize * 0.095)}
                      fill={color}
                      stroke="#020617"
                      strokeWidth={Math.max(1, cellSize * 0.025)}
                      opacity={0.55 + (index / points.length) * 0.45}
                    />
                  ))}
                </g>
              )
            })}
          </svg>

          {/* Линейка: отрезки между точками и подпись в футах */}
          {rulerPoints.length > 0 && (
            <svg className="pointer-events-none absolute inset-0 z-[6]" width={width} height={height}>
              {rulerPoints.slice(1).map((point, index) => {
                const previous = rulerPoints[index]
                const x1 = (previous.x + 0.5) * cellSize
                const y1 = (previous.y + 0.5) * cellSize
                const x2 = (point.x + 0.5) * cellSize
                const y2 = (point.y + 0.5) * cellSize
                const feet = Math.round(Math.hypot(point.x - previous.x, point.y - previous.y) * 5)
                return (
                  <g key={`ruler-${index}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#22d3ee"
                      strokeWidth={Math.max(2, cellSize * 0.075)}
                      strokeDasharray={`${Math.max(5, cellSize * 0.18)} ${Math.max(3, cellSize * 0.1)}`}
                      strokeLinecap="round"
                    />
                    <rect
                      x={(x1 + x2) / 2 - 26}
                      y={(y1 + y2) / 2 - 11}
                      width={52}
                      height={20}
                      rx={6}
                      fill="#083344"
                      stroke="#22d3ee"
                      strokeWidth={1}
                    />
                    <text
                      x={(x1 + x2) / 2}
                      y={(y1 + y2) / 2 + 3}
                      textAnchor="middle"
                      fill="#a5f3fc"
                      fontSize={11}
                      fontWeight={700}
                    >
                      {feet} фт
                    </text>
                  </g>
                )
              })}
              {rulerPoints.map((point, index) => (
                <circle
                  key={`ruler-point-${index}`}
                  cx={(point.x + 0.5) * cellSize}
                  cy={(point.y + 0.5) * cellSize}
                  r={Math.max(3, cellSize * 0.11)}
                  fill="#22d3ee"
                  stroke="#083344"
                  strokeWidth={2}
                />
              ))}
              {rulerPoints.length >= 2 && (() => {
                const start = rulerPoints[0]
                const end = rulerPoints[rulerPoints.length - 1]
                const total = rulerPoints.slice(1).reduce(
                  (sum, point, index) =>
                    sum + Math.round(Math.hypot(point.x - rulerPoints[index].x, point.y - rulerPoints[index].y) * 5),
                  0,
                )
                const lx = (end.x + 0.5) * cellSize + 12
                const ly = (end.y + 0.5) * cellSize - 22
                const label = `Σ ${total} фт`
                return (
                  <g>
                    <rect x={lx - 4} y={ly - 13} width={label.length * 7 + 10} height={20} rx={6} fill="#164e63" stroke="#67e8f9" />
                    <text x={lx + 1} y={ly + 1} fill="#ecfeff" fontSize={12} fontWeight={800}>
                      {label}
                    </text>
                    <title>{`От ${start.x + 1}:${start.y + 1} до ${end.x + 1}:${end.y + 1}`}</title>
                  </g>
                )
              })()}
            </svg>
          )}

          {/* Отметки игроков и мастера */}
          {marks.map((mark) => (
            <button
              key={mark.id}
              type="button"
              title={`${mark.authorName}${mark.note ? `: ${mark.note}` : ""}${
                isMaster || (ownerUserId && mark.userId === ownerUserId) ? " · клик чтобы убрать" : ""
              }`}
              onClick={(event) => {
                event.stopPropagation()
                if (isMaster || (ownerUserId && mark.userId === ownerUserId)) onRemoveMark?.(mark.id)
              }}
              className="absolute z-[7] flex items-center justify-center rounded-full bg-slate-950/70 shadow ring-1 ring-amber-500/40 transition hover:scale-110"
              style={{
                left: (mark.x + 0.5) * cellSize,
                top: (mark.y + 0.5) * cellSize,
                width: Math.max(18, cellSize * 0.48),
                height: Math.max(18, cellSize * 0.48),
                transform: "translate(-50%, -50%)",
                fontSize: Math.max(10, cellSize * 0.28),
              }}
            >
              {mark.icon}
            </button>
          ))}

          {/* Токены чётко по центру клетки */}
          {tokens.map((token) => {
            const isSelected = token.id === popupOrSelectedId
            const isActiveTurn = token.id === activeTokenId && !!activeTokenId
            const isOwn = ownerTokenIds.includes(token.id)
            const canSelect = isMaster || isOwn || token.isEnemy
            return (
              <button
                key={token.id}
                type="button"
                title={`${token.enemy && token.revealLevel < 5 ? "Неизвестное существо" : token.name} · ${remainingFeet(token)} фт осталось`}
                onClick={(event) => {
                  event.stopPropagation()
                  if (!canSelect) return
                  setPopupHidden(false)
                  setPopupTokenId(token.id)
                  onSelectToken(token)
                }}
                className={`absolute flex items-center justify-center rounded-full border-2 shadow-lg transition hover:scale-105 ${
                  token.isEnemy
                    ? "border-rose-500 bg-rose-950/90 text-rose-200"
                    : tokenColors[token.color] ?? tokenColors.amber
                } ${isActiveTurn ? "z-20 ring-[5px] ring-cyan-300/90 shadow-[0_0_18px_rgba(34,211,238,0.85)]" : isSelected ? "z-20 ring-4 ring-amber-300/80" : "z-10"}`}
                style={{
                  left: (token.x + 0.5) * cellSize,
                  top: (token.y + 0.5) * cellSize,
                  width: cellSize - 4,
                  height: cellSize - 4,
                  transform: "translate(-50%, -50%)",
                }}
              >
                {token.avatarUrl && !token.isEnemy ? (
                  <img
                    src={token.avatarUrl}
                    alt=""
                    className="h-full w-full rounded-full object-cover"
                    draggable={false}
                  />
                ) : (
                  <span className="text-sm font-black" style={{ fontSize: Math.max(11, cellSize * 0.36) }}>
                    {token.isEnemy ? "☠" : token.name.charAt(0)}
                  </span>
                )}
                {token.initiative !== 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-cyan-300 bg-slate-950 px-0.5 font-mono text-[9px] font-bold text-cyan-200">
                    {token.initiative}
                  </span>
                )}
                {isActiveTurn && token.hasBonusAction && !token.bonusUsed && (
                  <span
                    title="Бонусное действие доступно"
                    className="absolute -bottom-1 -left-1 flex h-4 items-center rounded-full border border-amber-300 bg-amber-950 px-1 text-[9px] font-bold text-amber-200"
                  >
                    ⚡
                  </span>
                )}
                {token.isEnemy && token.enemy && token.revealLevel >= 20 && token.enemy.maxHp > 0 && (
                  <span className="absolute -bottom-1 left-1/2 h-1.5 w-4/5 -translate-x-1/2 overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-700">
                    <span
                      className="block h-full bg-rose-500"
                      style={{ width: `${Math.max(0, Math.min(100, (token.enemy.hp / token.enemy.maxHp) * 100))}%` }}
                    />
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Всплывающее окно на карте */}
        {selected && (isMaster || selected.isEnemy || ownerTokenIds.includes(selected.id)) && (
          <div
            onClick={(event) => event.stopPropagation()}
            className="absolute z-30 w-72 rounded-xl border border-amber-700/60 bg-slate-950/95 p-3 text-xs shadow-2xl backdrop-blur"
            style={{ left: popupLeft, top: popupTop }}
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {selected.isEnemy && <span className="text-sm">☠</span>}
                  <span className="truncate text-sm font-bold text-amber-100">
                    {selected.isEnemy && selected.revealLevel < 5 && !isMaster
                      ? "Неизвестное существо"
                      : selected.name}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">
                  {selected.isEnemy ? "Враг" : "Герой"} · кл. {selected.x + 1}:{selected.y + 1} · осталось{" "}
                  {remainingFeet(selected)} фт
                </div>
              </div>
              <button
                type="button"
                aria-label="Скрыть подсказку"
                title="Скрыть подсказку"
                onClick={() => {
                  setPopupHidden(true)
                  setPopupTokenId(null)
                }}
                className="rounded p-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X size={14} />
              </button>
            </div>

            {selected.isEnemy && selected.enemy ? (
              <MasterEnemyPopup
                token={selected}
                isMaster={isMaster}
                onSetReveal={onSetReveal}
                onSetHp={onSetHp}
                onToggleDash={onToggleDash}
                onToggleBonusAction={onToggleBonusAction}
                onRemoveToken={onRemoveToken}
              />
            ) : (
              <div className="space-y-2">
                {!selected.isEnemy && (isMaster || ownerTokenIds.includes(selected.id)) && (
                  <>
                    <div className="text-slate-300">
                      Скорость {selected.speed} фт · движение {selected.movedFeet} фт
                      {selected.dashUsed && " · рывок"}
                    </div>
                    {onToggleDash && (
                      <button
                        type="button"
                        onClick={() => onToggleDash(selected.id)}
                        className="rounded border border-cyan-700/60 bg-cyan-950/40 px-2 py-1 text-[11px] text-cyan-200 hover:border-cyan-500"
                      >
                        {selected.dashUsed ? "Отменить рывок" : "Объявить рывок"}
                      </button>
                    )}
                    {selected.hasBonusAction &&
                      selected.id === activeTokenId &&
                      (isMaster || ownerTokenIds.includes(selected.id)) && (
                        <button
                          type="button"
                          onClick={() => onToggleBonusAction?.(selected.id)}
                          className={`rounded border px-2 py-1 text-[11px] transition ${
                            selected.bonusUsed
                              ? "border-rose-700/60 bg-rose-950/40 text-rose-200"
                              : "border-amber-400/70 bg-amber-700/25 text-amber-100"
                          }`}
                        >
                          {selected.bonusUsed ? "⚡ Бонусное действие потрачено" : "⚡ Бонусное действие доступно"}
                        </button>
                      )}
                  </>
                )}
                {isMaster && onRemoveToken && (
                  <button
                    type="button"
                    onClick={() => onRemoveToken(selected.id)}
                    className="block text-[10px] text-red-400 hover:text-red-300"
                  >
                    Убрать со стола
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MasterEnemyPopup({
  token,
  isMaster,
  onSetReveal,
  onSetHp,
  onToggleDash,
  onToggleBonusAction,
  onRemoveToken,
}: {
  token: TokenData
  isMaster: boolean
  onSetReveal?: (tokenId: string, level: number) => void
  onSetHp?: (tokenId: string, hp: number) => void
  onToggleDash?: (tokenId: string) => void
  onToggleBonusAction?: (tokenId: string) => void
  onRemoveToken?: (tokenId: string) => void
}) {
  const enemy = token.enemy!
  const seen = isMaster ? revealEnemy(enemy, 95) : revealEnemy(enemy, token.revealLevel)

  return (
    <div className="space-y-2">
      <div className="text-[11px] text-rose-200/80">{seen.subtitle}</div>

      {isMaster && (
        <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-2">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-slate-200">Хиты мастера</span>
            <span className="font-mono text-rose-300">
              {enemy.hp} / {enemy.maxHp} · КД {enemy.ac}
            </span>
          </div>
          {onSetHp && (
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onSetHp(token.id, enemy.hp - 5)}
                className="rounded border border-rose-700/60 bg-rose-950/40 px-2 py-0.5 text-[10px] text-rose-200"
              >
                −5 HP
              </button>
              <button
                type="button"
                onClick={() => onSetHp(token.id, enemy.hp + 5)}
                className="rounded border border-emerald-700/60 bg-emerald-950/40 px-2 py-0.5 text-[10px] text-emerald-200"
              >
                +5 HP
              </button>
            </div>
          )}
        </div>
      )}

      {seen.hp && (
        <div className="rounded-lg border border-slate-700 bg-slate-900/60 px-2 py-1 text-slate-200">
          Хиты: <span className="font-semibold text-rose-300">{seen.hp.current} / {seen.hp.max}</span> · КД{" "}
          <span className="font-semibold text-sky-300">{seen.ac}</span>
        </div>
      )}

      {isMaster && onSetReveal && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/20 p-2">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
            Раскрытие характеристик
          </div>
          <div className="flex flex-wrap gap-1">
            {REVEAL_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                title={REVEAL_LABELS[level]}
                onClick={() => onSetReveal(token.id, level)}
                className={`rounded border px-1.5 py-0.5 text-[10px] transition ${
                  token.revealLevel === level
                    ? "border-amber-400 bg-amber-600/40 text-amber-100"
                    : "border-slate-700 bg-slate-900 text-slate-400 hover:border-amber-600"
                }`}
              >
                {level}%
              </button>
            ))}
          </div>
          <div className="mt-1 text-[10px] text-amber-200/70">{REVEAL_LABELS[token.revealLevel]}</div>
        </div>
      )}

      {seen.stats && (
        <div className="grid grid-cols-3 gap-1">
          {seen.stats.map((stat) => (
            <div key={stat.label} className="rounded border border-slate-700 bg-slate-900/60 px-1.5 py-0.5 text-center">
              <span className="text-[9px] text-slate-400">{stat.label}</span>
              <span className="ml-1 font-mono text-slate-100">{stat.value}</span>
              <span className="ml-0.5 font-mono text-[10px] text-amber-300">({stat.mod})</span>
            </div>
          ))}
        </div>
      )}

      {seen.attacks && seen.attacks.length > 0 && (
        <div className="rounded-lg border border-slate-700 bg-slate-900/60 p-2">
          <div className="mb-1 text-[10px] uppercase tracking-wide text-rose-300">Атаки и оружие</div>
          {seen.attacks.map((attack, index) => (
            <div key={index} className="text-[11px] text-slate-200">
              <span className="font-semibold">{attack.name}</span>{" "}
              <span className="font-mono text-amber-300">{attack.atkBonus}</span> ·{" "}
              <span className="font-mono text-slate-300">{attack.damage}</span>
            </div>
          ))}
          {seen.speed !== undefined && (
            <div className="mt-1 text-[10px] text-slate-400">
              Скорость {seen.speed} фт · инициатива {seen.initiative && seen.initiative >= 0 ? "+" : ""}
              {seen.initiative ?? 0}
            </div>
          )}
        </div>
      )}

      {isMaster && (
        <div className="space-y-1 rounded-lg border border-slate-700 bg-slate-900/60 p-2 text-[10px] text-slate-300">
          <div>
            Основные статы:{" "}
            {(["str", "dex", "con", "int", "wis", "cha"] as const)
              .map((key) => `${key.toUpperCase()} ${enemy.stats[key] ?? 10}(${abilityMod(enemy.stats[key] ?? 10)})`)
              .join(" ")}
          </div>
          {enemy.equipment && <div>Снаряжение: {enemy.equipment}</div>}
          {enemy.inventory.length > 0 && (
            <div>Инвентарь: {enemy.inventory.map((item) => `${item.name}×${item.qty}`).join(", ")}</div>
          )}
          {enemy.notes && <p className="whitespace-pre-wrap text-slate-400">{enemy.notes}</p>}
        </div>
      )}

      {!isMaster && (
        <div className="text-[10px] text-slate-500">{seen.nextHint}</div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {onToggleDash && (
          <button
            type="button"
            onClick={() => onToggleDash(token.id)}
            className="rounded border border-cyan-700/60 bg-cyan-950/40 px-2 py-0.5 text-[10px] text-cyan-200"
          >
            {token.dashUsed ? "Без рывка" : "Рывок"}
          </button>
        )}
        {isMaster && onRemoveToken && (
          <button
            type="button"
            onClick={() => onRemoveToken(token.id)}
            className="ml-auto text-[10px] text-red-400 hover:text-red-300"
          >
            Убрать со стола
          </button>
        )}
      </div>
    </div>
  )
}
