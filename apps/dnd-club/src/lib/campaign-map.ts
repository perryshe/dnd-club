/**
 * Изолированный модуль интерактивной карты кампании D&D 5e.
 * Здесь живут типы фишек, стартовый набор «Пропавший корован»
 * и безопасная работа с localStorage / JSON-экспортом.
 * Никаких зависимостей от БД или остального приложения.
 */

export type MapPinType =
  | "city"
  | "fortress"
  | "battle"
  | "camp"
  | "treasure"
  | "rumor"
  | "boss"
  | "goal"

export type MapPinStatus = "visited" | "unvisited" | "active"

export type MapPin = {
  id: string
  name: string
  type: MapPinType
  /** Позиция в процентах от ширины карты (0–100). */
  x: number
  /** Позиция в процентах от высоты карты (0–100). */
  y: number
  description: string
  status: MapPinStatus
  /** Дата в формате ГГГГ-ММ-ДД. */
  date: string
  /** Порядковый номер в линии маршрута (0 или null — вне маршрута). */
  routeOrder: number | null
  /** Связанное проведённое мероприятие из летописи (описание подтягивается автоматически). */
  eventId?: string
  eventTitle?: string
  eventDescription?: string
  eventDate?: string
  eventHref?: string
}

export type MapEvent = {
  id: string
  title: string
  date: string
  description: string
  href: string
  status?: string
}

export type MapImageOption = {
  id: string
  name: string
  url: string
}

export type MapSaveData = {
  version: 1
  imageUrl?: string
  pins: MapPin[]
}

export type MarkerKind = {
  id: MapPinType
  label: string
  shortLabel: string
  icon: string
  color: string
  hint: string
}

/** 8 типов фишек: иконка, цвет, подсказка. */
export const MARKER_KINDS: MarkerKind[] = [
  { id: "city", label: "Город", shortLabel: "Город", icon: "🏙", color: "#38bdf8", hint: "Поселение, торговля, отдых" },
  { id: "fortress", label: "Крепость", shortLabel: "Крепость", icon: "🏰", color: "#cbd5e1", hint: "Стена, башня, гарнизон" },
  { id: "battle", label: "Битва / опасное место", shortLabel: "Опасность", icon: "⚔️", color: "#f87171", hint: "Засада, сражение, ловушка" },
  { id: "camp", label: "Лагерь / привал", shortLabel: "Привал", icon: "🏕", color: "#4ade80", hint: "Стоянка, костёр, сон" },
  { id: "treasure", label: "Сокровище / находка", shortLabel: "Находка", icon: "💎", color: "#fbbf24", hint: "Клад, реликвия, добыча" },
  { id: "rumor", label: "Неизвестно / слух", shortLabel: "Слух", icon: "❓", color: "#c084fc", hint: "Догадка, легенда, вопрос" },
  { id: "boss", label: "Босс / логово", shortLabel: "Логово", icon: "🐉", color: "#dc2626", hint: "Главный враг, логово, пещера" },
  { id: "goal", label: "Текущая цель партии", shortLabel: "Цель", icon: "🚩", color: "#fb7185", hint: "Пульсирующая цель отряда" },
]

export const MARKER_KIND_MAP: Record<MapPinType, MarkerKind> = Object.fromEntries(
  MARKER_KINDS.map((kind) => [kind.id, kind]),
) as Record<MapPinType, MarkerKind>

export const PIN_STATUSES: { id: MapPinStatus; label: string; color: string }[] = [
  { id: "visited", label: "Посещено", color: "text-emerald-300 border-emerald-700/70 bg-emerald-950/50" },
  { id: "unvisited", label: "Не посещено", color: "text-slate-300 border-slate-600 bg-slate-800/70" },
  { id: "active", label: "Активно", color: "text-amber-200 border-amber-600/70 bg-amber-950/60" },
]

export const PIN_STATUS_MAP: Record<MapPinStatus, string> = Object.fromEntries(
  PIN_STATUSES.map((status) => [status.id, status.label]),
) as Record<MapPinStatus, string>

/** Стартовая карта-пергамент (можно заменить своим PNG/JPG/SVG). */
export const DEFAULT_MAP_IMAGE = "/images/campaign-map-parchment.svg"

/** Канонический ключ кампании «Пропавший корован»: общий для /map и /<slug>/map. */
export const KOROVAN_MAP_KEY = "progavshiy-korovan"

/** Пустой стартовый набор для кампаний без предзаполненных фишек. */
export const EMPTY_STARTER_PINS: MapPin[] = []

/**
 * Ключ хранилища фишек для кампании.
 * «Пропавший корован» всегда использует один и тот же ключ независимо от slug в БД,
 * чтобы фишки с /map и с /<slug>/map были одними и теми же.
 */
export function campaignMapStorageKey(slug: string, name?: string): string {
  if (/корован/i.test(name ?? "") || /korovan/i.test(slug)) return KOROVAN_MAP_KEY
  return slug || KOROVAN_MAP_KEY
}

/** Ключ в localStorage: у каждой кампании свой набор фишек. */
export function mapStorageKey(storageKey: string): string {
  return `dnd-club:campaign-map:v1:${storageKey}`
}

