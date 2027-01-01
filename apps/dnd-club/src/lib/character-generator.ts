import { STANDARD_ITEMS } from "@/lib/dnd-items"
import { STANDARD_RACES, STANDARD_CLASSES } from "@/lib/dnd-races-classes"
import { abilityModifier } from "@/lib/character-utils"
import { deriveItemStatsFromNote, type InventoryItem } from "@/lib/inventory"
import type { CatalogClass, CatalogRace } from "@/lib/catalog-types"

export type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha"

export type GeneratedAttack = {
  name: string
  atkBonus: string
  damage: string
  type: string
}

export type GeneratedCharacter = {
  /** Базовые характеристики без расовых бонусов (слой хранится отдельно). */
  stats: Record<AbilityKey, number>
  /** Расовые бонусы к характеристикам, сохраняемые в sheet.raceBonuses. */
  raceBonuses: Record<AbilityKey, number>
  level: number
  hp: number
  maxHp: number
  ac: number
  initiative: number
  speed: number
  proficiencyBonus: number
  hitDice: string
  hitDiceTotal: number
  gold: number
  savingThrows: Record<AbilityKey, boolean>
  skills: Record<string, boolean>
  attacks: GeneratedAttack[]
  inventory: InventoryItem[]
  spellcastingAbility: string
  spellSaveDc: number
  spellAttackBonus: string
}

type KitEntry = { name: string; qty: number }

type ArmorProfile = {
  name: string
  base: number
  /** Максимальный бонус Ловкости; 0 — тяжёлый доспех. */
  dexCap?: number
}

type ClassProfile = {
  match: string[]
  hitDie: number
  primary: AbilityKey[]
  saves: AbilityKey[]
  skillCount: number
  skillPool: string[]
  armor?: ArmorProfile
  shield?: boolean
  unarmored?: "barbarian" | "monk"
  attack: { name: string; ability: AbilityKey; damage: string; type: string }
  kit: KitEntry[]
  /** Формула стартового золота: dice d sides × multiplier. */
  gold: { dice: number; sides: number; multiplier: number }
  spellcasting?: AbilityKey
}

const ALL_SKILLS = [
  "acrobatics",
  "animal_handling",
  "arcana",
  "athletics",
  "deception",
  "history",
  "insight",
  "intimidation",
  "investigation",
  "medicine",
  "nature",
  "perception",
  "performance",
  "persuasion",
  "religion",
  "sleight_of_hand",
  "stealth",
  "survival",
]

