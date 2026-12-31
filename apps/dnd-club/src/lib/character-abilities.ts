export type CharacterAbility = {
  id: string
  name: string
  description: string
  effectStat: string
  effectValue: number
  /** Экипировано/активно — можно использовать. */
  equipped: boolean
  /** Максимум использований (0 = без лимита). */
  maxUses: number
  /** Уже использовано. */
  used: number
}

function makeId() {
  return `ab-${Math.random().toString(36).slice(2, 10)}`
}

const ALLOWED = new Set(["", "ac", "maxHp", "hp", "speed", "initiative", "proficiencyBonus", "str", "dex", "con", "int", "wis", "cha"])

export function normalizeAbilities(raw: unknown): CharacterAbility[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((e) => {
      const a = (e ?? {}) as Record<string, unknown>
      const name = typeof a.name === "string" ? a.name.trim().slice(0, 120) : ""
      if (!name) return null
      const effectStat = typeof a.effectStat === "string" && ALLOWED.has(a.effectStat) ? a.effectStat : ""
      const effectValueRaw = Number(a.effectValue)
      const effectValue = Number.isFinite(effectValueRaw) ? Math.max(-999, Math.min(999, Math.round(effectValueRaw))) : 0
      const maxUsesRaw = Number(a.maxUses)
      const usedRaw = Number(a.used)
      const maxUses = Number.isFinite(maxUsesRaw) ? Math.max(0, Math.min(20, Math.floor(maxUsesRaw))) : 0
      const used = Number.isFinite(usedRaw) ? Math.max(0, Math.min(maxUses, Math.floor(usedRaw))) : 0
      return {
        id: typeof a.id === "string" && a.id ? a.id.slice(0, 64) : makeId(),
        name,
        description: typeof a.description === "string" ? a.description.trim().slice(0, 2000) : "",
        effectStat,
        effectValue: effectStat ? effectValue : 0,
        equipped: a.equipped === undefined ? true : Boolean(a.equipped),
        maxUses,
        used,
      } as CharacterAbility
    })
    .filter((x): x is CharacterAbility => x !== null)
}

export { abilityEffectLabel } from "@/lib/catalog-types"

/** Возвращает дельтуCharacteristic/HP для применения или отката эффекта умения. */
export function abilityEffectPatch(
  effectStat: string,
  effectValue: number,
): Record<string, number> {
  if (!effectStat || !effectValue) return {}
  if (["ac", "maxHp", "hp", "speed", "initiative", "proficiencyBonus"].includes(effectStat)) {
    return { [effectStat]: effectValue }
  }
  if (["str", "dex", "con", "int", "wis", "cha"].includes(effectStat)) {
    return { [`stat:${effectStat}`]: effectValue }
  }
  return {}
}

const ABILITY_SCORE_KEYS = new Set(["str", "dex", "con", "int", "wis", "cha"])

/** Применяет дельту эффекта умения к полям листа (при добавлении/смене/удалении). */
export function applyAbilityEffect(
  effectStat: string,
  effectValue: number,
  updateField: (field: string, updater: (current: number) => number) => void,
) {
  const patch = abilityEffectPatch(effectStat, effectValue)
  for (const [key, delta] of Object.entries(patch)) {
    const field = key.startsWith("stat:") ? key.slice(5) : key
    updateField(field, (current) => {
      const next = (Number.isFinite(current) ? current : 0) + delta
      if (ABILITY_SCORE_KEYS.has(field)) return Math.max(1, Math.min(30, next))
      if (field === "proficiencyBonus") return Math.max(1, Math.min(6, next))
      return Math.max(0, next)
    })
  }
}
