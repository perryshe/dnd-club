/** Общие типы и правила раскрытия характеристик для стола мастера и вида героя. */

export const TABLE_ID = "main"

export const DEFAULT_TABLE_LAYOUT = {
  cols: 21,
  rows: 16,
  cellSize: 48,
  mapScale: 1,
  mapX: 0,
  mapY: 0,
}

export type TerrainKind = "wall" | "cover" | "difficult" | "trap" | "pit"
export type TerrainMap = Record<string, TerrainKind>
export type SpawnKind = "hero" | "enemy"

/** Болото, ловушки и ямы герои видят только после осмотра и клика мастера. */
export const HIDDEN_TERRAIN = new Set<TerrainKind>(["difficult", "trap", "pit"])

export function isHiddenTerrain(kind: TerrainKind): boolean {
  return HIDDEN_TERRAIN.has(kind)
}

export type SpawnPointData = {
  id: string
  kind: SpawnKind
  x: number
  y: number
}

export const TERRAIN_INFO: Record<
  TerrainKind,
  { title: string; short: string; hint: string; badge: string; cellClass: string }
> = {
  wall: {
    title: "Стена / объект",
    short: "🏠",
    hint: "Объект (дом и т.п.), полное укрытие, непроходимо",
    badge: "bg-slate-900/85 border-slate-500 text-slate-300",
    cellClass: "bg-slate-800/90 border-slate-400/80",
  },
  cover: {
    title: "Укрытие",
    short: "🛡",
    hint: "Полуукрытие: +2 КД и +2 к спасброскам Ловкости; проходимо",
    badge: "bg-sky-950/80 border-sky-500 text-sky-200",
    cellClass: "bg-sky-900/45 border-sky-400/70",
  },
  difficult: {
    title: "Болото / трудная местность",
    short: "≈",
    hint: "10 фт за клетку (скрыто до осмотра)",
    badge: "bg-amber-950/80 border-amber-600 text-amber-200",
    cellClass: "bg-amber-900/35 border-amber-500/50",
  },
  trap: {
    title: "Ловушка",
    short: "⚡",
    hint: "1d6 урона при входе (скрыто до осмотра)",
    badge: "bg-rose-950/80 border-rose-600 text-rose-200",
    cellClass: "bg-rose-900/40 border-rose-500/60",
  },
  pit: {
    title: "Яма",
    short: "▼",
    hint: "Падение, непроходимо (скрыто до осмотра)",
    badge: "bg-purple-950/80 border-purple-600 text-purple-200",
    cellClass: "bg-purple-950/60 border-purple-500/60",
  },
}

export const REVEAL_LEVELS = [0, 5, 20, 50, 70, 95] as const
export type RevealLevel = (typeof REVEAL_LEVELS)[number]

export const REVEAL_LABELS: Record<number, string> = {
  0: "Скрыто",
  5: "5% · облик",
  20: "20% · хиты и КД",
  50: "50% · характеристики",
  70: "70% · атаки и скорость",
  95: "95% · снаряжение и умения",
}

export type TableData = {
  id: string
  campaignId: string | null
  mapUrl: string
  mapScale: number
  mapX: number
  mapY: number
  cols: number
  rows: number
  cellSize: number
  terrain: TerrainMap
  revealedCells: string[]
  inspected: boolean
  spawnPoints: SpawnPointData[]
  turnIndex: number
  round: number
  turnOrder: string[]
  activeTokenId: string | null
  revision: string
}

export type TokenTrailPoint = { x: number; y: number }

export type EnemyInfo = {
  id: string
  name: string
  race: string
  className: string
  level: number
  hp: number
  maxHp: number
  ac: number
  speed: number
  initiative: number
  stats: Record<string, number>
  sheet: {
    attacks?: { name?: string; atkBonus?: string; damage?: string; type?: string }[]
    savingThrows?: Record<string, boolean>
    skills?: Record<string, boolean>
    spellcastingAbility?: string
    spellSaveDc?: number
    spellAttackBonus?: string
    featuresAndTraits?: string
  }
  equipment: string
  inventory: { name: string; qty: number }[]
  notes: string
  enemyKind: string
}

export type TokenData = {
  id: string
  characterId: string | null
  name: string
  avatarUrl: string
  color: string
  x: number
  y: number
  speed: number
  movedFeet: number
  dashUsed: boolean
  actionUsed: boolean
  bonusUsed: boolean
  hasBonusAction: boolean
  note: string
  isEnemy: boolean
  revealLevel: number
  trail: TokenTrailPoint[]
  initiative: number
  enemy: EnemyInfo | null
}

