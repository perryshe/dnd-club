import { ABILITY_NAMES, abilityModifier, formatMod } from "@/lib/character-utils"
import { deriveItemStatsFromNote, type InventoryItem } from "@/lib/inventory"
import type { CharacterAbility } from "@/lib/character-abilities"

export type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha"

const CLASS_SPELL_ABILITY: [string, AbilityKey][] = [
  ["волшебник", "int"], ["wizard", "int"], ["маг", "int"], ["изобретатель", "int"], ["artificer", "int"],
  ["жрец", "wis"], ["cleric", "wis"], ["друид", "wis"], ["druid", "wis"], ["следопыт", "wis"], ["ranger", "wis"],
  ["бард", "cha"], ["bard", "cha"], ["паладин", "cha"], ["paladin", "cha"],
  ["чародей", "cha"], ["sorcerer", "cha"], ["колдун", "cha"], ["warlock", "cha"],
]

const ABILITY_ALIASES: [string, AbilityKey][] = [
  ["сил", "str"], ["str", "str"],
  ["лвк", "dex"], ["ловк", "dex"], ["dex", "dex"],
  ["вын", "con"], ["телосл", "con"], ["con", "con"],
  ["инт", "int"], ["интеллект", "int"], ["int", "int"],
  ["мдр", "wis"], ["мудр", "wis"], ["wis", "wis"],
  ["хар", "cha"], ["харизм", "cha"], ["cha", "cha"],
]

function normalize(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim()
}

/** Магическая характеристика класса по D&D 5e; для не-кастеров — "". */
export function spellcastingAbilityForClass(className: string): AbilityKey {
  const name = normalize(className)
  if (!name) return "" as AbilityKey
  return CLASS_SPELL_ABILITY.find(([match]) => name.includes(match))?.[1] ?? ("" as AbilityKey)
}

/** Преобразует подпись характеристики ("ИНТ", "int") в ключ стата. */
export function abilityKeyFromLabel(label: string): AbilityKey {
  const value = normalize(label)
  if (!value) return "" as AbilityKey
  return ABILITY_ALIASES.find(([alias]) => value.includes(alias))?.[1] ?? ("" as AbilityKey)
}

/** DC и бонус атаки заклинаний: 8 + PB + мод и мод + PB. */
export function computeSpellParams(
  stats: Record<string, number>,
  pb: number,
  ability: AbilityKey,
): { spellcastingAbility: string; spellSaveDc: number; spellAttackBonus: string } {
  if (!ability) return { spellcastingAbility: "", spellSaveDc: 0, spellAttackBonus: "" }
  const mod = abilityModifier(stats[ability] ?? 10)
  return {
    spellcastingAbility: ABILITY_NAMES[ability] || ability.toUpperCase(),
    spellSaveDc: 8 + (pb || 0) + mod,
    spellAttackBonus: formatMod(mod + (pb || 0)),
  }
}

export type EquippedBonuses = {
  /** Плоский бонус к КД (кольцо «+1 к КД», эффект навыка и т.п.). */
  acFlat: number
  /** Бонусы к характеристикам из описаний экипированных предметов. */
  statBonus: Record<AbilityKey, number>
  speed: number
  initiative: number
  maxHp: number
  badges: string[]
}

const BONUS_TARGETS: Record<string, { kind: "stat"; key: AbilityKey; label: string } | { kind: "field"; key: keyof Pick<EquippedBonuses, "acFlat" | "speed" | "initiative" | "maxHp">; label: string }> = {
  "кд": { kind: "field", key: "acFlat", label: "КД" },
  "классу доспеха": { kind: "field", key: "acFlat", label: "КД" },
  "сил": { kind: "stat", key: "str", label: "СИЛ" },
  "сила": { kind: "stat", key: "str", label: "СИЛ" },
  "лвк": { kind: "stat", key: "dex", label: "ЛВК" },
  "ловкость": { kind: "stat", key: "dex", label: "ЛВК" },
  "вын": { kind: "stat", key: "con", label: "ВЫН" },
  "телосложение": { kind: "stat", key: "con", label: "ВЫН" },
  "инт": { kind: "stat", key: "int", label: "ИНТ" },
  "интеллект": { kind: "stat", key: "int", label: "ИНТ" },
  "мдр": { kind: "stat", key: "wis", label: "МДР" },
  "мудрость": { kind: "stat", key: "wis", label: "МДР" },
  "хар": { kind: "stat", key: "cha", label: "ХАР" },
  "харизма": { kind: "stat", key: "cha", label: "ХАР" },
  "скорости": { kind: "field", key: "speed", label: "скорость" },
  "скорость": { kind: "field", key: "speed", label: "скорость" },
  "макс. hp": { kind: "field", key: "maxHp", label: "макс. HP" },
  "максимум хитов": { kind: "field", key: "maxHp", label: "макс. HP" },
  "инициативе": { kind: "field", key: "initiative", label: "инициатива" },
  "инициатива": { kind: "field", key: "initiative", label: "инициатива" },
}

function emptyBonuses(): EquippedBonuses {
  return {
    acFlat: 0,
    statBonus: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    speed: 0,
    initiative: 0,
    maxHp: 0,
    badges: [],
  }
}

