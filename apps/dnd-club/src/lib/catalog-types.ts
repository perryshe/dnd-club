/** Типы каталога D&D 5e. Общие для сервера и клиентских компонентов. */

export type CatalogItem = {
  id: string
  name: string
  category: string
  /** Вес одной единицы предмета в фунтах. */
  weight: number
  description: string
  /** ISO-дата последнего изменения (для выборки «недавно правленные»). */
  updatedAt?: string
}

export type CatalogSpell = {
  id: string
  name: string
  /** 0 - заговор. */
  level: number
  school: string
  description: string
  url: string
  /** ISO-дата последнего изменения (для выборки «недавно правленные»). */
  updatedAt?: string
}

export type CatalogAbility = {
  id: string
  name: string
  description: string
  /** Какую характеристику менять при добавлении ("" = не менять). */
  effectStat: string
  /** Значение эффекта (может быть отрицательным). */
  effectValue: number
  updatedAt?: string
}

export const ABILITY_EFFECT_STATS = [
  { value: "", label: "Не меняет" },
  { value: "ac", label: "КД" },
  { value: "maxHp", label: "Макс. HP" },
  { value: "hp", label: "HP" },
  { value: "speed", label: "Скорость" },
  { value: "initiative", label: "Инициатива" },
  { value: "proficiencyBonus", label: "Бонус мастерства" },
  { value: "str", label: "Сила (СИЛ)" },
  { value: "dex", label: "Ловкость (ЛОВ)" },
  { value: "con", label: "Телосложение (ТЕЛ)" },
  { value: "int", label: "Интеллект (ИНТ)" },
  { value: "wis", label: "Мудрость (МДР)" },
  { value: "cha", label: "Харизма (ХАР)" },
] as const

export function abilityEffectLabel(stat: string, value: number): string {
  if (!stat || !value) return ""
  const found = ABILITY_EFFECT_STATS.find((s) => s.value === stat)
  const name = found?.label ?? stat
  const sign = value > 0 ? "+" : ""
  return `${sign}${value} ${name}`
}

export const DEFAULT_ITEM_CATEGORY = "Прочее"