export type MarkData = {
  id: string
  userId: string
  authorName: string
  x: number
  y: number
  icon: string
  note: string
}

export type MessageData = {
  id: string
  authorName: string
  body: string
  createdAt: string
}

export const tokenColors: Record<string, string> = {
  amber: "border-amber-400 bg-amber-950/80 text-amber-200",
  cyan: "border-cyan-400 bg-cyan-950/80 text-cyan-200",
  emerald: "border-emerald-400 bg-emerald-950/80 text-emerald-200",
  rose: "border-rose-400 bg-rose-950/80 text-rose-200",
  violet: "border-violet-400 bg-violet-950/80 text-violet-200",
  orange: "border-orange-400 bg-orange-950/80 text-orange-200",
  lime: "border-lime-400 bg-lime-950/80 text-lime-200",
  sky: "border-sky-400 bg-sky-950/80 text-sky-200",
}

export function remainingFeet(token: TokenData): number {
  const budget = (token.speed > 0 ? token.speed : 30) * (token.dashUsed ? 2 : 1)
  return Math.max(0, budget - token.movedFeet)
}

export function abilityMod(score: number): string {
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : String(mod)
}

const ABILITY_LABELS: Record<string, string> = {
  str: "СИЛ",
  dex: "ЛВК",
  con: "ВЫН",
  int: "ИНТ",
  wis: "МДР",
  cha: "ХАР",
}

/** Что игрок видит в окне врага при заданном проценте раскрытия мастера. */
export type RevealedEnemy = {
  name: string
  subtitle: string
  hp?: { current: number; max: number }
  ac?: number
  stats?: { label: string; value: number; mod: string }[]
  speed?: number
  initiative?: number
  attacks?: { name: string; atkBonus: string; damage: string; type: string }[]
  equipment?: string
  inventory?: { name: string; qty: number }[]
  savingThrows?: string[]
  skills?: string[]
  spellcasting?: string
  notes?: string
  nextHint: string
}

export function revealEnemy(enemy: EnemyInfo, level: number): RevealedEnemy {
  const result: RevealedEnemy = {
    name: level >= 5 ? enemy.name : "Неизвестное существо",
    subtitle:
      level >= 5
        ? [enemy.enemyKind, enemy.race, enemy.className ? `${enemy.className} ${enemy.level}` : ""]
            .filter(Boolean)
            .join(" · ")
        : "Мастер ещё не раскрыл подробности",
    nextHint:
      level >= 95
        ? "Мастер раскрыл всё"
        : `Следующий порог раскрытия: ${level < 5 ? 5 : level < 20 ? 20 : level < 50 ? 50 : level < 70 ? 70 : 95}%`,
  }

  if (level >= 20) {
    result.hp = { current: enemy.hp, max: enemy.maxHp }
    result.ac = enemy.ac
  }
  if (level >= 50) {
    result.stats = Object.entries(ABILITY_LABELS).map(([key, label]) => ({
      label,
      value: enemy.stats[key] ?? 10,
      mod: abilityMod(enemy.stats[key] ?? 10),
    }))
  }
  if (level >= 70) {
    result.speed = enemy.speed
    result.initiative = enemy.initiative
    result.attacks = (enemy.sheet.attacks ?? []).map((attack) => ({
      name: attack.name ?? "Атака",
      atkBonus: attack.atkBonus ?? "",
      damage: attack.damage ?? "",
      type: attack.type ?? "",
    }))
  }
  if (level >= 95) {
    result.equipment = enemy.equipment
    result.inventory = enemy.inventory
    result.savingThrows = Object.entries(enemy.sheet.savingThrows ?? {})
      .filter(([, active]) => active)
      .map(([key]) => ABILITY_LABELS[key] ?? key)
    result.skills = Object.entries(enemy.sheet.skills ?? {})
      .filter(([, active]) => active)
      .map(([key]) => key)
    result.spellcasting = enemy.sheet.spellcastingAbility
      ? `${enemy.sheet.spellcastingAbility} · СС ${enemy.sheet.spellSaveDc ?? 0} · атака ${enemy.sheet.spellAttackBonus ?? ""}`
      : ""
    result.notes = enemy.notes || enemy.sheet.featuresAndTraits || ""
  }
  return result
}
