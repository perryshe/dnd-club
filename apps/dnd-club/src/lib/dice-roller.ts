/** Простой бросатель кубиков D&D (NdM±K) для листа героя. */

export type DiceResult = {
  notation: string
  rolls: number[]
  modifier: number
  total: number
  critical?: "hit" | "miss"
}

function d(sides: number): number {
  return Math.floor(Math.random() * Math.max(1, sides)) + 1
}

/** Бросок 1d20 + бонус с пометкой крита (20 — попадание, 1 — провал). */
export function rollD20(bonus: number): DiceResult {
  const natural = d(20)
  return {
    notation: `1d20${bonus ? (bonus >= 0 ? `+${bonus}` : bonus) : ""}`,
    rolls: [natural],
    modifier: bonus,
    total: natural + bonus,
    critical: natural === 20 ? "hit" : natural === 1 ? "miss" : undefined,
  }
}

/** Бросок выражения вида "2d6+3", "1d8-1", "4". */
export function rollDice(notation: string, extraModifier = 0): DiceResult {
  const trimmed = String(notation || "").replace(/\s+/g, "").toLowerCase()
  const match = /^(\d*)d(\d+)([+-]\d+)?$|^([+-]?\d+)$/.exec(trimmed)
  if (!match) {
    const flat = Number(trimmed) || 0
    return { notation: String(flat + extraModifier), rolls: [], modifier: flat + extraModifier, total: flat + extraModifier }
  }
  if (match[4] !== undefined) {
    const flat = Number(match[4]) + extraModifier
    return { notation: String(flat), rolls: [], modifier: flat, total: flat }
  }
  const count = Math.max(1, Math.min(50, Number(match[1] || 1)))
  const sides = Math.max(2, Math.min(100, Number(match[2])))
  const mod = (Number(match[3] || 0) || 0) + extraModifier
  const rolls = Array.from({ length: count }, () => d(sides))
  const total = rolls.reduce((a, b) => a + b, 0) + mod
  return {
    notation: `${count}d${sides}${mod ? (mod >= 0 ? `+${mod}` : mod) : ""}`,
    rolls,
    modifier: mod,
    total,
  }
}

export function formatRoll(result: DiceResult): string {
  const detail = result.rolls.length
    ? `[${result.rolls.join(", ")}]${result.modifier ? (result.modifier >= 0 ? ` +${result.modifier}` : ` ${result.modifier}`) : ""}`
    : ""
  const crit = result.critical === "hit" ? " КРИТ!" : result.critical === "miss" ? " ПРОВАЛ!" : ""
  return `${result.notation}: ${result.total}${detail ? ` (${detail})` : ""}${crit}`
}
