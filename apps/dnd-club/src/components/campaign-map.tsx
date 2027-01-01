"use client"

/**
 * Интерактивная карта кампании: один изолированный клиентский модуль.
 * Без тяжёлых библиотек — чистый React + CSS transform для зума/панорамирования
 * и SVG-слой для маршрута. Данные фишек хранятся в localStorage + JSON-экспорт.
 */

import "./campaign-map.css"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  DEFAULT_MAP_IMAGE,
  MARKER_KINDS,
  MARKER_KIND_MAP,
  PIN_STATUSES,
  PIN_STATUS_MAP,
  STARTER_KOROVAN_PINS,
  eventDescription,
  loadMapState,
  parseMapExport,
  routePoints,
  saveMapState,
  todayISO,
  type MapEvent,
  type MapImageOption,
  type MapPin,
  type MapPinStatus,
  type MapPinType,
} from "@/lib/campaign-map"

export type CampaignMapProps = {
  /** Уникальный ключ кампании для localStorage (обычно slug). */
  storageKey: string
  title?: string
  subtitle?: string
  starterPins?: MapPin[]
  /** Проведённые мероприятия: при выборе описание подтягивается в фишку автоматически. */
  events?: MapEvent[]
  /** Загруженные на сайт карты кампании — можно переключать прямо на карте. */
  mapImages?: MapImageOption[]
  defaultImageUrl?: string
}

type Draft = { pin: MapPin; isNew: boolean }
type PointerPos = { x: number; y: number }