/** Стартовый набор фишек для кампании «Пропавший корован». */
export const STARTER_KOROVAN_PINS: MapPin[] = [
  {
    id: "starter-tikhobrod",
    name: "Тихоброд",
    type: "city",
    x: 24,
    y: 41,
    description:
      "Тихий торговый городок у переправы через реку. Отсюда партия начала поиски пропавшего корована и узнала первые слухи о Кривой Лапе.",
    status: "visited",
    date: "",
    routeOrder: 1,
  },
  {
    id: "starter-old-road",
    name: "Старая трактовая дорога",
    type: "goal",
    x: 42,
    y: 50,
    description:
      "Заросшая дорога, по которой не ездили много лет. Следы колёс ведут от Тихоброда к Оврагу, а затем в горы — текущая цель партии.",
    status: "active",
    date: "",
    routeOrder: 2,
  },
  {
    id: "starter-ravine",
    name: "Овраг",
    type: "camp",
    x: 58,
    y: 64,
    description:
      "Уютный привал под старыми дубами: есть вода, укрытие от ветра и удобный спуск к дороге. Хорошее место перед подъёмом к пещере.",
    status: "visited",
    date: "",
    routeOrder: 3,
  },
  {
    id: "starter-crooked-paw",
    name: "Пещера Кривой Лапы",
    type: "boss",
    x: 79,
    y: 29,
    description:
      "Мрачное логово высоко в скалах. Говорят, именно здесь скрывается разбойник Кривая Лапа — и, возможно, пропавший корован.",
    status: "unvisited",
    date: "",
    routeOrder: 4,
  },
]

export function todayISO(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(min, Math.min(max, num))
}

function cleanString(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

/** Приводит неизвестные данные (localStorage / импорт) к безопасному виду. */
export function normalizePin(raw: unknown, index = 0): MapPin | null {
  if (!raw || typeof raw !== "object") return null
  const obj = raw as Record<string, unknown>
  const name = cleanString(obj.name, 100)
  if (!name) return null
  const type = MARKER_KIND_MAP[obj.type as MapPinType] ? (obj.type as MapPinType) : "rumor"
  const status = PIN_STATUS_MAP[obj.status as MapPinStatus]
    ? (obj.status as MapPinStatus)
    : "unvisited"
  const order = obj.routeOrder === null || obj.routeOrder === "" || obj.routeOrder === undefined
    ? null
    : clamp(obj.routeOrder, 1, 999, 0)

  return {
    id: cleanString(obj.id, 80) || `pin-${Date.now()}-${index}`,
    name,
    type,
    x: clamp(obj.x, 0, 100, 50),
    y: clamp(obj.y, 0, 100, 50),
    description: cleanString(obj.description, 2000),
    status,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(obj.date ?? "")) ? String(obj.date) : "",
    routeOrder: order && order > 0 ? Math.round(order) : null,
    eventId: cleanString(obj.eventId, 80) || undefined,
    eventTitle: cleanString(obj.eventTitle, 160) || undefined,
    eventDescription: cleanString(obj.eventDescription, 2000) || undefined,
    eventDate: cleanString(obj.eventDate, 40) || undefined,
    eventHref: cleanString(obj.eventHref, 300) || undefined,
  }
}

export function normalizePins(raw: unknown): MapPin[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 300).map((item, index) => normalizePin(item, index)).filter((p): p is MapPin => p !== null)
}

export function loadMapState(key: string): MapSaveData | null {
  if (typeof window === "undefined") return null
  try {
    const text = window.localStorage.getItem(mapStorageKey(key))
    if (!text) return null
    const data = JSON.parse(text) as Record<string, unknown>
    return {
      version: 1,
      imageUrl: typeof data.imageUrl === "string" && data.imageUrl ? data.imageUrl : undefined,
      pins: normalizePins(data.pins),
    }
  } catch {
    return null
  }
}

export function saveMapState(key: string, data: MapSaveData): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(mapStorageKey(key), JSON.stringify(data))
  } catch {
    // Приватный режим или переполнение хранилища — карта всё равно работает в памяти.
  }
}

/** Разбирает выгруженный JSON; бросает понятную ошибку при битом файле. */
export function parseMapExport(text: string): MapSaveData {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("Файл не похож на JSON.")
  }
  if (!data || typeof data !== "object") throw new Error("В файле нет данных карты.")
  const obj = data as Record<string, unknown>
  if (!Array.isArray(obj.pins)) throw new Error("В файле нет списка фишек (pins).")
  const pins = normalizePins(obj.pins)
  return {
    version: 1,
    imageUrl: typeof obj.imageUrl === "string" && obj.imageUrl ? obj.imageUrl : undefined,
    pins,
  }
}

/** Точки маршрута в порядке routeOrder, затем по порядку добавления. */
export function routePoints(pins: MapPin[]): MapPin[] {
  return pins
    .filter((pin) => pin.routeOrder !== null && pin.routeOrder > 0)
    .sort((a, b) => (a.routeOrder ?? 0) - (b.routeOrder ?? 0))
}

export function eventDescription(event: MapEvent): string {
  return (event.description || "").trim().slice(0, 1200)
}
