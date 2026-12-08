/** Типы каталогов D&D 5e. Общие для серверных и клиентских компонентов. */

export type CatalogItem = {
  id: string
  name: string
  category: string
  /** Вес одной единицы предмета в фунтах. */
  weight: number
  description: string
  /** ISO-дата последнего изменения (для сортировки «недавно правленные»). */
  updatedAt?: string
}

export type CatalogSpell = {
  id: string
  name: string
  /** 0 — заговор. */
  level: number
  school: string
  description: string
  url: string
  /** ISO-дата последнего изменения (для сортировки «недавно правленные»). */
  updatedAt?: string
}

export const DEFAULT_ITEM_CATEGORY = "Прочее"
