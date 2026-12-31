import { abilityModifier, formatMod } from "@/lib/character-utils"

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
  /** Характеристика атаки оружия: str / dex / "" (авто по названию и описанию). */
  attackAbility: "" | "str" | "dex"
  /** Кубик урона оружия, например "1d8". */
  damageDice: string
  /** Бонус оружия к попаданию и урону (например +1 у магического оружия). */
  weaponBonus: number
  /** Дополнительный ручной бонус к попаданию (для старых записей). */
  atkBonus: string
  /** Урон целиком (ручная пере defining / старые записи). */
  damage: string
  /** Тип урона/примечание к атаке. */
  damageType: string
  /** Базовый КД доспеха, например 16. */
  ac: number
  /** Максимальный бонус Ловкости к КД; null — без ограничения, 0 — Ловкость не учитывается. */
  dexCap: number | null
  /** Щит: +2 к КД. */
  shield: boolean
}

/** В D&D 5e 50 монет весят 1 фунт. */
export const COINS_PER_POUND = 50

function clampWeight(raw: unknown): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return Math.min(9999, Math.round(parsed * 100) / 100)
}

function asKind(raw: unknown): InventoryItem["kind"] {
  return raw === "weapon" || raw === "armor" || raw === "other" ? raw : "other"
}

function asText(raw: unknown, max: number): string {
  return typeof raw === "string" ? raw.trim().slice(0, max) : ""
}

function asInt(raw: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(min, Math.min(max, Math.round(parsed)))
}

const ARMOR_AC_RE = /КД\s*(\d+)(?:\s*\+\s*(?:модификатор\s+)?Ловкости(?:\s*\(макс\.?\s*\+(\d+)\))?)?/i
const SHIELD_RE = /^\+2\s*к\s*КД|щит/i
const DAMAGE_DICE_RE = /(\d+d\d+(?:[+-]\d+)?)/i
const DAMAGE_TYPE_RE = /(рубящего|колющего|дробящего)/i

/** Извлекает характеристики оружия/доспеха из названия и описания каталога. */
export function deriveItemStatsFromNote(name: string, note: string) {
  const text = `${name} ${note}`
  const lower = text.toLowerCase()
  const shield = SHIELD_RE.test(name) || /^\+2\s*к\s*КД/i.test(note)
  const armorMatch = ARMOR_AC_RE.exec(note)
  const diceMatch = DAMAGE_DICE_RE.exec(note)
  const typeMatch = DAMAGE_TYPE_RE.exec(note)
  const isFinesse = /фехтовальное/i.test(note)
  const isRanged = /боеприпас|лук|арбалет|праща|дротик|метательное/i.test(text)

  return {
    shield,
    ac: armorMatch ? Number(armorMatch[1]) : 0,
    dexCap: armorMatch
      ? armorMatch[2] !== undefined
        ? Number(armorMatch[2])
        : /\+.*Ловкости/i.test(armorMatch[0])
          ? null
          : 0
      : null,
    damageDice: diceMatch ? diceMatch[1] : "",
    damageType: typeMatch ? typeMatch[1] : "",
    attackAbility: (isFinesse || isRanged ? "dex" : "") as "" | "dex",
  }
}

/** Определяет, какой характеристикой бьёт оружие, если не задано явно. */
export function inferWeaponAbility(item: Pick<InventoryItem, "attackAbility" | "name" | "note">): "str" | "dex" {
  if (item.attackAbility === "str" || item.attackAbility === "dex") return item.attackAbility
  const derived = deriveItemStatsFromNote(item.name, item.note)
  return derived.attackAbility === "dex" || /лук|арбалет|праща|дротик|кинжал|рапира|ятаган|короткий меч|хлыст/i.test(item.name)
    ? "dex"
    : "str"
}

export type WeaponAttack = {
  name: string
  atkBonus: string
  attackBreakdown: string
  damage: string
  damageBreakdown: string
  type: string
}