const MIN_ZOOM = 0.7
const MAX_ZOOM = 4

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export default function CampaignMap({
  storageKey,
  title = "Карта кампании",
  subtitle = "Пропавший корован",
  starterPins = STARTER_KOROVAN_PINS,
  events = [],
  mapImages = [],
  defaultImageUrl = DEFAULT_MAP_IMAGE,
}: CampaignMapProps) {
  const [pins, setPins] = useState<MapPin[]>(starterPins)
  const [imageUrl, setImageUrl] = useState(defaultImageUrl)
  const [ratio, setRatio] = useState("3 / 2")
  const [loaded, setLoaded] = useState(false)

  const [hiddenKinds, setHiddenKinds] = useState<MapPinType[]>([])
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [addMode, setAddMode] = useState(false)
  const [showRoute, setShowRoute] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  const viewportRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const zoomRef = useRef(1)
  const panRef = useRef({ x: 0, y: 0 })
  const pointersRef = useRef(new Map<number, PointerPos>())
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number; moved: boolean } | null>(null)
  const pinchRef = useRef<{ dist: number; midX: number; midY: number; zoom: number; pan: { x: number; y: number } } | null>(null)
  const suppressClickRef = useRef(false)

  const applyView = useCallback((z: number, p: { x: number; y: number }) => {
    zoomRef.current = z
    panRef.current = p
    setZoom(z)
    setPan(p)
  }, [])

  const resetView = useCallback(() => applyView(1, { x: 0, y: 0 }), [applyView])

  /** Меняет масштаб так, чтобы точка под курсором/пальцем осталась на месте. */
  const zoomAround = useCallback((clientX: number, clientY: number, factor: number) => {
    const rect = viewportRef.current?.getBoundingClientRect()
    if (!rect) return
    const dx = clientX - (rect.left + rect.width / 2)
    const dy = clientY - (rect.top + rect.height / 2)
    const next = clamp(zoomRef.current * factor, MIN_ZOOM, MAX_ZOOM)
    const k = next / zoomRef.current
    applyView(next, {
      x: dx - (dx - panRef.current.x) * k,
      y: dy - (dy - panRef.current.y) * k,
    })
  }, [applyView])

  /** Зум кнопками относительно центра карты. */
  const zoomByButton = useCallback((factor: number) => {
    const rect = viewportRef.current?.getBoundingClientRect()
    if (!rect) return
    zoomAround(rect.left + rect.width / 2, rect.top + rect.height / 2, factor)
  }, [zoomAround])

  // Wheel слушаем нативным не-пассивным обработчиком, чтобы страница не прокручивалась при зуме.
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      // Прокрутка карточки фишки не должна менять масштаб карты.
      if ((event.target as HTMLElement).closest(".cm-popup, .cm-zoom")) return
      event.preventDefault()
      zoomAround(event.clientX, event.clientY, Math.exp(-event.deltaY * 0.0015))
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [zoomAround])

  // Загрузка сохранённых фишек из localStorage (при смене кампании).
  useEffect(() => {
    setPins(starterPins)
    setImageUrl(defaultImageUrl)
    const saved = loadMapState(storageKey)
    if (saved) {
      if (saved.pins.length > 0) setPins(saved.pins)
      if (saved.imageUrl) setImageUrl(saved.imageUrl)
    }
    setLoaded(true)
    // starterPins и defaultImageUrl задаются один раз при монтировании/смене storageKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey])

  // Автосохранение после загрузки (не перетираем localStorage стартовым набором).
  useEffect(() => {
    if (!loaded) return
    saveMapState(storageKey, { version: 1, imageUrl, pins })
  }, [loaded, storageKey, pins, imageUrl])

  // Escape закрывает форму или карточку; фокус на поле названия новой фишки.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      if (draft) setDraft(null)
      else if (selectedId) setSelectedId(null)
      else if (addMode) setAddMode(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [draft, selectedId, addMode])

  useEffect(() => {
    if (draft?.isNew) nameInputRef.current?.focus()
  }, [draft?.isNew])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const selectedPin = useMemo(
    () => pins.find((pin) => pin.id === selectedId) ?? null,
    [pins, selectedId],
  )

  const needle = query.trim().toLowerCase()
  const visiblePins = useMemo(
    () =>
      pins.filter((pin) => {
        if (hiddenKinds.includes(pin.type)) return false
        if (!needle) return true
        return `${pin.name} ${pin.description} ${MARKER_KIND_MAP[pin.type].label}`
          .toLowerCase()
          .includes(needle)
      }),
    [pins, hiddenKinds, needle],
  )

  const route = useMemo(
    () => (showRoute ? routePoints(visiblePins) : []),
    [showRoute, visiblePins],
  )
  const visitedCount = pins.filter((pin) => pin.status === "visited").length

  function toggleKind(type: MapPinType) {
    setHiddenKinds((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    )
  }

  function startAddAt(clientX: number, clientY: number) {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = clamp(Math.round(((clientX - rect.left) / rect.width) * 1000) / 10, 2, 98)
    const y = clamp(Math.round(((clientY - rect.top) / rect.height) * 1000) / 10, 2, 98)
    const fresh: MapPin = {
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: "",
      type: "rumor",
      x,
      y,
      description: "",
      status: "unvisited",
      date: todayISO(),
      routeOrder: null,
    }
    setSelectedId(null)
    setDraft({ pin: fresh, isNew: true })
  }

  function openEditor(pin: MapPin) {
    setSelectedId(null)
    setDraft({ pin: { ...pin }, isNew: false })
  }

  function patchDraft(patch: Partial<MapPin>) {
    setDraft((prev) => (prev ? { ...prev, pin: { ...prev.pin, ...patch } } : prev))
  }

  /** При выборе мероприятия из летописи подтягиваем его название, описание и дату. */
  function attachEvent(eventId: string) {
    const event = events.find((item) => item.id === eventId)
    patchDraft({
      eventId: event?.id,
      eventTitle: event?.title,
      eventDescription: event ? eventDescription(event) : undefined,
      eventDate: event?.date,
      eventHref: event?.href,
    })
  }

  function saveDraft() {
    if (!draft) return
    const name = draft.pin.name.trim()
    if (!name) {
      nameInputRef.current?.focus()
      return
    }
    const clean: MapPin = {
      ...draft.pin,
      name: name.slice(0, 100),
      description: draft.pin.description.trim().slice(0, 2000),
      x: clamp(Number(draft.pin.x) || 0, 0, 100),
      y: clamp(Number(draft.pin.y) || 0, 0, 100),
      routeOrder: draft.pin.routeOrder && draft.pin.routeOrder > 0 ? Math.round(draft.pin.routeOrder) : null,
    }
    setPins((prev) => (draft.isNew ? [...prev, clean] : prev.map((p) => (p.id === clean.id ? clean : p))))
    setDraft(null)
    setSelectedId(clean.id)
    setAddMode(false)
    setNotice(draft.isNew ? `Фишка «${clean.name}» добавлена` : `Фишка «${clean.name}» обновлена`)
  }

  function deletePin(pin: MapPin) {
    if (!window.confirm(`Удалить фишку «${pin.name}» с карты?`)) return
    setPins((prev) => prev.filter((p) => p.id !== pin.id))
    setSelectedId(null)
    setDraft(null)
    setNotice(`Фишка «${pin.name}» удалена`)
  }

  function exportJson() {
    const payload = {
      version: 1,
      campaign: storageKey,
      exportedAt: new Date().toISOString(),
      imageUrl,
      pins,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `campaign-map-${storageKey.replace(/[^a-zA-Z0-9_-]/g, "_") || "export"}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice("Карта сохранена в JSON-файл")
  }

  async function importJson(file: File | undefined) {
    if (!file) return
    try {
      const parsed = parseMapExport(await file.text())
      setPins(parsed.pins)
      if (parsed.imageUrl) setImageUrl(parsed.imageUrl)
      setSelectedId(null)
      setNotice(`Загружено фишек: ${parsed.pins.length}`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Не удалось прочитать файл")
    } finally {
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  function resetToStarter() {
    if (!window.confirm("Вернуть стартовый набор фишек? Текущие правки в этом браузере будут заменены.")) return
    setPins(starterPins)
    setImageUrl(defaultImageUrl)
    setSelectedId(null)
    setDraft(null)
    resetView()
    setNotice("Стартовый набор восстановлен")
  }

  // ---- Управление жестами (мышь + touch через Pointer Events) ----
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    suppressClickRef.current = false
    const target = event.target as HTMLElement
    if (target.closest(".cm-pin, .cm-zoom, .cm-popup")) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Некоторые браузеры не поддерживают capture для касаний — панорамирование всё равно работает.
    }
    if (pointersRef.current.size === 1) {
      dragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
        moved: false,
      }
      setDragging(true)
    } else if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values())
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        zoom: zoomRef.current,
        pan: { ...panRef.current },
      }
      dragRef.current = null
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId)) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [a, b] = Array.from(pointersRef.current.values())
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const factor = dist / pinchRef.current.dist
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2
      const rect = viewportRef.current?.getBoundingClientRect()
      if (!rect) return
      const dx = midX - (rect.left + rect.width / 2)
      const dy = midY - (rect.top + rect.height / 2)
      applyView(clamp(pinchRef.current.zoom * factor, MIN_ZOOM, MAX_ZOOM), {
        x: dx - (dx - pinchRef.current.pan.x) * factor,
        y: dy - (dy - pinchRef.current.pan.y) * factor,
      })
      return
    }

    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true
    applyView(zoomRef.current, { x: drag.panX + dx, y: drag.panY + dy })
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const wasMoved = !!dragRef.current?.moved
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    if (pointersRef.current.size === 0) {
      suppressClickRef.current = wasMoved
      dragRef.current = null
      setDragging(false)
    }
  }

  function onViewportClick(event: React.MouseEvent<HTMLDivElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (!addMode) return
    const target = event.target as HTMLElement
    if (target.closest(".cm-pin, .cm-zoom, .cm-popup")) return
    startAddAt(event.clientX, event.clientY)
  }

  return (
    <div className="cm-wrap w-full">
      <div className="cm-scroll p-3 sm:p-5">
        {/* Шапка: название и счётчик мест */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.25em] text-amber-500/80">
              🗺 {subtitle}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-wide text-amber-100 sm:text-3xl">{title}</h2>
          </div>
          <div className="rounded-xl border border-[var(--cm-border)] bg-black/30 px-3 py-2 text-sm text-amber-100">
            На карте: <strong className="text-amber-300">{pins.length}</strong> мест, из них посещено{" "}
            <strong className="text-emerald-300">{visitedCount}</strong>
          </div>
        </div>

        {/* Панель инструментов */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setAddMode((v) => !v); setSelectedId(null) }}
            className={`cm-btn ${addMode ? "cm-btn-primary" : ""}`}
            aria-pressed={addMode}
          >
            {addMode ? "✕ Отмена" : "➕ Добавить фишку"}
          </button>
          <button
            type="button"
            onClick={() => setShowRoute((v) => !v)}
            className="cm-btn"
            aria-pressed={showRoute}
            title="Показать или скрыть линию маршрута партии"
          >
            🧭 Маршрут {showRoute ? "вкл" : "выкл"}
          </button>
          <button type="button" onClick={exportJson} className="cm-btn" title="Скачать фишки в JSON">
            💾 Сохранить карту
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="cm-btn" title="Загрузить фишки из JSON">
            📂 Загрузить
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => void importJson(event.target.files?.[0])}
            aria-label="Файл JSON с фишками карты"
          />
          <button type="button" onClick={resetToStarter} className="cm-btn ml-auto" title="Вернуть стартовый набор">
            ↺ Стартовые
          </button>
        </div>

        {mapImages.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-amber-200/70">
            <span>Изображение карты:</span>
            <select
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              className="cm-select w-auto min-w-[200px] py-1 text-xs"
              aria-label="Выбрать изображение карты"
            >
              <option value={defaultImageUrl}>Стартовая карта (пергамент)</option>
              {mapImages.map((image) => (
                <option key={image.id} value={image.url}>
                  {image.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Поиск и легенда с фильтрами */}
        <div className="mb-3 space-y-2 rounded-xl border border-[var(--cm-border)] bg-black/25 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="🔍 Найти место на карте…"
              aria-label="Поиск по названиям фишек"
              className="cm-input flex-1 min-w-[180px]"
            />
            {hiddenKinds.length > 0 && (
              <button type="button" onClick={() => setHiddenKinds([])} className="cm-btn">
                Показать все
              </button>
            )}
          </div>
          <div className="cm-legend" role="group" aria-label="Фильтр типов фишек">
            {MARKER_KINDS.map((kind) => {
              const count = pins.filter((pin) => pin.type === kind.id).length
              const hidden = hiddenKinds.includes(kind.id)
              return (
                <button
                  key={kind.id}
                  type="button"
                  onClick={() => toggleKind(kind.id)}
                  className="cm-chip"
                  data-active={!hidden}
                  data-muted={hidden}
                  aria-pressed={!hidden}
                  title={kind.hint}
                >
                  <span>{kind.icon}</span>
                  <span>{kind.shortLabel}</span>
                  <span className="opacity-60">{count}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Контейнер карты с пропорциями, слоем фишек и зумом */}
        <div
          ref={viewportRef}
          className="cm-viewport"
          data-dragging={dragging}
          data-add-mode={addMode}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={onViewportClick}
          aria-label="Интерактивная карта: колесо мыши или два пальца для зума, перетаскивание для панорамирования"
        >
          <div
            ref={canvasRef}
            className="cm-canvas"
            style={{
              ["--cm-ratio" as string]: ratio,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transition: dragging ? "none" : "transform 0.12s ease-out",
            }}
          >
            <img
              src={imageUrl}
              alt={`Карта кампании «${subtitle}» с изображёнными землями, рекой, горами и старой дорогой`}
              className="cm-image"
              draggable={false}
              onLoad={(event) => {
                const img = event.currentTarget
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setRatio(`${img.naturalWidth} / ${img.naturalHeight}`)
                }
              }}
              onError={() => setImageUrl(DEFAULT_MAP_IMAGE)}
            />

            <div className="cm-overlay">
              {/* Линия маршрута между фишками в порядке routeOrder */}
              {route.length >= 2 && (
                <svg className="cm-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <polyline
                    points={route.map((pin) => `${pin.x},${pin.y}`).join(" ")}
                    fill="none"
                    stroke="#f3d69a"
                    strokeOpacity="0.8"
                    strokeWidth="2.5"
                    strokeDasharray="4 2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}

              {pins.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
                  <div className="rounded-xl border border-[var(--cm-border)] bg-black/70 px-5 py-4 text-sm text-amber-100/80">
                    На этой карте пока нет фишек. Нажмите «➕ Добавить фишку» и отметьте первое место.
                  </div>
                </div>
              )}

              {visiblePins.map((pin) => {
                const kind = MARKER_KIND_MAP[pin.type]
                return (
                  <button
                    key={pin.id}
                    type="button"
                    className="cm-pin"
                    style={{
                      left: `${pin.x}%`,
                      top: `${pin.y}%`,
                      ["--pin-color" as string]: kind.color,
                      ["--pin-glow" as string]: `${kind.color}66`,
                    }}
                    data-type={pin.type}
                    data-status={pin.status}
                    data-selected={selectedId === pin.id}
                    aria-label={`${pin.name}: ${kind.label}, ${PIN_STATUS_MAP[pin.status]}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (addMode) return
                      setSelectedId((prev) => (prev === pin.id ? null : pin.id))
                    }}
                  >
                    <span aria-hidden="true">{kind.icon}</span>
                    <span className="cm-pin-tip" aria-hidden="true">
                      {kind.icon} {pin.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {addMode && (
            <div className="cm-add-hint">👆 Кликните по карте, где поставить новую фишку</div>
          )}

          {/* Кнопки зума и сброса вида */}
          <div className="cm-zoom">
            <button type="button" className="cm-btn" onClick={() => zoomByButton(1.25)} aria-label="Приблизить карту" title="Приблизить">
              +
            </button>
            <button type="button" className="cm-btn" onClick={() => zoomByButton(0.8)} aria-label="Отдалить карту" title="Отдалить">
              −
            </button>
            <button type="button" className="cm-btn" onClick={resetView} aria-label="Сбросить вид карты" title="Сброс вида">
              ⟲
            </button>
          </div>

          {/* Всплывающая карточка выбранной фишки */}
          {selectedPin && !draft && (
            <div
              className="cm-popup"
              role="dialog"
              aria-modal="false"
              aria-labelledby="cm-popup-title"
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-xl"
                    style={{ borderColor: MARKER_KIND_MAP[selectedPin.type].color, background: "rgba(18,13,9,0.8)" }}
                    aria-hidden="true"
                  >
                    {MARKER_KIND_MAP[selectedPin.type].icon}
                  </span>
                  <div className="min-w-0">
                    <h3 id="cm-popup-title" className="text-lg font-bold leading-tight text-amber-100">
                      {selectedPin.name}
                    </h3>
                    <span className="text-xs text-amber-300/70">
                      {MARKER_KIND_MAP[selectedPin.type].label}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="cm-btn shrink-0 px-2 py-1"
                  aria-label="Закрыть карточку фишки"
                >
                  ✕
                </button>
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className={`cm-badge ${PIN_STATUSES.find((s) => s.id === selectedPin.status)?.color ?? ""}`}>
                  {PIN_STATUS_MAP[selectedPin.status]}
                </span>
                {selectedPin.date && (
                  <span className="text-xs text-amber-200/70">📅 {selectedPin.date}</span>
                )}
              </div>

              {selectedPin.description ? (
                <p className="mb-3 whitespace-pre-wrap text-sm leading-relaxed text-amber-50/90">
                  {selectedPin.description}
                </p>
              ) : (
                <p className="mb-3 text-sm italic text-amber-200/45">Описание пока не добавлено.</p>
              )}

              {selectedPin.eventTitle && (
                <div className="cm-event-card mb-3 text-amber-100/90">
                  <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400/80">
                    📖 Связанное мероприятие
                  </div>
                  <div className="mt-1 font-bold text-amber-100">{selectedPin.eventTitle}</div>
                  {selectedPin.eventDescription && (
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-amber-100/75">
                      {selectedPin.eventDescription}
                    </p>
                  )}
                  {selectedPin.eventHref && (
                    <a
                      href={selectedPin.eventHref}
                      className="mt-2 inline-block text-xs font-bold text-cyan-300 hover:text-cyan-200 underline"
                    >
                      Открыть запись в летописи →
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openEditor(selectedPin)} className="cm-btn cm-btn-primary">
                  ✎ Редактировать
                </button>
                <button type="button" onClick={() => deletePin(selectedPin)} className="cm-btn cm-btn-danger">
                  🗑 Удалить
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-3 px-1 text-xs text-amber-200/55">
          Колесо мыши или два пальца — зум · перетаскивание — панорама · фишки и заметки сохраняются в этом браузере.
        </p>

        {notice && (
          <div role="status" className="mt-3 rounded-lg border border-amber-500/50 bg-amber-950/70 px-3 py-2 text-sm text-amber-100">
            {notice}
          </div>
        )}
      </div>

      {/* Форма добавления / редактирования фишки */}
      {draft && (
        <div
          className="cm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cm-form-title"
          onClick={() => setDraft(null)}
        >
          <div className="cm-modal" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-amber-500/80">
                  {draft.isNew ? "Новое место" : "Правка фишки"}
                </p>
                <h3 id="cm-form-title" className="text-xl font-bold text-amber-100">
                  {draft.isNew ? "Добавить фишку на карту" : draft.pin.name}
                </h3>
              </div>
              <button type="button" onClick={() => setDraft(null)} className="cm-btn px-2" aria-label="Закрыть форму">
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs text-amber-200/80">
                Название *
                <input
                  ref={nameInputRef}
                  value={draft.pin.name}
                  onChange={(event) => patchDraft({ name: event.target.value })}
                  onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault() }}
                  maxLength={100}
                  placeholder="Например: Тихоброд"
                  className="cm-input mt-1"
                />
              </label>

              <div>
                <span className="block text-xs text-amber-200/80">Тип фишки</span>
                <div className="cm-type-grid mt-1.5">
                  {MARKER_KINDS.map((kind) => (
                    <button
                      key={kind.id}
                      type="button"
                      onClick={() => patchDraft({ type: kind.id })}
                      className="cm-type-btn"
                      data-active={draft.pin.type === kind.id}
                      style={{ ["--pin-color" as string]: kind.color }}
                      title={kind.label}
                      aria-pressed={draft.pin.type === kind.id}
                    >
                      <span aria-hidden="true">{kind.icon}</span>
                      <span>{kind.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-xs text-amber-200/80">
                Короткое описание
                <textarea
                  value={draft.pin.description}
                  onChange={(event) => patchDraft({ description: event.target.value })}
                  rows={3}
                  maxLength={2000}
                  placeholder="Что здесь произошло, что ищет партия…"
                  className="cm-textarea mt-1 resize-y"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block text-xs text-amber-200/80">
                  Статус
                  <select
                    value={draft.pin.status}
                    onChange={(event) => patchDraft({ status: event.target.value as MapPinStatus })}
                    className="cm-select mt-1"
                  >
                    {PIN_STATUSES.map((status) => (
                      <option key={status.id} value={status.id}>{status.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-amber-200/80">
                  Дата
                  <input
                    type="date"
                    value={draft.pin.date}
                    onChange={(event) => patchDraft({ date: event.target.value })}
                    className="cm-input mt-1"
                  />
                </label>
                <label className="block text-xs text-amber-200/80">
                  X (% по карте)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={draft.pin.x}
                    onChange={(event) => patchDraft({ x: Number(event.target.value) })}
                    className="cm-input mt-1"
                  />
                </label>
                <label className="block text-xs text-amber-200/80">
                  Y (% по карте)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={draft.pin.y}
                    onChange={(event) => patchDraft({ y: Number(event.target.value) })}
                    className="cm-input mt-1"
                  />
                </label>
              </div>

              <label className="block text-xs text-amber-200/80">
                № на маршруте (пусто — вне маршрута)
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={draft.pin.routeOrder ?? ""}
                  onChange={(event) =>
                    patchDraft({ routeOrder: event.target.value ? Number(event.target.value) : null })
                  }
                  className="cm-input mt-1"
                  placeholder="1, 2, 3…"
                />
              </label>

              {events.length > 0 && (
                <label className="block text-xs text-amber-200/80">
                  Ссылка на проведённое мероприятие
                  <select
                    value={draft.pin.eventId ?? ""}
                    onChange={(event) => attachEvent(event.target.value)}
                    className="cm-select mt-1"
                  >
                    <option value="">Без связи с летописью</option>
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.date ? `${event.date} · ` : ""}{event.title}
                      </option>
                    ))}
                  </select>
                  {draft.pin.eventDescription && (
                    <span className="mt-1 block text-[11px] text-amber-300/70">
                      Описание мероприятия подтянуто автоматически.
                    </span>
                  )}
                </label>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--cm-border)] pt-3">
                {!draft.isNew && (
                  <button type="button" onClick={() => deletePin(draft.pin)} className="cm-btn cm-btn-danger mr-auto">
                    🗑 Удалить
                  </button>
                )}
                <button type="button" onClick={() => setDraft(null)} className="cm-btn">
                  Отмена
                </button>
                <button type="button" onClick={saveDraft} className="cm-btn cm-btn-primary">
                  💾 Сохранить фишку
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
