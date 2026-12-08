export type InventoryItem = {
  id: string
  name: string
  qty: number
  note: string
  /** Вес одной единицы предмета в фунтах. */
  weight: number
}

/** В D&D 5e 50 монет весят 1 фунт. */
export const COINS_PER_POUND = 50

function clampWeight(raw: unknown): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return Math.min(9999, Math.round(parsed * 100) / 100)
}

/**
 * Приводит произвольное значение из БД/JSON к безопасному списку предметов.
 * Пустые названия отбрасываются, количество ограничивается 0..9999,
 * вес — 0..9999 с точностью до сотых.
 */
export function normalizeInventory(raw: unknown): InventoryItem[] {
  if (!Array.isArray(raw)) return []

  return raw
    .map((entry, index) => {
      const item = (entry ?? {}) as Record<string, unknown>
      const name = typeof item.name === "string" ? item.name.trim().slice(0, 120) : ""
      const qtyRaw = Number(item.qty)
      const qty = Number.isFinite(qtyRaw)
        ? Math.min(9999, Math.max(0, Math.floor(qtyRaw)))
        : 0
      const note = typeof item.note === "string" ? item.note.trim().slice(0, 300) : ""
      const id =
        typeof item.id === "string" && item.id
          ? item.id.slice(0, 64)
          : `item-${index}`
      const weight = clampWeight(item.weight)

      return { id, name, qty, note, weight }
    })
    .filter((item) => item.name.length > 0)
}

/** Вес золота в фунтах. */
export function coinWeight(gold: number): number {
  if (!Number.isFinite(gold) || gold <= 0) return 0
  return gold / COINS_PER_POUND
}

/** Суммарный вес одного предмета (с учётом количества). */
export function itemWeight(item: InventoryItem): number {
  return Math.max(0, item.qty) * clampWeight(item.weight)
}

/** Общий вес инвентаря вместе с золотом, в фунтах. */
export function inventoryWeight(items: InventoryItem[], gold = 0): number {
  const total = items.reduce((sum, item) => sum + itemWeight(item), 0) + coinWeight(gold)
  return Math.round(total * 100) / 100
}

/** Форматирует вес для отображения: «12,5 фнт». */
export function formatWeight(pounds: number): string {
  if (!Number.isFinite(pounds) || pounds <= 0) return "0 фнт"
  const rounded = Math.round(pounds * 100) / 100
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",")
  return `${text} фнт`
}
