/** Парсер и броски кубиков D&D для чата и подменю стола. */

export type DiceTerm = {
  count: number
  sides: number
  values: number[]
  subtotal: number
}

export type DiceRoll = {
  expression: string
  terms: DiceTerm[]
  modifier: number
  total: number
  breakdown: string
}

export const DICE_PRESETS = [
  { label: "d4", expression: "1d4" },
  { label: "d6", expression: "1d6" },
  { label: "d8", expression: "1d8" },
  { label: "d10", expression: "1d10" },
  { label: "d12", expression: "1d12" },
  { label: "d20", expression: "1d20" },
  { label: "d100", expression: "1d100" },
  { label: "2d6", expression: "2d6" },
  { label: "3d6", expression: "3d6" },
  { label: "4d6", expression: "4d6" },
  { label: "1d20+2", expression: "1d20+2" },
  { label: "1d8+3", expression: "1d8+3" },
] as const

const DICE_TOKEN_RE = /(?:\/?\s*roll\s+|бросить\s+)?([+-]?(?:\d*d\d+)(?:\s*[+-]\s*(?:\d*d\d+|\d+))*)/i

function randInt(sides: number): number {
  return Math.floor(Math.random() * sides) + 1
}

/** Разбирает выражение вида `2d6+3`, `d20`, `1d20+2-1d4`. */
export function parseDiceExpression(raw: string): { terms: { count: number; sides: number }[]; modifier: number } | null {
  const expression = raw.replace(/\s+/g, "").toLowerCase()
  if (!expression || expression.length > 80) return null

  let index = 0
  let sign = 1
  const terms: { count: number; sides: number }[] = []
  let modifier = 0
  let found = false

  while (index < expression.length) {
    const char = expression[index]
    if (char === "+") {
      sign = 1
      index += 1
      continue
    }
    if (char === "-") {
      sign = -1
      index += 1
      continue
    }
    const match = /^(\d*)d(\d+)/.exec(expression.slice(index))
    if (match) {
      const count = match[1] ? Number(match[1]) : 1
      const sides = Number(match[2])
      if (!Number.isInteger(count) || count < 1 || count > 50) return null
      if (!Number.isInteger(sides) || sides < 2 || sides > 1000) return null
      if (sign < 0) return null // отрицательные кубики не поддерживаем
      terms.push({ count, sides })
      found = true
      index += match[0].length
      continue
    }
    const numberMatch = /^\d+/.exec(expression.slice(index))
    if (!numberMatch) return null
    const value = Number(numberMatch[0])
    if (!Number.isInteger(value) || value > 10000) return null
    modifier += sign * value
    found = true
    index += numberMatch[0].length
    if (index < expression.length && expression[index] !== "+" && expression[index] !== "-") return null
  }

  if (!found || terms.length > 10) return null
  return { terms, modifier }
}

/** Бросает выражение и возвращает читаемый разбор для чата. */
export function rollDiceExpression(raw: string): DiceRoll | null {
  const parsed = parseDiceExpression(raw)
  if (!parsed || parsed.terms.length === 0) return null
  const expression = raw.trim().replace(/\s+/g, "")
  const terms: DiceTerm[] = parsed.terms.map(({ count, sides }) => {
    const values = Array.from({ length: count }, () => randInt(sides))
    return { count, sides, values, subtotal: values.reduce((sum, value) => sum + value, 0) }
  })
  const diceTotal = terms.reduce((sum, term) => sum + term.subtotal, 0)
  const total = diceTotal + parsed.modifier
  const modText =
    parsed.modifier === 0
      ? ""
      : parsed.modifier > 0
        ? ` ${parsed.modifier > 0 ? "+" : ""}${parsed.modifier}`
        : ` ${parsed.modifier}`
  const breakdown = terms
    .map((term) => `[${term.values.join(", ")}]`)
    .join(" + ") + (modText ? `${modText} ` : "")
  return { expression, terms, modifier: parsed.modifier, total, breakdown }
}

/** Заменяет команду броска в сообщении на результат, либо распознаёт сообщение целиком как бросок. */
export function applyDiceToMessage(body: string): string {
  const trimmed = body.trim()
  const command = /^\/(?:roll|бросок)\s+(.+)$/i.exec(trimmed) ?? /^бросить\s+(.+)$/i.exec(trimmed)
  const target = command ? command[1].trim() : /^[+-]?(?:\d*d\d+)(?:\s*[+-]\s*(?:\d*d\d+|\d+))*$/i.test(trimmed) ? trimmed : ""
  if (!target) return body

  const roll = rollDiceExpression(target)
  if (!roll) return body
  const prefix = command ? "" : "🎲 "
  return `${trimmed}\n${prefix}${roll.expression} = ${roll.total} (${roll.breakdown.trim()})`
}

/** Достаёт первое кубиковое выражение из текста подменю броска. */
export function extractDiceExpression(raw: string): string | null {
  const match = DICE_TOKEN_RE.exec(raw.trim())
  return match ? match[1].replace(/\s+/g, "") : null
}

export function formatDiceLine(expression: string, label: string, actor: string): string {
  const roll = rollDiceExpression(expression)
  if (!roll) return ""
  const title = label.trim() ? `${label.trim()}: ` : ""
  return `🎲 ${title}${actor} · ${roll.expression} = ${roll.total} (${roll.breakdown.trim()})`
}
