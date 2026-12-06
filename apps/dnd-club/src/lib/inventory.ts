export type InventoryItem = {
  id: string
  name: string
  qty: number
  note: string
}

/**
 * Приводит произвольное значение из БД/JSON к безопасному списку предметов.
 * Пустые названия отбрасываются, количество ограничивается 0..9999.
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

      return { id, name, qty, note }
    })
    .filter((item) => item.name.length > 0)
}