/** Собирает бонусы экипированных предметов из описаний и экипированных умений. */
export function getEquippedBonuses(
  inventory: InventoryItem[],
  abilities: CharacterAbility[] = [],
): EquippedBonuses {
  const out = emptyBonuses()
  const bonusRe = /([+-]?\d+)\s*(?:к|на)\s*([а-яёА-ЯЁ. ]{2,22}?)(?=[,.;()]|и\s|$)/g

  for (const item of inventory) {
    if (!item.equipped) continue
    const note = item.note || ""
    let match: RegExpExecArray | null
    bonusRe.lastIndex = 0
    while ((match = bonusRe.exec(note)) !== null) {
      const value = Number(match[1])
      if (!Number.isFinite(value) || value === 0) continue
      const target = match[2].trim().toLowerCase().replace(/\s+/g, " ")
      const resolved = Object.entries(BONUS_TARGETS).find(([alias]) => target.startsWith(alias) || target === alias)?.[1]
      if (!resolved) continue
      // Щит уже даёт +2 к КД в расчёте доспеха — не считаем его описание дважды.
      if (resolved.kind === "field" && resolved.key === "acFlat" && (item.shield || deriveItemStatsFromNote(item.name, note).shield)) continue
      if (resolved.kind === "stat") out.statBonus[resolved.key] += value
      else out[resolved.key] += value
      out.badges.push(`${item.name}: ${formatMod(value)} к ${resolved.label}`)
    }
  }

  // Эффекты умений по статусам, скорости, инициативе и HP уже применены к базовым
  // полям листа при редактировании. В авто-режиме КД из умений не применяется к ac,
  // поэтому здесь учитываем только эффект «ac» (и показываем все эффекты в бейджах).
  for (const ability of abilities) {
    if (!ability.equipped || !ability.effectStat || !ability.effectValue) continue
    if (ability.effectStat === "ac" || ability.effectStat === "speed" || ability.effectStat === "initiative" || ability.effectStat === "maxHp") {
      if (ability.effectStat === "ac") out.acFlat += ability.effectValue
      out.badges.push(`${ability.name}: ${formatMod(ability.effectValue)} к ${BONUS_TARGETS[ability.effectStat]?.label ?? ability.effectStat}`)
    }
  }

  return out
}

/** Прибавляет бонусы экипированных предметов к базовым характеристикам. */
export function applyStatBonuses(
  stats: Record<string, number>,
  bonus: Record<AbilityKey, number>,
): Record<string, number> {
  return Object.fromEntries(
    (Object.keys(stats).length ? Object.keys(stats) : ["str", "dex", "con", "int", "wis", "cha"]).map((key) => [
      key,
      (Number(stats[key]) || 10) + (bonus[key as AbilityKey] || 0),
    ]),
  )
}

/** Рассчитывает КД из экипированной брони, щита, бонусов предметов и умений. */
export function computeDerivedAc(params: {
  stats: Record<string, number>
  baseAc: number
  charClass: string
  inventory: InventoryItem[]
  abilities: CharacterAbility[]
  bonuses: EquippedBonuses
  auto: boolean
}): { ac: number; breakdown: string } {
  const { stats, baseAc, charClass, inventory, abilities, bonuses, auto } = params
  if (!auto) return { ac: baseAc, breakdown: "вручную" }

  const dexMod = abilityModifier(stats.dex ?? 10)
  const name = normalize(charClass)
  const armor = inventory.find((item) => item.equipped && item.kind === "armor" && !item.shield && item.ac > 0)
  const shield = inventory.find((item) => item.equipped && (item.shield || (item.kind === "armor" && deriveItemStatsFromNote(item.name, item.note).shield)))
  const parts: string[] = []

  let ac: number
  if (armor) {
    const cap = armor.dexCap === null ? 99 : armor.dexCap ?? 99
    const dexPart = cap === 0 ? 0 : Math.min(dexMod, cap)
    ac = armor.ac + dexPart + (shield ? 2 : 0) + bonuses.acFlat
    parts.push(`${armor.name} ${armor.ac}`)
    if (cap === 0) parts.push("без ЛВК")
    else parts.push(`ЛВК ${formatMod(dexPart)}${cap < 99 ? ` (макс. +${cap})` : ""}`)
  } else if (name.includes("варвар") || name.includes("barbarian")) {
    const conMod = abilityModifier(stats.con ?? 10)
    ac = 10 + dexMod + conMod + (shield ? 2 : 0) + bonuses.acFlat
    parts.push("10", `ЛВК ${formatMod(dexMod)}`, `ВЫН ${formatMod(conMod)}`)
  } else if (name.includes("монах") || name.includes("monk")) {
    const wisMod = abilityModifier(stats.wis ?? 10)
    ac = 10 + dexMod + wisMod + (shield ? 2 : 0) + bonuses.acFlat
    parts.push("10", `ЛВК ${formatMod(dexMod)}`, `МДР ${formatMod(wisMod)}`)
  } else {
    ac = 10 + dexMod + (shield ? 2 : 0) + bonuses.acFlat
    parts.push("10", `ЛВК ${formatMod(dexMod)}`)
  }
  if (shield) parts.push("щит +2")
  if (bonuses.acFlat) parts.push(`бонусы ${formatMod(bonuses.acFlat)}`)

  void abilities
  return { ac, breakdown: parts.join(" · ") }
}
