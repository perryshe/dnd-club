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

/** Раса из каталога D&D 5e: бонусы к характеристикам хранятся отдельным слоем. */
export type CatalogRace = {
  id: string
  name: string
  /** Ключи str/dex/con/int/wis/cha → бонус к базовой характеристике. */
  abilityBonuses: Record<string, number>
  speed: number
  size: string
  description: string
  updatedAt?: string
}

/** Класс из каталога D&D 5e: источник кости хитов, спасбросков, навыков и стартового набора. */
export type CatalogClass = {
  id: string
  name: string
  hitDie: string
  savingThrows: string[]
  skillOptions: string[]
  skillCount: number
  /** "", "str", "dex", "con", "int", "wis", "cha". */
  spellcastingAbility: string
  casterKind: "none" | "full" | "half" | "warlock"
  startingEquipment: { name: string; qty: number }[]
  startingGold: { dice: number; sides: number; multiplier: number }
  description: string
  updatedAt?: string
}

/** Предыстория из каталога D&D 5e: навыки, стартовое снаряжение и черта. */
export type CatalogBackground = {
  id: string
  name: string
  skillOptions: string[]
  startingEquipment: { name: string; qty: number }[]
  feature: string
  description: string
  updatedAt?: string
}

/** Подкласс/архетип конкретного класса D&D 5e. */
export type CatalogSubclass = {
  id: string
  className: string
  name: string
  chosenLevel: number
  description: string
  updatedAt?: string
}

/** Классовое или подклассовое умение, открываемое на определённом уровне. */
export type CatalogFeature = {
  id: string
  className: string
  subclass: string
  name: string
  level: number
  description: string
  effectStat: string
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

export const ABILITY_SHORT_LABELS: Record<string, string> = {
  str: "СИЛ", dex: "ЛВК", con: "ВЫН", int: "ИНТ", wis: "МДР", cha: "ХАР",
}

export function raceBonusLabel(bonuses: Record<string, number>): string {
  const parts = Object.entries(bonuses)
    .filter(([, value]) => Number(value) !== 0)
    .map(([key, value]) => `${value > 0 ? "+" : ""}${value} ${ABILITY_SHORT_LABELS[key] ?? key.toUpperCase()}`)
  return parts.join(", ")
}

export function classBonusLabel(cls: CatalogClass): string {
  const parts = [`кость ${cls.hitDie}`]
  if (cls.savingThrows.length) {
    parts.push(`спасброски ${cls.savingThrows.map((k) => ABILITY_SHORT_LABELS[k] ?? k.toUpperCase()).join("/")}`)
  }
  if (cls.spellcastingAbility) {
    parts.push(`магия ${ABILITY_SHORT_LABELS[cls.spellcastingAbility] ?? cls.spellcastingAbility.toUpperCase()}`)
  }
  return parts.join(" · ")
}
