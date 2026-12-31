export type InventoryItem = {
  id: string
  name: string
  qty: number
  note: string
  /** Вес одной единицы предмета в фунтах. */
  weight: number
  /** Предмет экипирован и даёт свой эффект. */
  equipped: boolean
  /** Тип: weapon/armor/other (для автозаполнения атаки). */
  kind: "weapon" | "armor" | "other"
  /** Бонус атаки оружия, например "+5" или "STR+PB". */
  atkBonus: string
  /** Урон, например "1d8+3". */
  damage: string
  /** Тип урона/примечание к атаке. */
  damageType: string
}

/** В D&D 5e 50 монет весят 1 фунт. */
export const COINS_PER_POUND = 50

function clampWeight(raw: unknown): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return Math.min(9999, Math.round(parsed * 100) / 100)
}

function asKind(raw: unknown): "weapon" | "armor" | "other" {
  return raw === "weapon" || raw === "armor" || raw === "other" ? raw : "other"
}

function asText(raw: unknown, max: number): string {
  return typeof raw === "string" ? raw.trim().slice(0, max) : ""
}

/**
 * Нормализует инвентарь из БД/JSON в безопасный массив предметов.
 * Отбрасывает битые записи, обрезает строки и значения, проставляет id.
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
      const note = typeof item.note === "string" ? item.note.trim().slice(0, 500) : ""
      const id =
        typeof item.id === "string" && item.id.trim().length > 0
          ? item.id.trim().slice(0, 64)
          : `item-${index}-${Math.random().toString(36).slice(2, 8)}`

      return {
        id,
        name,
        qty,
        note,
        weight: clampWeight(item.weight),
        equipped: Boolean(item.equipped),
        kind: asKind(item.kind),
        atkBonus: asText(item.atkBonus, 40),
        damage: asText(item.damage, 40),
        damageType: asText(item.damageType, 60),
      }
    })
    .filter((item) => item.name.length > 0 || item.note.length > 0 || item.qty > 0 || item.weight > 0 || item.equipped)
}

export function itemWeight(item: Pick<InventoryItem, "qty" | "weight">): number {
  const qty = Number.isFinite(item.qty) ? Math.max(0, item.qty) : 0
  const weight = Number.isFinite(item.weight) ? Math.max(0, item.weight) : 0
  return Math.round(qty * weight * 100) / 100
}

export function inventoryWeight(items: InventoryItem[], gold: number): number {
  const itemsTotal = items.reduce((sum, item) => sum + itemWeight(item), 0)
  const safeGold = Number.isFinite(gold) ? Math.max(0, gold) : 0
  return Math.round((itemsTotal + safeGold / COINS_PER_POUND) * 100) / 100
}

export function inventoryWeightWithoutGold(items: InventoryItem[]): number {
  return Math.round(items.reduce((sum, item) => sum + itemWeight(item), 0) * 100) / 100
}

export function formatWeight(weight: number): string {
  const safe = Number.isFinite(weight) ? Math.max(0, weight) : 0
  const rounded = Math.round(safe * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, "")
}
