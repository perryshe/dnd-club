import { ABILITY_KEYS, SKILL_LABELS, abilityModifier, formatMod } from "@/lib/character-utils"
import { ABILITY_SHORT_LABELS } from "@/lib/catalog-types"
import { buildInventoryFromKit, pickSkillsFromPool, type AbilityKey } from "@/lib/character-generator"
import { normalizeInventory, type InventoryItem } from "@/lib/inventory"
import { proficiencyBonusForLevel } from "@/lib/dnd-progression"
import type { CatalogClass, CatalogRace } from "@/lib/catalog-types"

export type CatalogBonusState = {
  baseStats: Record<string, number>
  raceBonuses: Record<string, number>
  speed: number
  level: number
  hitDice: string
  hitDiceTotal: number
  savingThrows: Record<string, boolean>
  skills: Record<string, boolean>
  inventory: InventoryItem[]
  gold: number
  spellcastingAbility: string
  maxHp: number
  hp: number
  ac: number
  initiative: number
}

export type CatalogBonusPatch = {
  raceBonuses?: Record<string, number>
  speed?: number
  hitDice?: string
  hitDiceTotal?: number
  savingThrows?: Record<string, boolean>
  skills?: Record<string, boolean>
  inventory?: InventoryItem[]
  gold?: number
  spellcastingAbility?: string
  maxHp?: number
  hp?: number
  ac?: number
  initiative?: number
  proficiencyBonus?: number
}

function rollGold(dice: number, sides: number, multiplier: number): number {
  let total = 0
  for (let i = 0; i < Math.max(0, Math.min(20, Math.floor(dice))); i += 1) {
    total += Math.floor(Math.random() * Math.max(2, Math.floor(sides))) + 1
  }
  return total * Math.max(0, Math.min(1000, Math.floor(multiplier)))
}

function bonusSummary(bonuses: Record<string, number>): string {
  const parts = ABILITY_KEYS.filter((key) => Number(bonuses[key]) !== 0).map(
    (key) => `${formatMod(Number(bonuses[key]))} ${ABILITY_SHORT_LABELS[key]}`,
  )
  return parts.length ? parts.join(", ") : "без бонусов к характеристикам"
}

/** Расовый слой: заменяет предыдущие расовые бонусы, не трогая базовые статы. */
export function raceSelectionPatch(
  race: CatalogRace,
  state: CatalogBonusState,
): { patch: CatalogBonusPatch; changes: string[] } {
  const raceBonuses = Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, Math.max(-20, Math.min(20, Math.round(Number(race.abilityBonuses[key]) || 0)))]),
  )
  const patch: CatalogBonusPatch = { raceBonuses }
  const changes: string[] = [`Бонусы расы: ${bonusSummary(raceBonuses)}`]
  if (Number(race.speed) > 0 && Number(race.speed) !== state.speed) {
    patch.speed = Number(race.speed)
    changes.push(`Скорость: ${state.speed} → ${race.speed} фт`)
  }
  return { patch, changes }
}

/** Классовые бонусы: кость хитов, спасброски, навыки, стартовый набор/золото и магия. */
export function classSelectionPatch(
  cls: CatalogClass,
  state: CatalogBonusState,
): { patch: CatalogBonusPatch; changes: string[] } {
  const patch: CatalogBonusPatch = {}
  const changes: string[] = []

  const die = Number(cls.hitDie.slice(1)) || 8
  const conMod = abilityModifier((Number(state.baseStats.con) || 10) + (Number(state.raceBonuses.con) || 0))
  const perLevel = Math.max(1, Math.floor(die / 2) + 1 + conMod)
  const maxHp = Math.max(1, die + conMod + (Math.max(1, state.level) - 1) * perLevel)
  const dexMod = abilityModifier((Number(state.baseStats.dex) || 10) + (Number(state.raceBonuses.dex) || 0))

  patch.hitDice = cls.hitDie
  patch.hitDiceTotal = Math.max(1, state.level)
  patch.maxHp = maxHp
  patch.hp = maxHp
  patch.initiative = dexMod
  patch.ac = 10 + dexMod
  patch.proficiencyBonus = proficiencyBonusForLevel(state.level)
  changes.push(`Кость хитов: ${cls.hitDie}, макс. HP: ${maxHp} (Сл ${state.level})`)

  if (cls.savingThrows.length) {
    patch.savingThrows = Object.fromEntries(
      ABILITY_KEYS.map((key) => [key, cls.savingThrows.includes(key)]),
    )
    changes.push(`Спасброски: ${cls.savingThrows.map((k) => ABILITY_SHORT_LABELS[k] ?? k).join(", ")}`)
  }
  if (cls.skillOptions.length) {
    const effectiveStats = Object.fromEntries(
      ABILITY_KEYS.map((key) => [key, (Number(state.baseStats[key]) || 10) + (Number(state.raceBonuses[key]) || 0)]),
    )
    const primary = [
      ...(cls.spellcastingAbility ? [cls.spellcastingAbility] : []),
      ...cls.savingThrows,
    ] as AbilityKey[]
    patch.skills = pickSkillsFromPool(cls.skillOptions, cls.skillCount, { stats: effectiveStats, primary })
    const chosen = Object.entries(patch.skills).filter(([, v]) => v).map(([k]) => SKILL_LABELS[k] ?? k)
    changes.push(`Навыки (под осн. характеристики): ${chosen.length ? chosen.join(", ") : "нет"}`)
  }
  if (cls.startingEquipment.length) {
    patch.inventory = normalizeInventory(buildInventoryFromKit(
      cls.startingEquipment.map((e) => ({ name: e.name, qty: e.qty })),
    ))
    changes.push(`Стартовый набор: ${cls.startingEquipment.length} поз.`)
  }
  const gold = rollGold(cls.startingGold.dice, cls.startingGold.sides, cls.startingGold.multiplier)
  if (gold > 0) {
    patch.gold = gold
    changes.push(`Стартовое золото: ${gold} зм`)
  }
  const spellLabel = cls.spellcastingAbility ? ABILITY_SHORT_LABELS[cls.spellcastingAbility] ?? "" : ""
  patch.spellcastingAbility = spellLabel
  if (spellLabel) changes.push(`Магическая характеристика: ${spellLabel}`)

  return { patch, changes }
}
