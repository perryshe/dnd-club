import type { TerrainKind, TerrainMap, TokenTrailPoint } from "@/lib/table-types"

const VALID_TERRAIN = new Set<TerrainKind>(["wall", "cover", "difficult", "trap", "pit"])

export function cellKey(x: number, y: number): string {
  return `${x}:${y}`
}

export function parseTerrain(raw: unknown): TerrainMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const result: TerrainMap = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const parts = key.split(":")
    if (parts.length !== 2) continue
    const x = Number(parts[0])
    const y = Number(parts[1])
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) continue
    if (typeof value === "string" && VALID_TERRAIN.has(value as TerrainKind)) {
      result[cellKey(x, y)] = value as TerrainKind
    }
  }
  return result
}

export function parseTrail(raw: unknown): TokenTrailPoint[] {
  if (!Array.isArray(raw)) return []
  const points: TokenTrailPoint[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue
    const { x, y } = entry as { x?: unknown; y?: unknown }
    if (Number.isInteger(x) && Number.isInteger(y)) {
      points.push({ x: x as number, y: y as number })
    }
  }
  return points.slice(-200)
}

export type PathResult = {
  /** Клетки без стартовой, в порядке шагов. */
  path: TokenTrailPoint[]
  cost: number
  traps: number
  trapDamage: number
}

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]

/** Дейкстра по сетке: 5 фт за клетку, 10 фт в трудной местности, 1d6 урона за ловушку. */
export function findPath(
  start: TokenTrailPoint,
  target: TokenTrailPoint,
  cols: number,
  rows: number,
  terrain: TerrainMap,
  occupied: Set<string>,
): PathResult | null {
  if (start.x === target.x && start.y === target.y) return null
  if (target.x < 0 || target.y < 0 || target.x >= cols || target.y >= rows) return null
  const targetKey = cellKey(target.x, target.y)
  if (terrain[targetKey] === "wall" || terrain[targetKey] === "pit") return null
  if (occupied.has(targetKey)) return null

  type Node = { x: number; y: number; cost: number; trapDamage: number; traps: number; prev: Node | null }
  const startNode: Node = { x: start.x, y: start.y, cost: 0, trapDamage: 0, traps: 0, prev: null }
  // Небольшие целочисленные веса позволяют использовать ведёрную очередь вместо кучи.
  const buckets = new Map<number, Node[]>()
  const push = (node: Node) => {
    const list = buckets.get(node.cost)
    if (list) list.push(node)
    else buckets.set(node.cost, [node])
  }
  push(startNode)

  const best = new Map<string, number>([[cellKey(start.x, start.y), 0]])
  let cheapestNode: Node | null = null

  while (buckets.size > 0) {
    let minCost = Number.POSITIVE_INFINITY
    const costs = Array.from(buckets.keys())
    for (let i = 0; i < costs.length; i += 1) {
      if (costs[i] < minCost) minCost = costs[i]
    }
    const list = buckets.get(minCost)
    if (!list || list.length === 0) {
      buckets.delete(minCost)
      continue
    }
    const current = list.pop() as Node
    if (list.length === 0) buckets.delete(minCost)
    const currentKey = cellKey(current.x, current.y)
    if ((best.get(currentKey) ?? Number.POSITIVE_INFINITY) < current.cost) continue

    if (current.x === target.x && current.y === target.y) {
      cheapestNode = current
      break
    }

    for (const [dx, dy] of DIRECTIONS) {
      const nx = current.x + dx
      const ny = current.y + dy
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
      const key = cellKey(nx, ny)
      const kind = terrain[key]
      if (kind === "wall" || kind === "pit") continue
      if (occupied.has(key)) continue
      // Не проходим по диагонали между двумя непроходимыми клетками.
      if (dx !== 0 && dy !== 0) {
        const sideA = terrain[cellKey(current.x + dx, current.y)]
        const sideB = terrain[cellKey(current.x, current.y + dy)]
        if (
          sideA === "wall" ||
          sideA === "pit" ||
          sideB === "wall" ||
          sideB === "pit"
        ) {
          continue
        }
      }
      const stepCost = kind === "difficult" ? 10 : 5
      const nextCost = current.cost + stepCost
      if (nextCost >= (best.get(key) ?? Number.POSITIVE_INFINITY)) continue
      best.set(key, nextCost)
      const trapDamage = kind === "trap" ? current.trapDamage + 1 + Math.floor(Math.random() * 6) : current.trapDamage
      push({
        x: nx,
        y: ny,
        cost: nextCost,
        trapDamage,
        traps: current.traps + (kind === "trap" ? 1 : 0),
        prev: current,
      })
    }
  }

  if (!cheapestNode) return null
  const path: TokenTrailPoint[] = []
  let cursor: Node | null = cheapestNode
  while (cursor && cursor.prev) {
    path.push({ x: cursor.x, y: cursor.y })
    cursor = cursor.prev
  }
  path.reverse()
  return {
    path,
    cost: cheapestNode.cost,
    traps: cheapestNode.traps,
    trapDamage: cheapestNode.trapDamage,
  }
}