/** Считает атаку экипированного оружия: мод. характеристики + мастерство + бонус оружия. */
export function weaponAttackForItem(
  item: InventoryItem,
  stats: Record<string, number>,
  pb: number,
): WeaponAttack {
  const ability = inferWeaponAbility(item)
  const abilityMod = abilityModifier(stats[ability] ?? 10)
  const weaponBonus = item.weaponBonus || 0
  const extraAttack = Number(item.atkBonus?.trim() || 0) || 0
  const attackTotal = abilityMod + (pb || 0) + weaponBonus + extraAttack

  const label = ability === "dex" ? "ЛВК" : "СИЛ"
  const attackParts = [`${label} ${formatMod(abilityMod)}`, `мастерство ${formatMod(pb || 0)}`]
  if (weaponBonus) attackParts.push(`оружие ${formatMod(weaponBonus)}`)
  if (extraAttack) attackParts.push(`доп. ${formatMod(extraAttack)}`)

  const dice = item.damageDice?.trim() || DAMAGE_DICE_RE.exec(item.damage || item.note)?.[1] || ""
  const damageMod = abilityMod + weaponBonus
  const damage = dice ? `${dice}${damageMod ? formatMod(damageMod) : ""}` : String(Math.max(1, damageMod))
  const damageParts = []
  if (dice) damageParts.push(dice)
  damageParts.push(`${label} ${formatMod(abilityMod)}`)
  if (weaponBonus) damageParts.push(`оружие ${formatMod(weaponBonus)}`)

  return {
    name: item.name || "Оружие",
    atkBonus: formatMod(attackTotal),
    attackBreakdown: attackParts.join(" · "),
    damage,
    damageBreakdown: damageParts.join(" · "),
    type: item.damageType || deriveItemStatsFromNote(item.name, item.note).damageType || "дробящий",
  }
}

/**
 * Нормализует инвентарь из БД/JSON в безопасный массив предметов.
 * Отбрасывает битые записи, обрезает строки, дополняет поля из описания.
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
      const derived = deriveItemStatsFromNote(name, note)
      const rawKind = asKind(item.kind)
      const kind = rawKind === "other" && /оруж|меч|лук|топор|кинжал|копь|молот|посох|арбалет|булав|дубин|цеп|глеф|серп|пика|трезубец|хлыст|праща|клуб|секира/i.test(name)
        ? "weapon"
        : rawKind === "other" && (derived.shield || derived.ac > 0 || /доспех|брон|щит|лат|кольчуг|кожан/i.test(name))
          ? "armor"
          : rawKind
      const attackAbility: InventoryItem["attackAbility"] =
        item.attackAbility === "str" || item.attackAbility === "dex"
          ? (item.attackAbility as InventoryItem["attackAbility"])
          : derived.attackAbility
      const dexCap: number | null =
        item.dexCap === null
          ? null
          : item.dexCap === undefined
            ? derived.dexCap
            : asInt(item.dexCap, derived.dexCap === null ? 99 : derived.dexCap ?? 0, 0, 10) >= 10
              ? null
              : asInt(item.dexCap, derived.dexCap === null ? 99 : derived.dexCap ?? 0, 0, 10)

      return {
        id,
        name,
        qty,
        note,
        weight: clampWeight(item.weight),
        equipped: Boolean(item.equipped),
        kind,
        attackAbility,
        damageDice: asText(item.damageDice, 20) || derived.damageDice,
        weaponBonus: asInt(item.weaponBonus, 0, -99, 99),
        atkBonus: asText(item.atkBonus, 40),
        damage: asText(item.damage, 40),
        damageType: asText(item.damageType, 60) || derived.damageType,
        ac: asInt(item.ac, derived.ac, 0, 30),
        dexCap,
        shield: item.shield === undefined ? derived.shield : Boolean(item.shield),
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
  return (Math.round(weight * 100) / 100).toString().replace(".", ",")
}
