/** D&D 5e: грузоподъёмность и влияние на передвижение. */

export type Encumbrance = {
  current: number
  capacity: number
  ratio: number
  stage: "ok" | "encumbered" | "heavy" | "over"
  label: string
  speedPenalty: number
}

export function carryingCapacity(strScore: number): number {
  return Math.max(0, Math.floor(strScore)) * 15
}

export function encumbranceStatus(strScore: number, currentWeight: number): Encumbrance {
  const capacity = carryingCapacity(strScore)
  const current = Math.max(0, currentWeight)
  const ratio = capacity > 0 ? current / capacity : current > 0 ? 99 : 0

  if (current > capacity) {
    return {
      current,
      capacity,
      ratio,
      stage: "over",
      label: "Перегруз",
      speedPenalty: 999,
    }
  }
  if (current > strScore * 10) {
    return {
      current,
      capacity,
      ratio,
      stage: "heavy",
      label: "Сильно нагружен",
      speedPenalty: 20,
    }
  }
  if (current > strScore * 5) {
    return {
      current,
      capacity,
      ratio,
      stage: "encumbered",
      label: "Нагружен",
      speedPenalty: 10,
    }
  }
  return {
    current,
    capacity,
    ratio,
    stage: "ok",
    label: "Норма",
    speedPenalty: 0,
  }
}

export function effectiveSpeed(baseSpeed: number, strScore: number, currentWeight: number): number {
  const status = encumbranceStatus(strScore, currentWeight)
  if (status.speedPenalty >= 999) return 0
  return Math.max(0, Math.floor(baseSpeed) - status.speedPenalty)
}
