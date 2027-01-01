import { ABILITY_NAMES, abilityModifier, formatMod } from "@/lib/character-utils"
import {
  deriveItemStatsFromNote,
  inventoryWeight,
  isShieldItem,
  weaponAttackForItem,
  type InventoryItem,
  type WeaponAttack,
} from "@/lib/inventory"
import { normalizeAbilities, type CharacterAbility } from "@/lib/character-abilities"
import { normalizeSpellEntries } from "@/lib/dnd-spells"
import { normalizeInventory } from "@/lib/inventory"
import { encumbranceStatus, effectiveSpeed } from "@/lib/encumbrance"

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
  bonuses: { attack?: number; dc?: number } = {},
): { spellcastingAbility: string; spellSaveDc: number; spellAttackBonus: string; spellAttackBonusValue: number } {
  if (!ability) return { spellcastingAbility: "", spellSaveDc: 0, spellAttackBonus: "", spellAttackBonusValue: 0 }
  const mod = abilityModifier(stats[ability] ?? 10)
  const attack = mod + (pb || 0) + (bonuses.attack || 0)
  return {
    spellcastingAbility: ABILITY_NAMES[ability] || ability.toUpperCase(),
    spellSaveDc: 8 + (pb || 0) + mod + (bonuses.dc || 0),
    spellAttackBonus: formatMod(attack),
    spellAttackBonusValue: attack,
  }
}

export type EquippedBonuses = {
  /** Плоский бонус к КД (кольцо «+1 к КД», эффект навыка и т.п.). */
  acFlat: number
  /** Бонусы к характеристикам из описаний экипированных предметов. */
  statBonus: Record<AbilityKey, number>
  /** Бонус к атаке заклинаний. */
  spellAttack: number
  /** Бонус к DC заклинаний. */
  spellDc: number
  speed: number
  initiative: number
  maxHp: number
  badges: string[]
}

const BONUS_TARGETS: Record<string, { kind: "stat"; key: AbilityKey; label: string } | { kind: "field"; key: keyof Pick<EquippedBonuses, "acFlat" | "speed" | "initiative" | "maxHp" | "spellAttack" | "spellDc">; label: string }> = {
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
  "атаке заклинаний": { kind: "field", key: "spellAttack", label: "атака заклинаний" },
  "броскам атаки заклинаний": { kind: "field", key: "spellAttack", label: "атака заклинаний" },
  "dc": { kind: "field", key: "spellDc", label: "DC заклинаний" },
  "сл спасбросков заклинаний": { kind: "field", key: "spellDc", label: "DC заклинаний" },
  "спасброскам заклинаний": { kind: "field", key: "spellDc", label: "DC заклинаний" },
}

