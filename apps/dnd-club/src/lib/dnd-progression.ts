/** Прогрессия персонажа по D&D 5e: бонус мастерства, кости хитов, ячейки заклинаний, ASI. */

export function proficiencyBonusForLevel(level: number): number {
  const l = Math.max(1, Math.min(20, Math.floor(Number(level) || 1)))
  return 2 + Math.floor((l - 1) / 4)
}

const CLASS_HIT_DIE: [string, string][] = [
  ["варвар", "d12"], ["barbarian", "d12"],
  ["воин", "d10"], ["паладин", "d10"], ["следопыт", "d10"], ["монах", "d10"],
  ["fighter", "d10"], ["paladin", "d10"], ["ranger", "d10"], ["monk", "d10"],
  ["друид", "d8"], ["жрец", "d8"], ["бард", "d8"], ["чародей", "d8"], ["колдун", "d8"],
  ["druid", "d8"], ["cleric", "d8"], ["bard", "d8"], ["sorcerer", "d8"], ["warlock", "d8"],
  ["волшебник", "d6"], ["wizard", "d6"], ["изобретатель", "d8"], ["artificer", "d8"],
]

export function hitDieForClass(className: string): string {
  const name = className.toLowerCase().replace(/ё/g, "е").trim()
  return CLASS_HIT_DIE.find(([match]) => name.includes(match))?.[1] ?? "d8"
}

/** Индексы 1–3 в таблицах ниже соответствуют кругам 1–3, 4–6 — 4–6 и т.д. */
const FULL_CASTER_SLOTS: number[][] = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 1
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 2
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 3
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 4
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 5
  [4, 3, 3, 0, 0, 0, 0, 0, 0], // 6
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 7
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 8
  [4, 3, 3, 3, 1, 0, 0, 0, 0], // 9
  [4, 3, 3, 3, 2, 0, 0, 0, 0], // 10
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 11
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 12
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 13
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 14
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 15
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 16
  [4, 3, 3, 3, 2, 1, 1, 1, 1], // 17
  [4, 3, 3, 3, 3, 1, 1, 1, 1], // 18
  [4, 3, 3, 3, 3, 2, 1, 1, 1], // 19
  [4, 3, 3, 3, 3, 2, 2, 1, 1], // 20
]

const HALF_CASTER_SLOTS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0], // 1
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 2
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 3
  [3, 1, 0, 0, 0, 0, 0, 0, 0], // 4
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 5
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 6
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 7
  [4, 3, 1, 0, 0, 0, 0, 0, 0], // 8
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 9
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 10
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 11
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 12
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 13
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 14
  [4, 3, 3, 2, 1, 0, 0, 0, 0], // 15
  [4, 3, 3, 2, 1, 0, 0, 0, 0], // 16
  [4, 3, 3, 2, 2, 0, 0, 0, 0], // 17
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 18
  [4, 3, 3, 3, 3, 1, 0, 0, 0], // 19
  [4, 3, 3, 3, 3, 2, 0, 0, 0], // 20
]

const WARLOCK_SLOTS: { slots: number; level: number }[] = [
  { slots: 1, level: 1 }, { slots: 2, level: 1 }, { slots: 2, level: 2 }, { slots: 2, level: 2 },
  { slots: 2, level: 3 }, { slots: 2, level: 3 }, { slots: 2, level: 4 }, { slots: 2, level: 4 },
  { slots: 2, level: 5 }, { slots: 2, level: 5 }, { slots: 2, level: 5 }, { slots: 2, level: 5 },
  { slots: 2, level: 5 }, { slots: 2, level: 5 }, { slots: 2, level: 5 }, { slots: 2, level: 5 },
  { slots: 2, level: 5 }, { slots: 2, level: 5 }, { slots: 2, level: 5 }, { slots: 2, level: 5 },
]

export type CasterKind = "full" | "half" | "warlock" | "none"

export function casterKindForClass(className: string): CasterKind {
  const name = className.toLowerCase().replace(/ё/g, "е").trim()
  if (/колдун|warlock/.test(name)) return "warlock"
  if (/бард|жрец|друид|чародей|волшебник|bard|cleric|druid|sorcerer|wizard/.test(name)) return "full"
  if (/паладин|следопыт|изобретатель|paladin|ranger|artificer/.test(name)) return "half"
  return "none"
}

/** Ячейки заклинаний по кругам 1–9 (для колдуна — одна строка с уровнем слотов). */
export function spellSlotsForClassLevel(className: string, level: number): number[] {
  const l = Math.max(1, Math.min(20, Math.floor(Number(level) || 1)))
  const kind = casterKindForClass(className)
  if (kind === "full") return FULL_CASTER_SLOTS[l - 1]
  if (kind === "half") return HALF_CASTER_SLOTS[l - 1]
  if (kind === "warlock") {
    const pact = WARLOCK_SLOTS[l - 1]
    const slots = Array(9).fill(0)
    slots[pact.level - 1] = pact.slots
    return slots
  }
  return Array(9).fill(0)
}

/** Сколько заклинаний знает класс (для «знаемых» кастеров; null — подготавливает по таблице/стату). */
export function spellsKnownForClassLevel(className: string, level: number): number | null {
  const l = Math.max(1, Math.min(20, Math.floor(Number(level) || 1)))
  const name = className.toLowerCase().replace(/ё/g, "е").trim()
  if (/бард|bard/.test(name)) return [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15, 16, 17, 18, 18, 19, 20, 22][l - 1]
  if (/чародей|sorcerer/.test(name)) return [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15, 16, 17, 18, 18, 19, 20, 22][l - 1]
  if (/колдун|warlock/.test(name)) return [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15][l - 1]
  if (/следопыт|ranger/.test(name)) return l < 2 ? 0 : Math.min(11, l - 1)
  return null
}

/** Уровни получения Улучшения Характеристик / феата по D&D 5e. */
export function asiLevelsUpTo(level: number): number[] {
  return [4, 8, 12, 16, 20].filter((l) => l <= Math.floor(Number(level) || 1))
}

export function nextAsiLevel(level: number): number | null {
  return [4, 8, 12, 16, 20].find((l) => l > Math.floor(Number(level) || 1)) ?? null
}