const CLASS_PROFILES: ClassProfile[] = [
  {
    match: ["варвар", "barbarian"],
    hitDie: 12,
    primary: ["str", "con", "dex", "wis", "cha", "int"],
    saves: ["str", "con"],
    skillCount: 2,
    skillPool: ["animal_handling", "athletics", "intimidation", "nature", "perception", "survival"],
    unarmored: "barbarian",
    attack: { name: "Секира", ability: "str", damage: "1d12", type: "рубящего" },
    kit: [
      { name: "Секира", qty: 1 },
      { name: "Топорик", qty: 2 },
      { name: "Набор исследователя", qty: 1 },
      { name: "Метательное копьё", qty: 4 },
    ],
    gold: { dice: 2, sides: 4, multiplier: 10 },
  },
  {
    match: ["бард", "bard"],
    hitDie: 8,
    primary: ["cha", "dex", "con", "wis", "int", "str"],
    saves: ["dex", "cha"],
    skillCount: 3,
    skillPool: ALL_SKILLS,
    armor: { name: "Кожаный доспех", base: 11 },
    attack: { name: "Рапира", ability: "dex", damage: "1d8", type: "колющего" },
    kit: [
      { name: "Рапира", qty: 1 },
      { name: "Кожаный доспех", qty: 1 },
      { name: "Кинжал", qty: 1 },
      { name: "Набор дипломата", qty: 1 },
      { name: "Музыкальный инструмент", qty: 1 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 10 },
    spellcasting: "cha",
  },
  {
    match: ["жрец", "cleric"],
    hitDie: 8,
    primary: ["wis", "con", "str", "dex", "cha", "int"],
    saves: ["wis", "cha"],
    skillCount: 2,
    skillPool: ["history", "insight", "medicine", "persuasion", "religion"],
    armor: { name: "Чешуйчатый доспех", base: 14, dexCap: 2 },
    shield: true,
    attack: { name: "Булава", ability: "str", damage: "1d6", type: "дробящего" },
    kit: [
      { name: "Булава", qty: 1 },
      { name: "Чешуйчатый доспех", qty: 1 },
      { name: "Щит", qty: 1 },
      { name: "Священный символ", qty: 1 },
      { name: "Набор священника", qty: 1 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 10 },
    spellcasting: "wis",
  },
  {
    match: ["друид", "druid"],
    hitDie: 8,
    primary: ["wis", "con", "dex", "int", "cha", "str"],
    saves: ["int", "wis"],
    skillCount: 2,
    skillPool: ["arcana", "animal_handling", "insight", "medicine", "nature", "perception", "religion", "survival"],
    armor: { name: "Кожаный доспех", base: 11 },
    shield: true,
    attack: { name: "Ятаган", ability: "dex", damage: "1d6", type: "рубящего" },
    kit: [
      { name: "Ятаган", qty: 1 },
      { name: "Кожаный доспех", qty: 1 },
      { name: "Щит", qty: 1 },
      { name: "Компонентный мешочек", qty: 1 },
      { name: "Набор исследователя", qty: 1 },
    ],
    gold: { dice: 2, sides: 4, multiplier: 10 },
    spellcasting: "wis",
  },
  {
    match: ["воин", "боец", "fighter"],
    hitDie: 10,
    primary: ["str", "con", "dex", "wis", "cha", "int"],
    saves: ["str", "con"],
    skillCount: 2,
    skillPool: ["acrobatics", "animal_handling", "athletics", "history", "insight", "intimidation", "perception", "survival"],
    armor: { name: "Кольчуга", base: 16, dexCap: 0 },
    shield: true,
    attack: { name: "Длинный меч", ability: "str", damage: "1d8", type: "рубящего" },
    kit: [
      { name: "Кольчуга", qty: 1 },
      { name: "Длинный меч", qty: 1 },
      { name: "Щит", qty: 1 },
      { name: "Набор исследователя", qty: 1 },
      { name: "Топорик", qty: 2 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 10 },
  },
  {
    match: ["монах", "monk"],
    hitDie: 8,
    primary: ["dex", "wis", "con", "str", "cha", "int"],
    saves: ["str", "dex"],
    skillCount: 2,
    skillPool: ["acrobatics", "athletics", "history", "insight", "religion", "stealth"],
    unarmored: "monk",
    attack: { name: "Короткий меч", ability: "dex", damage: "1d6", type: "колющего" },
    kit: [
      { name: "Короткий меч", qty: 1 },
      { name: "Дротик", qty: 10 },
      { name: "Набор исследователя", qty: 1 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 1 },
  },
  {
    match: ["паладин", "paladin"],
    hitDie: 10,
    primary: ["str", "cha", "con", "wis", "dex", "int"],
    saves: ["wis", "cha"],
    skillCount: 2,
    skillPool: ["athletics", "insight", "intimidation", "medicine", "persuasion", "religion"],
    armor: { name: "Кольчуга", base: 16, dexCap: 0 },
    shield: true,
    attack: { name: "Длинный меч", ability: "str", damage: "1d8", type: "рубящего" },
    kit: [
      { name: "Кольчуга", qty: 1 },
      { name: "Длинный меч", qty: 1 },
      { name: "Щит", qty: 1 },
      { name: "Метательное копьё", qty: 5 },
      { name: "Священный символ", qty: 1 },
      { name: "Набор священника", qty: 1 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 10 },
    spellcasting: "cha",
  },
  {
    match: ["следопыт", "ranger"],
    hitDie: 10,
    primary: ["dex", "wis", "con", "str", "int", "cha"],
    saves: ["str", "dex"],
    skillCount: 3,
    skillPool: ["animal_handling", "athletics", "insight", "investigation", "nature", "perception", "stealth", "survival"],
    armor: { name: "Чешуйчатый доспех", base: 14, dexCap: 2 },
    attack: { name: "Длинный лук", ability: "dex", damage: "1d8", type: "колющего" },
    kit: [
      { name: "Чешуйчатый доспех", qty: 1 },
      { name: "Короткий меч", qty: 2 },
      { name: "Длинный лук", qty: 1 },
      { name: "Стрелы (20)", qty: 1 },
      { name: "Набор исследователя", qty: 1 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 10 },
    spellcasting: "wis",
  },
  {
    match: ["плут", "rogue"],
    hitDie: 8,
    primary: ["dex", "con", "cha", "wis", "int", "str"],
    saves: ["dex", "int"],
    skillCount: 4,
    skillPool: ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "performance", "persuasion", "sleight_of_hand", "stealth"],
    armor: { name: "Кожаный доспех", base: 11 },
    attack: { name: "Короткий меч", ability: "dex", damage: "1d6", type: "колющего" },
    kit: [
      { name: "Кожаный доспех", qty: 1 },
      { name: "Кинжал", qty: 2 },
      { name: "Короткий меч", qty: 1 },
      { name: "Короткий лук", qty: 1 },
      { name: "Стрелы (20)", qty: 1 },
      { name: "Воровские инструменты", qty: 1 },
      { name: "Набор взломщика", qty: 1 },
    ],
    gold: { dice: 4, sides: 4, multiplier: 10 },
  },
  {
    match: ["чародей", "sorcerer"],
    hitDie: 6,
    primary: ["cha", "con", "dex", "wis", "int", "str"],
    saves: ["con", "cha"],
    skillCount: 2,
    skillPool: ["arcana", "deception", "insight", "intimidation", "persuasion", "religion"],
    attack: { name: "Кинжал", ability: "dex", damage: "1d4", type: "колющего" },
    kit: [
      { name: "Кинжал", qty: 2 },
      { name: "Компонентный мешочек", qty: 1 },
      { name: "Набор подземелья", qty: 1 },
    ],
    gold: { dice: 3, sides: 4, multiplier: 10 },
    spellcasting: "cha",
  },
  {
    match: ["колдун", "warlock"],
    hitDie: 8,
    primary: ["cha", "con", "dex", "wis", "int", "str"],
    saves: ["wis", "cha"],
    skillCount: 2,
    skillPool: ["arcana", "deception", "history", "intimidation", "investigation", "nature", "religion"],
    armor: { name: "Кожаный доспех", base: 11 },
    attack: { name: "Лёгкий арбалет", ability: "dex", damage: "1d8", type: "колющего" },
    kit: [
      { name: "Кожаный доспех", qty: 1 },
      { name: "Кинжал", qty: 2 },
      { name: "Лёгкий арбалет", qty: 1 },
      { name: "Болты (20)", qty: 1 },
      { name: "Компонентный мешочек", qty: 1 },
      { name: "Набор учёного", qty: 1 },
    ],
    gold: { dice: 4, sides: 4, multiplier: 10 },
    spellcasting: "cha",
  },
  {
    match: ["волшебник", "wizard", "маг"],
    hitDie: 6,
    primary: ["int", "con", "dex", "wis", "cha", "str"],
    saves: ["int", "wis"],
    skillCount: 2,
    skillPool: ["arcana", "history", "insight", "investigation", "medicine", "religion"],
    attack: { name: "Боевой посох", ability: "str", damage: "1d6", type: "дробящего" },
    kit: [
      { name: "Боевой посох", qty: 1 },
      { name: "Кинжал", qty: 1 },
      { name: "Компонентный мешочек", qty: 1 },
      { name: "Набор учёного", qty: 1 },
      { name: "Книга", qty: 1 },
    ],
    gold: { dice: 4, sides: 4, multiplier: 10 },
    spellcasting: "int",
  },
  {
    match: ["изобретатель", "artificer"],
    hitDie: 8,
    primary: ["int", "con", "dex", "wis", "cha", "str"],
    saves: ["con", "int"],
    skillCount: 2,
    skillPool: ["arcana", "history", "investigation", "medicine", "nature", "perception", "sleight_of_hand"],
    armor: { name: "Чешуйчатый доспех", base: 14, dexCap: 2 },
    shield: true,
    attack: { name: "Лёгкий арбалет", ability: "dex", damage: "1d8", type: "колющего" },
    kit: [
      { name: "Чешуйчатый доспех", qty: 1 },
      { name: "Щит", qty: 1 },
      { name: "Кинжал", qty: 2 },
      { name: "Воровские инструменты", qty: 1 },
      { name: "Набор подземелья", qty: 1 },
    ],
    gold: { dice: 5, sides: 4, multiplier: 10 },
    spellcasting: "int",
  },
]

const DEFAULT_PROFILE: ClassProfile = {
  match: [],
  hitDie: 10,
  primary: ["str", "dex", "con", "int", "wis", "cha"],
  saves: ["str", "con"],
  skillCount: 2,
  skillPool: ALL_SKILLS,
  armor: { name: "Кожаный доспех", base: 11 },
  attack: { name: "Кинжал", ability: "str", damage: "1d4", type: "колющего" },
  kit: [
    { name: "Кожаный доспех", qty: 1 },
    { name: "Кинжал", qty: 2 },
    { name: "Набор исследователя", qty: 1 },
  ],
  gold: { dice: 5, sides: 4, multiplier: 10 },
}

const WEIGHTS = new Map<string, number>(
  STANDARD_ITEMS.map((item) => [item.name, item.weight]),
)

function randomInt(maxExclusive: number): number {
  return Math.floor(Math.random() * maxExclusive)
}

function rollDie(sides: number): number {
  return randomInt(sides) + 1
}

function rollDice(count: number, sides: number): number {
  let total = 0
  for (let i = 0; i < count; i += 1) total += rollDie(sides)
  return total
}

/** Классическая генерация характеристики: 4d6, отбрасываем худший бросок. */
export function rollAbilityScore(): number {
  const rolls = [rollDie(6), rollDie(6), rollDie(6), rollDie(6)].sort((a, b) => b - a)
  return rolls[0] + rolls[1] + rolls[2]
}

function normalizeClassName(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim()
}

function profileFor(className: string): ClassProfile {
  const normalized = normalizeClassName(className)
  if (!normalized) return DEFAULT_PROFILE
  return (
    CLASS_PROFILES.find((profile) => profile.match.some((word) => normalized.includes(word))) ??
    DEFAULT_PROFILE
  )
}

function racialBonuses(race: string): Partial<Record<AbilityKey, number>> {
  const normalized = normalizeClassName(race)
  if (!normalized) return {}
  // Полуэльфов и полуорков проверяем раньше эльфов и орков.
  if (normalized.includes("полуэльф") || normalized.includes("half-elf") || normalized.includes("half elf")) {
    return { cha: 2, dex: 1, con: 1 }
  }
  if (normalized.includes("полуорк") || normalized.includes("half-orc") || normalized.includes("half orc")) {
    return { str: 2, con: 1 }
  }
  if (normalized.includes("человек") || normalized.includes("human")) {
    return { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }
  }
  if (normalized.includes("эльф") || normalized.includes("elf")) return { dex: 2 }
  if (normalized.includes("дварф") || normalized.includes("dwarf")) return { con: 2 }
  if (normalized.includes("полурослик") || normalized.includes("halfling")) return { dex: 2 }
  if (normalized.includes("гном") || normalized.includes("gnome")) return { int: 2 }
  if (normalized.includes("тифлинг") || normalized.includes("tiefling")) return { cha: 2, int: 1 }
  if (normalized.includes("драконорожден") || normalized.includes("dragonborn")) return { str: 2, cha: 1 }
  if (normalized.includes("орк") || normalized.includes("orc")) return { str: 2, con: 1 }
  return {}
}

export function pickSkillsFromPool(pool: string[], count: number): Record<string, boolean> {
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  const chosen = new Set(shuffled.slice(0, Math.min(count, shuffled.length)))
  return Object.fromEntries(ALL_SKILLS.map((skill) => [skill, chosen.has(skill)]))
}

const STANDARD_BY_NAME = new Map(
  STANDARD_ITEMS.map((entry) => [normalizeClassName(entry.name), entry]),
)

export function buildInventoryFromKit(kit: KitEntry[]): InventoryItem[] {
  let equippedWeapon = false
  let equippedArmor = false
  let equippedShield = false

  return kit.map((entry, index) => {
    const standard = STANDARD_BY_NAME.get(normalizeClassName(entry.name))
    const note = standard?.description ?? ""
    const derived = deriveItemStatsFromNote(entry.name, note)
    const lower = `${entry.name} ${standard?.category ?? ""}`.toLowerCase()
    let kind: InventoryItem["kind"] = "other"
    if (/оруж|меч|лук|топор|кинжал|копь|молот|посох|арбалет|булав|дубин|цеп|глеф|серп|пика|трезубец|хлыст|праща|клуб|секира/.test(lower)) kind = "weapon"
    else if (derived.shield || derived.ac > 0 || /доспех|брон|щит|лат|кольчуг|кожан/.test(lower)) kind = "armor"

    // Экипируем стартовое оружие, доспех и щит; остальное остаётся в рюкзаке.
    const equipped =
      (kind === "weapon" && !equippedWeapon && (equippedWeapon = true)) ||
      (kind === "armor" && derived.shield && !equippedShield && (equippedShield = true)) ||
      (kind === "armor" && !derived.shield && !equippedArmor && (equippedArmor = true))

    return {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `gen-item-${index}-${Math.random().toString(36).slice(2)}`,
      name: entry.name,
      qty: entry.qty,
      note,
      weight: WEIGHTS.get(entry.name) ?? 0,
      equipped,
      kind,
      attackAbility: derived.attackAbility,
      damageDice: derived.damageDice,
      weaponBonus: 0,
      atkBonus: "",
      damage: "",
      damageType: derived.damageType,
      ac: derived.ac,
      dexCap: derived.dexCap,
      shield: acIsShield(derived, entry.name),
      attunement: derived.attunement,
      bonusToHit: derived.bonusToHit,
      bonusToDc: derived.bonusToDc,
    }
  })
}

function acIsShield(derived: ReturnType<typeof deriveItemStatsFromNote>, name: string): boolean {
  return derived.ac === 0 && (derived.shield || /щит/i.test(name))
}

/** Находит запись в каталоге по точному имени или по вхождению (поддерживает алиасы вроде «маг»). */
export function findCatalogEntry<T extends { name: string }>(
  entries: T[],
  value: string,
): T | undefined {
  const needle = normalizeClassName(value)
  if (!needle) return undefined
  return (
    entries.find((entry) => normalizeClassName(entry.name) === needle) ??
    entries.find((entry) => needle.includes(normalizeClassName(entry.name)))
  )
}

export type CatalogForGeneration = {
  races?: CatalogRace[]
  classes?: CatalogClass[]
}

/**
 * Собирает базового персонажа 5e: характеристики 4d6-худший, расовые бонусы,
 * хиты, КД, спасброски/навыки класса, атаку, стартовый набор и золото по PHB.
 * Если передан каталог рас/классов, бонусы и стартовый набор берутся из него.
 */
export function generateBaseCharacter(
  className: string,
  race = "",
  level = 1,
  catalog: CatalogForGeneration = {},
): GeneratedCharacter {
  const profile = profileFor(className)
  const catalogClass = findCatalogEntry(catalog.classes ?? STANDARD_CLASSES, className)
  const catalogRace = findCatalogEntry(catalog.races ?? STANDARD_RACES, race)
  const safeLevel = Math.max(1, Math.min(20, Math.floor(level) || 1))
  const proficiencyBonus = 2 + Math.floor((safeLevel - 1) / 4)

  // Шесть бросков, лучшие значения — в приоритетные характеристики класса.
  const rolls = Array.from({ length: 6 }, () => rollAbilityScore()).sort((a, b) => b - a)
  const stats = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } as Record<AbilityKey, number>
  profile.primary.forEach((key, index) => {
    stats[key] = rolls[index] ?? 10
  })

  const bonuses = catalogRace && Object.keys(catalogRace.abilityBonuses).length > 0
    ? catalogRace.abilityBonuses
    : racialBonuses(race)
  const raceBonuses = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } as Record<AbilityKey, number>
  for (const key of Object.keys(bonuses) as AbilityKey[]) {
    raceBonuses[key] = Math.max(-20, Math.min(20, Math.round(Number(bonuses[key]) || 0)))
  }
  const effective = Object.fromEntries(
    (Object.keys(stats) as AbilityKey[]).map((key) => [key, stats[key] + raceBonuses[key]]),
  ) as Record<AbilityKey, number>

  const hitDie = catalogClass ? Math.max(4, Math.min(20, Number(catalogClass.hitDie.slice(1)) || profile.hitDie)) : profile.hitDie
  const saves = catalogClass?.savingThrows.length ? catalogClass.savingThrows : profile.saves
  const skillPool = catalogClass?.skillOptions.length ? catalogClass.skillOptions : profile.skillPool
  const skillCount = catalogClass ? catalogClass.skillCount : profile.skillCount
  const kit: KitEntry[] = catalogClass?.startingEquipment.length ? catalogClass.startingEquipment : profile.kit
  const goldSpec = catalogClass?.startingGold.dice ? catalogClass.startingGold : profile.gold
  const spellcastingKey = (catalogClass?.spellcastingAbility || profile.spellcasting) as AbilityKey | ""

  const conMod = abilityModifier(effective.con)
  const dexMod = abilityModifier(effective.dex)
  const perLevel = Math.max(1, Math.floor(hitDie / 2) + 1 + conMod)
  const maxHp = Math.max(1, hitDie + conMod + (safeLevel - 1) * perLevel)

  let ac = 10 + dexMod
  if (profile.unarmored === "barbarian") {
    ac = 10 + dexMod + conMod
  } else if (profile.unarmored === "monk") {
    ac = 10 + dexMod + abilityModifier(effective.wis)
  } else if (profile.armor) {
    ac = profile.armor.base + Math.min(dexMod, profile.armor.dexCap ?? 99)
    if (profile.shield) ac += 2
  }
  if (profile.unarmored && profile.shield) ac += 2

  const attackMod = abilityModifier(effective[profile.attack.ability]) + proficiencyBonus
  const damageMod = abilityModifier(effective[profile.attack.ability])
  const attacks: GeneratedAttack[] = [
    {
      name: profile.attack.name,
      atkBonus: attackMod >= 0 ? `+${attackMod}` : String(attackMod),
      damage: `${profile.attack.damage}${damageMod >= 0 ? "+" : ""}${damageMod} ${profile.attack.type}`,
      type: "Оружие",
    },
  ]

  const savingThrows = Object.fromEntries(
    (["str", "dex", "con", "int", "wis", "cha"] as AbilityKey[]).map((key) => [
      key,
      saves.includes(key),
    ]),
  ) as Record<AbilityKey, boolean>

  const spellcastingAbility = spellcastingKey
    ? { str: "СИЛ", dex: "ЛВК", con: "ВЫН", int: "ИНТ", wis: "МДР", cha: "ХАР" }[spellcastingKey]
    : ""
  const spellMod = spellcastingKey
    ? abilityModifier(effective[spellcastingKey]) + proficiencyBonus
    : 0

  return {
    stats,
    raceBonuses,
    level: safeLevel,
    hp: maxHp,
    maxHp,
    ac,
    initiative: dexMod,
    speed: catalogRace?.speed ?? 30,
    proficiencyBonus,
    hitDice: `d${hitDie}`,
    hitDiceTotal: safeLevel,
    gold: rollDice(goldSpec.dice, goldSpec.sides) * goldSpec.multiplier,
    savingThrows,
    skills: pickSkillsFromPool(skillPool, skillCount),
    attacks,
    inventory: buildInventoryFromKit(kit),
    spellcastingAbility,
    spellSaveDc: spellcastingKey ? 8 + proficiencyBonus + abilityModifier(effective[spellcastingKey]) : 0,
    spellAttackBonus: spellcastingKey
      ? spellMod >= 0
        ? `+${spellMod}`
        : String(spellMod)
      : "",
  }
}