function emptyBonuses(): EquippedBonuses {
  return {
    acFlat: 0,
    statBonus: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    spellAttack: 0,
    spellDc: 0,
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
  const bonusRe = /([+-]?\d+)\s*(?:к|на)\s*([а-яёА-ЯЁ. ]{2,30}?)(?=[,.;()]|и\s|$)/g

  for (const item of inventory) {
    if (!item.equipped) continue
    const note = item.note || ""
    const derived = deriveItemStatsFromNote(item.name, note)
    let match: RegExpExecArray | null
    bonusRe.lastIndex = 0
    while ((match = bonusRe.exec(note)) !== null) {
      const value = Number(match[1])
      if (!Number.isFinite(value) || value === 0) continue
      const target = match[2].trim().toLowerCase().replace(/\s+/g, " ")
      // Более длинные ключи проверяем первыми, чтобы «сл спасбросков заклинаний» не попало в «сил».
      const resolved = Object.entries(BONUS_TARGETS)
        .sort((a, b) => b[0].length - a[0].length)
        .find(([alias]) => target.startsWith(alias) || target === alias)?.[1]
      if (!resolved) continue
      // Отдельный щит уже даёт +2 к КД в расчёте — не считаем его описание дважды.
      if (resolved.kind === "field" && resolved.key === "acFlat" && isShieldItem(item)) continue
      if (resolved.kind === "stat") out.statBonus[resolved.key] += value
      else out[resolved.key] += value
      out.badges.push(`${item.name}: ${formatMod(value)} к ${resolved.label}`)
    }
    if (item.bonusToHit) {
      out.spellAttack += item.bonusToHit
      out.badges.push(`${item.name}: ${formatMod(item.bonusToHit)} к атаке`)
    }
    if (item.bonusToDc) {
      out.spellDc += item.bonusToDc
      out.badges.push(`${item.name}: ${formatMod(item.bonusToDc)} к DC`)
    }
  }

  // Эффекты умений по статусам, скорости, инициативе и HP уже применены к базовым
  // полям листа при редактировании. В авто-режиме КД из умений не применяется к ac,
  // поэтому здесь учитываем только эффект «ac» (и показываем все эффекты в бейджах).
  for (const ability of abilities) {
    if (!ability.equipped || !ability.effectStat || !ability.effectValue) continue
    if (ability.effectStat === "ac" || ability.effectStat === "speed" || ability.effectStat === "initiative" || ability.effectStat === "maxHp") {
      if (ability.effectStat === "ac") out.acFlat += ability.effectValue
      out.badges.push(`${ability.name}: ${formatMod(ability.effectValue)} к ${ability.effectStat === "ac" ? "КД" : BONUS_TARGETS[ability.effectStat]?.label ?? ability.effectStat}`)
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

/** Рассчитывает КД из экипированной брони, отдельного щита, бонусов предметов и умений. */
export function computeDerivedAc(params: {
  stats: Record<string, number>
  baseAc: number
  charClass: string
  inventory: InventoryItem[]
  abilities: CharacterAbility[]
  bonuses: EquippedBonuses
  auto: boolean
}): { ac: number; breakdown: string } {
  const { stats, baseAc, charClass, inventory, bonuses, auto } = params
  if (!auto) return { ac: baseAc, breakdown: "вручную" }

  const dexMod = abilityModifier(stats.dex ?? 10)
  const name = normalize(charClass)
  // Щит — отдельная вещь и никогда не заменяет кольчугу/доспех в расчёте.
  const armor = inventory.find((item) => item.equipped && item.ac > 0 && !isShieldItem(item))
  const shield = inventory.find((item) => item.equipped && isShieldItem(item))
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

  return { ac, breakdown: parts.join(" · ") }
}

/** Проверка листа на типовые несоответствия D&D 5e (не блокирует сохранение). */
export function validateCharacterSheet(snapshot: {
  charClass: string
  level: number
  stats: Record<string, number>
  pb: number
  hp: number
  maxHp: number
  inventory: InventoryItem[]
  spellEntries: ReturnType<typeof normalizeSpellEntries>
  spellcastingAbility: string
  spellAuto: boolean
  concentration: boolean
}): string[] {
  const warnings: string[] = []
  const { inventory, spellEntries, stats } = snapshot
  const equipped = inventory.filter((i) => i.equipped)

  const armors = equipped.filter((i) => i.ac > 0 && !isShieldItem(i))
  if (armors.length > 1) warnings.push(`Надето несколько доспехов: ${armors.map((a) => a.name).join(", ")}`)
  const shields = equipped.filter((i) => isShieldItem(i))
  if (shields.length > 1) warnings.push(`Несколько щитов: ${shields.map((s) => s.name).join(", ")}`)
  const attuned = equipped.filter((i) => i.attunement)
  if (attuned.length > 3) warnings.push(`Настроенных предметов ${attuned.length} (максимум 3 по 5e)`)
  for (const armor of armors) {
    if (armor.dexCap !== null && abilityModifier(stats.dex ?? 10) > armor.dexCap) {
      warnings.push(`${armor.name}: бонус ЛВК ограничен +${armor.dexCap} в расчёте КД`)
    }
  }
  const weapons = equipped.filter((i) => i.kind === "weapon")
  if (weapons.some((w) => !w.damageDice && !w.damage)) {
    warnings.push("Экипированное оружие без кубика урона — атака считается по безоружному удару")
  }
  const spellAbility = abilityKeyFromLabel(snapshot.spellcastingAbility) || spellcastingAbilityForClass(snapshot.charClass)
  if (!spellAbility && spellEntries.some((s) => s.equipped)) {
    warnings.push("Класс не является заклинателем, но подготовлены заклинания")
  }
  if (snapshot.spellAuto && spellEntries.some((s) => s.equipped) && snapshot.spellcastingAbility && !abilityKeyFromLabel(snapshot.spellcastingAbility)) {
    warnings.push(`Неизвестная магическая характеристика «${snapshot.spellcastingAbility}» — используется х-ка класса`)
  }
  const activeConcentration = spellEntries.filter((s) => s.equipped && /концентрац/i.test(s.description))
  if (snapshot.concentration && activeConcentration.length > 1) {
    warnings.push("Несколько заклинаний с концентрацией одновременно — по 5e можно держать только одно")
  }
  if (snapshot.hp > snapshot.maxHp && snapshot.maxHp > 0) {
    warnings.push(`Текущие HP (${snapshot.hp}) больше максимума (${snapshot.maxHp})`)
  }
  return warnings
}

const RACE_BONUS_KEYS: AbilityKey[] = ["str", "dex", "con", "int", "wis", "cha"]

/** Нормализует слой расовых бонусов из sheet.raceBonuses. */
export function normalizeRaceBonuses(value: unknown): Record<AbilityKey, number> {
  const out: Record<AbilityKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }
  if (!value || typeof value !== "object" || Array.isArray(value)) return out
  const raw = value as Record<string, unknown>
  for (const key of RACE_BONUS_KEYS) {
    const num = Math.round(Number(raw[key]))
    if (Number.isFinite(num)) out[key] = Math.min(20, Math.max(-20, num))
  }
  return out
}

export type CharacterDerivedSnapshot = {
  effectiveStats: Record<string, number>
  /** Расовые бонусы к базовым характеристикам (отдельный слой). */
  raceBonuses: Record<AbilityKey, number>
  equippedBonuses: EquippedBonuses
  ac: number
  acBreakdown: string
  spellcastingAbility: string
  spellSaveDc: number
  spellAttackBonus: string
  spellAttackBonusValue: number
  weaponAttacks: WeaponAttack[]
  totalWeight: number
  speed: number
  pb: number
  warnings: string[]
}

/**
 * Единый серверный/клиентский расчёт производных параметров героя по D&D 5e.
 * Используется листом, PDF и столом, чтобы не допускать рассинхрона.
 */
export function deriveCharacterSnapshot(character: {
  class?: string | null
  level?: number | null
  hp?: number | null
  maxHp?: number | null
  ac?: number | null
  speed?: number | null
  proficiencyBonus?: number | null
  gold?: number | null
  stats?: unknown
  sheet?: unknown
  inventory?: unknown
}, options: { acAuto?: boolean; spellAuto?: boolean } = {}): CharacterDerivedSnapshot {
  const sheet = (character.sheet ?? {}) as Record<string, any>
  const acAuto = options.acAuto ?? sheet.acAuto !== false
  const spellAuto = options.spellAuto ?? sheet.spellAuto !== false
  const rawStats = (character.stats ?? {}) as Record<string, number>
  const inventory = normalizeInventory(character.inventory)
  const abilities = normalizeAbilities(sheet.characterAbilities)
  const spellEntries = normalizeSpellEntries(sheet.spellEntries)
  const raceBonuses = normalizeRaceBonuses(sheet.raceBonuses)
  const equippedBonuses = getEquippedBonuses(inventory, abilities)
  // Базовые статы + расовый слой + экипировка (слои не перетирают друг друга).
  const effectiveStats = applyStatBonuses(applyStatBonuses(rawStats, raceBonuses), equippedBonuses.statBonus)
  const pb = Math.max(1, Math.min(6, Number(character.proficiencyBonus) || 2))
  const charClass = character.class || ""
  const baseAc = Number(character.ac) || 10
  const derivedAc = computeDerivedAc({
    stats: effectiveStats,
    baseAc,
    charClass,
    inventory,
    abilities,
    bonuses: equippedBonuses,
    auto: acAuto,
  })
  const ability = abilityKeyFromLabel(String(sheet.spellcastingAbility ?? "")) || spellcastingAbilityForClass(charClass)
  const derivedSpell = computeSpellParams(effectiveStats, pb, ability, {
    attack: equippedBonuses.spellAttack,
    dc: equippedBonuses.spellDc,
  })
  const spellcastingAbility = spellAuto ? derivedSpell.spellcastingAbility : String(sheet.spellcastingAbility ?? "")
  const spellSaveDc = spellAuto ? derivedSpell.spellSaveDc : Number(sheet.spellSaveDc) || 0
  const spellAttackBonus = spellAuto ? derivedSpell.spellAttackBonus : String(sheet.spellAttackBonus ?? "")
  const spellAttackBonusValue = spellAuto ? derivedSpell.spellAttackBonusValue : Number(spellAttackBonus) || 0

  const equippedWeapons = inventory.filter((it) => it.equipped && it.kind === "weapon")
  const weaponAttacks = equippedWeapons.length
    ? equippedWeapons.map((it) => weaponAttackForItem(it, effectiveStats, pb))
    : (() => {
        const strMod = abilityModifier(effectiveStats.str ?? 10)
        return [{
          name: "Удар кулаком (безоружный)",
          atkBonus: formatMod(strMod + pb),
          atkBonusValue: strMod + pb,
          attackBreakdown: `СИЛ ${formatMod(strMod)} · мастерство ${formatMod(pb)}`,
          damage: String(Math.max(1, 1 + strMod)),
          damageDiceOnly: "",
          damageMod: strMod,
          damageBreakdown: `1 · СИЛ ${formatMod(strMod)}`,
          type: "дробящий",
        }]
      })()

  const totalWeight = inventoryWeight(inventory, Number(character.gold) || 0)
  const encumbrance = encumbranceStatus(effectiveStats.str ?? 10, totalWeight)
  const speed = effectiveSpeed((Number(character.speed) || 30) + equippedBonuses.speed, effectiveStats.str ?? 10, totalWeight)
  const warnings = validateCharacterSheet({
    charClass,
    level: Number(character.level) || 1,
    stats: effectiveStats,
    pb,
    hp: Number(character.hp) || 0,
    maxHp: Number(character.maxHp) || 0,
    inventory,
    spellEntries,
    spellcastingAbility: sheet.spellcastingAbility ?? "",
    spellAuto,
    concentration: Boolean(sheet.concentration),
  })

  return {
    effectiveStats,
    raceBonuses,
    equippedBonuses,
    ac: derivedAc.ac,
    acBreakdown: derivedAc.breakdown,
    spellcastingAbility,
    spellSaveDc,
    spellAttackBonus,
    spellAttackBonusValue,
    weaponAttacks,
    totalWeight,
    speed,
    pb,
    warnings,
  }
}
