"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { saveFile } from "@/lib/admin-actions"
import { revalidatePath } from "next/cache"
import type { Character } from "@prisma/client"
import { canOpenTablePlay } from "@/lib/table-access"
import { applyDiceToMessage, formatDiceLine, rollDiceExpression } from "@/lib/table-dice"
import { cellKey, findPath, parseTerrain, parseTrail } from "@/lib/table-pathfinding"
import { DEFAULT_TABLE_LAYOUT, TERRAIN_INFO, TABLE_ID, isHiddenTerrain } from "@/lib/table-types"
import { deriveCharacterSnapshot } from "@/lib/character-derivation"
import type {
  EnemyInfo,
  MarkData,
  MessageData,
  SpawnKind,
  SpawnPointData,
  TableData,
  TerrainKind,
  TokenData,
  TokenTrailPoint,
} from "@/lib/table-types"

const COLORS = ["amber", "cyan", "emerald", "rose", "violet", "orange", "lime", "sky"]
const MAX_REVEAL = 95
const VALID_REVEAL = new Set([0, 5, 20, 50, 70, 95])
const VALID_TERRAIN = new Set<TerrainKind>(["wall", "cover", "difficult", "trap", "pit"])
const VALID_SPAWN = new Set<SpawnKind>(["hero", "enemy"])
const MESSAGE_HISTORY = 500

function parseRevealedCells(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const result: string[] = []
  for (const entry of raw) {
    if (typeof entry !== "string") continue
    const parts = entry.split(":")
    if (parts.length !== 2) continue
    const x = Number(parts[0])
    const y = Number(parts[1])
    if (Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0) result.push(cellKey(x, y))
  }
  return Array.from(new Set(result))
}

async function requireSAdmin() {
  const session = await auth()
  if (!session?.user || session.user.role !== "sadmin") {
    throw new Error("Стол доступен только супер-администратору")
  }
  return session
}

async function requireTableViewer() {
  const session = await auth()
  if (!session?.user || !canOpenTablePlay(session.user)) {
    throw new Error("Нет доступа к столу")
  }
  return session
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function toNumber(value: FormDataEntryValue | null, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** Бампит updatedAt стола (триггер автообновления у всех) и инвалидирует кэш страниц. */
async function revalidateTable(tableId: string = TABLE_ID) {
  try {
    await prisma.gameTable.updateMany({ where: { id: tableId }, data: { updatedAt: new Date() } })
  } catch {
    /* стол может быть ещё не создан */
  }
  revalidatePath("/table")
  revalidatePath("/table/play")
  revalidatePath("/admin/enemies")
}

/** Лёгкая проверка актуальности стола: клиенты подтягивают полное состояние только при смене ревизии. */
export async function getTableRevision(tableId: string = TABLE_ID) {
  await requireTableViewer()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId }, select: { updatedAt: true } })
  return { revision: table?.updatedAt.toISOString() ?? "" }
}

type TurnTokenLike = { id: string; initiative: number; isEnemy: boolean; name: string }

/** Очередь хода: убывание инициативы, при равенстве герои раньше врагов, затем по имени. */
function sortTurnTokens<T extends TurnTokenLike>(tokens: T[]): T[] {
  return [...tokens].sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative
    if (a.isEnemy !== b.isEnemy) return a.isEnemy ? 1 : -1
    return a.name.localeCompare(b.name, "ru") || a.id.localeCompare(b.id)
  })
}

function modulo(value: number, length: number): number {
  if (length <= 0) return 0
  return ((value % length) + length) % length
}

async function resetTokenTurn(tokenId: string) {
  await prisma.gameToken.update({
    where: { id: tokenId },
    data: { movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false, trail: [] },
  })
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function toEnemyInfo(character: Character): EnemyInfo {
  const sheet = asRecord(character.sheet)
  const rawAttacks = Array.isArray(sheet.attacks) ? sheet.attacks : []
  const rawInventory = Array.isArray(character.inventory) ? character.inventory : []
  const derived = deriveCharacterSnapshot(character)
  const manualAttacks = rawAttacks
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object")
    .map((entry) => ({
      name: typeof entry.name === "string" ? entry.name : "Атака",
      atkBonus: typeof entry.atkBonus === "string" ? entry.atkBonus : "",
      damage: typeof entry.damage === "string" ? entry.damage : "",
      type: typeof entry.type === "string" ? entry.type : "",
    }))
  return {
    id: character.id,
    name: character.name,
    race: character.race,
    className: character.class,
    level: character.level,
    hp: character.hp,
    maxHp: character.maxHp,
    ac: derived.ac,
    speed: character.speed,
    initiative: character.initiative,
    stats: derived.effectiveStats,
    sheet: {
      attacks: [
        ...derived.weaponAttacks.map((a) => ({
          name: a.name,
          atkBonus: a.atkBonus,
          damage: `${a.damage} ${a.type}`.trim(),
          type: a.type,
        })),
        ...manualAttacks,
      ],
      savingThrows: asRecord(sheet.savingThrows) as Record<string, boolean>,
      skills: asRecord(sheet.skills) as Record<string, boolean>,
      spellcastingAbility: derived.spellcastingAbility,
      spellSaveDc: derived.spellSaveDc,
      spellAttackBonus: derived.spellAttackBonus,
      featuresAndTraits: typeof sheet.featuresAndTraits === "string" ? sheet.featuresAndTraits : "",
    },
    equipment: character.equipment,
    inventory: rawInventory.map((entry) => {
      const item = asRecord(entry)
      return {
        name: typeof item.name === "string" ? item.name : "Предмет",
        qty: typeof item.qty === "number" ? item.qty : 1,
      }
    }),
    notes: character.notes,
    enemyKind: character.enemyKind,
  }
}

/** Не отдаёт игроку характеристики врага, которые мастер ещё не раскрыл. */
function maskEnemyForPlayer(enemy: EnemyInfo, revealLevel: number): EnemyInfo {
  const emptyStats: Record<string, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }
  const base: EnemyInfo = {
    ...enemy,
    name: "Неизвестное существо",
    enemyKind: "",
    race: "",
    className: "",
    level: 0,
    hp: 0,
    maxHp: 0,
    ac: 0,
    speed: 0,
    initiative: 0,
    stats: emptyStats,
    sheet: {},
    equipment: "",
    inventory: [],
    notes: "",
  }
  if (revealLevel >= 5) {
    base.name = enemy.name
    base.enemyKind = enemy.enemyKind
    base.race = enemy.race
    base.className = enemy.className
    base.level = enemy.level
  }
  if (revealLevel >= 20) {
    base.hp = enemy.hp
    base.maxHp = enemy.maxHp
    base.ac = enemy.ac
  }
  if (revealLevel >= 50) {
    base.stats = enemy.stats
  }
  if (revealLevel >= 70) {
    base.speed = enemy.speed
    base.initiative = enemy.initiative
    base.sheet = { attacks: enemy.sheet.attacks }
  }
  if (revealLevel >= 95) return enemy
  return base
}

async function loadState(tableId: string, forMaster: boolean, viewerUserId?: string) {
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const [tokenRows, marks, messages, spawnRows] = await Promise.all([
    prisma.gameToken.findMany({
      where: { tableId },
      orderBy: { createdAt: "asc" },
      include: { character: true },
    }),
    prisma.gameMapMark.findMany({
      where: { tableId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.tableMessage.findMany({
      where: { tableId },
      orderBy: { createdAt: "asc" },
      take: MESSAGE_HISTORY,
    }),
    prisma.gameSpawnPoint.findMany({
      where: { tableId },
      orderBy: { createdAt: "asc" },
    }),
  ])

  const fullTerrain = parseTerrain(table.terrain)
  const revealedCells = parseRevealedCells(table.revealedCells)
  // Герои видят стены/объекты и укрытия всегда, а болото/ловушки/ямы — только после осмотра и клика мастера.
  const visibleTerrain = forMaster
    ? fullTerrain
    : Object.fromEntries(
        Object.entries(fullTerrain).filter(
          ([key, kind]) => !isHiddenTerrain(kind) || revealedCells.includes(key),
        ),
      )

  const tableData: TableData = {
    id: table.id,
    campaignId: table.campaignId,
    mapUrl: table.mapUrl,
    mapScale: table.mapScale,
    mapX: table.mapX,
    mapY: table.mapY,
    cols: table.cols,
    rows: table.rows,
    cellSize: table.cellSize,
    terrain: visibleTerrain,
    revealedCells: forMaster ? revealedCells : revealedCells.filter((key) => key in visibleTerrain),
    inspected: table.inspectionRound === table.round,
    spawnPoints: spawnRows
      .filter((point): point is typeof point & { kind: SpawnKind } => VALID_SPAWN.has(point.kind as SpawnKind))
      .map(
        (point): SpawnPointData => ({
          id: point.id,
          kind: point.kind,
          x: point.x,
          y: point.y,
        }),
      ),
    turnIndex: table.turnIndex,
    round: table.round,
    turnOrder: [],
    activeTokenId: null,
    revision: table.updatedAt.toISOString(),
  }

  const tokens: TokenData[] = tokenRows.map((token) => {
    const enemy = token.isEnemy && token.character ? toEnemyInfo(token.character) : null
    return {
      id: token.id,
      characterId: token.characterId,
      name: token.name,
      avatarUrl: token.avatarUrl,
      color: token.color,
      x: token.x,
      y: token.y,
      speed: token.speed,
      movedFeet: token.movedFeet,
      dashUsed: token.dashUsed,
      actionUsed: token.actionUsed,
      bonusUsed: token.bonusUsed,
      hasBonusAction: token.character?.hasBonusAction ?? false,
      note: token.note,
      isEnemy: token.isEnemy,
      revealLevel: token.revealLevel,
      // Игрок видит только свою дорожку (до следующего хода) и дорожки врагов (до следующего раунда).
      trail:
        forMaster || token.isEnemy || (!!viewerUserId && token.character?.userId === viewerUserId)
          ? parseTrail(token.trail)
          : [],
      initiative: token.initiative,
      enemy: enemy ? (forMaster ? enemy : maskEnemyForPlayer(enemy, token.revealLevel)) : null,
    }
  })

  const turnOrder = sortTurnTokens(tokens).map((token) => token.id)
  tableData.turnOrder = turnOrder
  const normalizedIndex = modulo(table.turnIndex, turnOrder.length)
  tableData.turnIndex = normalizedIndex
  tableData.activeTokenId = turnOrder[normalizedIndex] ?? null

  return {
    table: tableData,
    tokens,
    marks: marks.map(
      (mark): MarkData => ({
        id: mark.id,
        userId: mark.userId,
        authorName: mark.authorName,
        x: mark.x,
        y: mark.y,
        icon: mark.icon,
        note: mark.note,
      }),
    ),
    messages: messages.map(
      (message): MessageData => ({
        id: message.id,
        authorName: message.authorName,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      }),
    ),
  }
}

/** Полное состояние стола для мастера. */
export async function getMasterTableState(tableId: string) {
  await requireSAdmin()
  return loadState(tableId, true)
}

/** Состояние стола для героя (враги скрыты согласно проценту раскрытия, дорожки других героев не видны). */
export async function getPlayTableState(tableId: string) {
  const session = await requireTableViewer()
  return loadState(tableId, false, session.user.id ?? undefined)
}

type PlacementOptions = { x?: number; y?: number; random?: boolean; excludeTokenId?: string }
type PlacementResult = { ok: true; x: number; y: number } | { ok: false; message: string }

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** Клетки вокруг точки спавна: сама точка + кольцо на 1 клетку (затем при необходимости кольцо 2). */
function cellsAroundSpawn(point: { x: number; y: number }, cols: number, rows: number, radius = 1) {
  const cells: { x: number; y: number }[] = []
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const x = point.x + dx
      const y = point.y + dy
      if (x >= 0 && y >= 0 && x < cols && y < rows && (dx !== 0 || dy !== 0)) cells.push({ x, y })
    }
  }
  return shuffle(cells)
}

/** Выбирает клетку: явный выбор мастера, случайная точка своих спавнов + соседние клетки или свободная клетка. */
async function placementCell(
  table: { id: string; cols: number; rows: number; terrain: unknown },
  kind: SpawnKind,
  options: PlacementOptions = {},
): Promise<PlacementResult> {
  const terrain = parseTerrain(table.terrain)
  const tokens = await prisma.gameToken.findMany({
    where: { tableId: table.id },
    select: { id: true, x: true, y: true },
  })
  const occupied = new Set(
    tokens.filter((token) => token.id !== options.excludeTokenId).map((token) => cellKey(token.x, token.y)),
  )
  const isFree = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < table.cols &&
    y < table.rows &&
    !occupied.has(cellKey(x, y)) &&
    terrain[cellKey(x, y)] !== "wall" &&
    terrain[cellKey(x, y)] !== "pit"

  if (options.x !== undefined || options.y !== undefined) {
    const x = Math.round(Number(options.x))
    const y = Math.round(Number(options.y))
    if (!Number.isInteger(x) || !Number.isInteger(y) || !isFree(x, y)) {
      return { ok: false, message: "Клетка занята, закрыта стеной/ямой или вне карты — выберите другую." }
    }
    return { ok: true, x, y }
  }

  const spawnRows = await prisma.gameSpawnPoint.findMany({ where: { tableId: table.id, kind } })
  const spawns = options.random
    ? shuffle(spawnRows)
    : spawnRows.length > 0
      ? [...spawnRows.slice(tokens.length % spawnRows.length), ...spawnRows.slice(0, tokens.length % spawnRows.length)]
      : []

  // Сначала сама точка спавна, затем случайные соседние клетки вокруг неё (радиус 1 и 2).
  for (const radius of [1, 2]) {
    for (const point of spawns) {
      if (isFree(point.x, point.y)) return { ok: true, x: point.x, y: point.y }
      for (const cell of cellsAroundSpawn(point, table.cols, table.rows, radius)) {
        if (isFree(cell.x, cell.y)) return { ok: true, x: cell.x, y: cell.y }
      }
    }
  }

  const free: { x: number; y: number }[] = []
  for (let y = 0; y < table.rows; y += 1) {
    for (let x = 0; x < table.cols; x += 1) {
      if (isFree(x, y)) free.push({ x, y })
    }
  }
  if (free.length === 0) return { ok: false, message: "На столе нет свободных клеток." }
  const pick = options.random
    ? free[Math.floor(Math.random() * free.length)]
    : free[modulo(tokens.length, free.length)]
  return { ok: true, x: pick.x, y: pick.y }
}

/** Расставляет всех героев или всех врагов вокруг их случайных точек спавна (и на самих точках). */
export async function spawnAllAtPoints(
  tableId: string,
  kind: SpawnKind,
): Promise<{ ok: boolean; message: string; placed: number }> {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) return { ok: false, message: "Стол не найден", placed: 0 }
  const tokens = await prisma.gameToken.findMany({
    where: { tableId, isEnemy: kind === "enemy" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  })
  if (tokens.length === 0) {
    return { ok: false, message: kind === "hero" ? "На столе нет героев" : "На столе нет врагов", placed: 0 }
  }
  let placed = 0
  for (const token of tokens) {
    const cell = await placementCell(table, kind, { random: true, excludeTokenId: token.id })
    if (!cell.ok) continue
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { x: cell.x, y: cell.y, movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false, trail: [] },
    })
    placed += 1
  }
  await revalidateTable(tableId)
  const label = kind === "hero" ? "герои" : "враги"
  return {
    ok: placed > 0,
    message: placed > 0 ? `${label} выставлены вокруг своих точек спавна (${placed} из ${tokens.length}).` : "Свободных клеток нет.",
    placed,
  }
}

export async function saveTableMap(tableId: string, formData: FormData) {
  await requireSAdmin()
  const file = formData.get("map") as File | null
  if (!file || !file.size) throw new Error("Выберите изображение карты")
  const url = await saveFile(file)
  await prisma.gameTable.update({ where: { id: tableId }, data: { mapUrl: url } })
  await revalidateTable()
}

export async function saveTableSettings(tableId: string, formData: FormData) {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const cols = clamp(toNumber(formData.get("cols"), table.cols), 4, 80)
  const rows = clamp(toNumber(formData.get("rows"), table.rows), 4, 60)
  const mapScale = Math.min(4, Math.max(0.25, toNumber(formData.get("mapScale"), table.mapScale)))
  await prisma.gameTable.update({
    where: { id: tableId },
    data: {
      cols,
      rows,
      mapScale,
      mapX: clamp(toNumber(formData.get("mapX"), table.mapX), -2000, 2000),
      mapY: clamp(toNumber(formData.get("mapY"), table.mapY), -2000, 2000),
      cellSize: clamp(toNumber(formData.get("cellSize"), table.cellSize), 24, 96),
    },
  })
  await revalidateTable()
}

/** Зарисовка клеток карты мастером: передаёт список изменений (null = стереть). */
export async function paintTableCells(
  tableId: string,
  updates: { x: number; y: number; terrain: TerrainKind | null }[],
) {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const terrain = parseTerrain(table.terrain)
  const revealed = new Set(parseRevealedCells(table.revealedCells))
  for (const update of updates) {
    const x = Math.round(Number(update.x))
    const y = Math.round(Number(update.y))
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= table.cols || y >= table.rows) {
      continue
    }
    const key = cellKey(x, y)
    if (update.terrain === null) {
      delete terrain[key]
      revealed.delete(key)
    } else if (VALID_TERRAIN.has(update.terrain)) {
      terrain[key] = update.terrain
      if (!isHiddenTerrain(update.terrain)) revealed.delete(key)
    }
  }
  await prisma.gameTable.update({
    where: { id: tableId },
    data: { terrain, revealedCells: Array.from(revealed) },
  })
  await revalidateTable()
}

/** Очистить раскраску cells (все или только выбранный тип местности). */
export async function clearTableTerrain(tableId: string, kind?: TerrainKind | "all") {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const terrain = parseTerrain(table.terrain)
  const revealed = new Set(parseRevealedCells(table.revealedCells))
  if (!kind || kind === "all") {
    await prisma.gameTable.update({ where: { id: tableId }, data: { terrain: {}, revealedCells: [] } })
  } else {
    for (const [key, value] of Object.entries(terrain)) {
      if (value === kind) {
        delete terrain[key]
        revealed.delete(key)
      }
    }
    await prisma.gameTable.update({
      where: { id: tableId },
      data: { terrain, revealedCells: Array.from(revealed) },
    })
  }
  await revalidateTable()
}

/** Герой осматривается: разрешает мастеру раскрывать скрытые объекты в этом раунде. */
export async function heroInspect(tableId: string = TABLE_ID): Promise<{ ok: boolean; message: string }> {
  const session = await requireTableViewer()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) return { ok: false, message: "Стол не найден" }
  const own = await prisma.gameToken.findFirst({
    where: {
      tableId,
      isEnemy: false,
      character: { userId: session.user.id! },
    },
    select: { name: true },
  })
  const authorName = session.user.name || session.user.schoolNick || "Герой"
  await prisma.gameTable.update({ where: { id: tableId }, data: { inspectionRound: table.round } })
  await prisma.tableMessage.create({
    data: {
      tableId,
      userId: session.user.id!,
      authorName,
      body: `🔍 ${own?.name ?? authorName} осматривается: ищет болото, ловушки и ямы. Мастер может раскрыть замеченные объекты кликом по клетке.`,
    },
  })
  await revalidateTable(tableId)
  return { ok: true, message: "Осмотр объявлен. Мастер теперь может раскрыть скрытые объекты кликом по клетке." }
}

/** Мастер кликом по объекту показывает или скрывает его для героев (после их осмотра). */
export async function toggleTerrainReveal(
  tableId: string,
  x: number,
  y: number,
): Promise<{ ok: boolean; message: string; revealed: boolean }> {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) return { ok: false, message: "Стол не найден", revealed: false }
  const safeX = Math.round(Number(x))
  const safeY = Math.round(Number(y))
  if (!Number.isInteger(safeX) || !Number.isInteger(safeY) || safeX < 0 || safeY < 0 || safeX >= table.cols || safeY >= table.rows) {
    return { ok: false, message: "Клетка вне карты", revealed: false }
  }
  if (table.inspectionRound !== table.round) {
    return { ok: false, message: "Сначала герой должен нажать «🔍 Осмотреться» в этом раунде.", revealed: false }
  }
  const terrain = parseTerrain(table.terrain)
  const key = cellKey(safeX, safeY)
  const kind = terrain[key]
  if (!kind || !isHiddenTerrain(kind)) {
    return { ok: false, message: "В этой клетке нет скрытого объекта (болото, ловушка или яма).", revealed: false }
  }
  const revealed = new Set(parseRevealedCells(table.revealedCells))
  const isNowVisible = !revealed.has(key)
  if (isNowVisible) revealed.add(key)
  else revealed.delete(key)
  await prisma.gameTable.update({ where: { id: tableId }, data: { revealedCells: Array.from(revealed) } })
  await revalidateTable(tableId)
  return {
    ok: true,
    revealed: isNowVisible,
    message: isNowVisible
      ? `${TERRAIN_INFO[kind].title} в кл. ${safeX + 1}:${safeY + 1} показан героям.`
      : `${TERRAIN_INFO[kind].title} в кл. ${safeX + 1}:${safeY + 1} снова скрыт от героев.`,
  }
}

/** Мастер раскрывает или скрывает все скрытые объекты сразу (после осмотра героев). */
export async function setAllTerrainRevealed(
  tableId: string = TABLE_ID,
  revealedAll: boolean,
): Promise<{ ok: boolean; message: string }> {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) return { ok: false, message: "Стол не найден" }
  if (revealedAll && table.inspectionRound !== table.round) {
    return { ok: false, message: "Сначала герой должен нажать «🔍 Осмотреться» в этом раунде." }
  }
  const terrain = parseTerrain(table.terrain)
  const keys = revealedAll
    ? Object.entries(terrain)
        .filter(([, kind]) => isHiddenTerrain(kind))
        .map(([key]) => key)
    : []
  await prisma.gameTable.update({ where: { id: tableId }, data: { revealedCells: keys } })
  await revalidateTable(tableId)
  return {
    ok: true,
    message: revealedAll ? `Показаны все скрытые объекты (${keys.length}).` : "Все скрытые объекты снова спрятаны.",
  }
}

/** Очистить элементы стола одного типа одним кликом. */
export async function clearTableElements(
  tableId: string,
  kind: "heroes" | "enemies" | "marks" | "trails" | "messages" | "spawn-hero" | "spawn-enemy" | "spawns",
) {
  await requireSAdmin()
  switch (kind) {
    case "heroes":
      await prisma.gameToken.deleteMany({ where: { tableId, isEnemy: false } })
      break
    case "enemies":
      await prisma.gameToken.deleteMany({ where: { tableId, isEnemy: true } })
      break
    case "marks":
      await prisma.gameMapMark.deleteMany({ where: { tableId } })
      break
    case "trails":
      await prisma.gameToken.updateMany({ where: { tableId }, data: { trail: [] } })
      break
    case "messages":
      await prisma.tableMessage.deleteMany({ where: { tableId } })
      break
    case "spawn-hero":
    case "spawn-enemy":
      await prisma.gameSpawnPoint.deleteMany({ where: { tableId, kind: kind === "spawn-hero" ? "hero" : "enemy" } })
      break
    case "spawns":
      await prisma.gameSpawnPoint.deleteMany({ where: { tableId } })
      break
  }
  await revalidateTable()
}

/** Сбросить стол к базовым размерам 21×16, клетка 48px, масштаб 1×. */
export async function resetTableLayout(tableId: string) {
  await requireSAdmin()
  await prisma.gameTable.update({ where: { id: tableId }, data: DEFAULT_TABLE_LAYOUT })
  await revalidateTable()
}

/** Мастер ставит или убирает точку спавна героев / врагов на клетке. */
export async function toggleSpawnPoint(tableId: string, kind: SpawnKind, x: number, y: number) {
  await requireSAdmin()
  if (!VALID_SPAWN.has(kind)) throw new Error("Неизвестный тип точки спавна")
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const safeX = Math.round(Number(x))
  const safeY = Math.round(Number(y))
  if (!Number.isInteger(safeX) || !Number.isInteger(safeY) || safeX < 0 || safeY < 0 || safeX >= table.cols || safeY >= table.rows) {
    return
  }
  const existing = await prisma.gameSpawnPoint.findUnique({
    where: { tableId_kind_x_y: { tableId, kind, x: safeX, y: safeY } },
  })
  if (existing) {
    await prisma.gameSpawnPoint.delete({ where: { id: existing.id } })
  } else {
    const count = await prisma.gameSpawnPoint.count({ where: { tableId, kind } })
    if (count >= 40) return
    await prisma.gameSpawnPoint.create({ data: { tableId, kind, x: safeX, y: safeY } })
  }
  await revalidateTable()
}

export async function loadCampaign(tableId: string, campaignId: string, random = false) {
  await requireSAdmin()
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { characters: { where: { isEnemy: false }, orderBy: { name: "asc" } } },
  })
  if (!campaign) throw new Error("Кампания не найдена")

  await prisma.gameTable.update({ where: { id: tableId }, data: { campaignId: campaign.id } })
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")

  const existing = await prisma.gameToken.findMany({
    where: { tableId, characterId: { not: null } },
    select: { characterId: true },
  })
  const known = new Set(existing.map((token) => token.characterId))

  let index = existing.length
  for (const character of campaign.characters) {
    if (known.has(character.id)) continue
    const cell = await placementCell(table, "hero", { random })
    if (!cell.ok) break
    await prisma.gameToken.create({
      data: {
        tableId,
        characterId: character.id,
        name: character.name,
        avatarUrl: character.avatarUrl,
        color: COLORS[index % COLORS.length],
        x: cell.x,
        y: cell.y,
        speed: character.speed > 0 ? character.speed : 30,
      },
    })
    index += 1
  }

  await revalidateTable()
}

/** Выставляет героя на выбранную мастером клетку, случайно или на точку спавна. */
export async function addHeroToken(
  tableId: string,
  characterId: string,
  options: PlacementOptions = {},
): Promise<{ ok: boolean; message: string }> {
  await requireSAdmin()
  const [table, character, count, existing] = await Promise.all([
    prisma.gameTable.findUnique({ where: { id: tableId } }),
    prisma.character.findFirst({ where: { id: characterId, isEnemy: false } }),
    prisma.gameToken.count({ where: { tableId } }),
    prisma.gameToken.findUnique({ where: { tableId_characterId: { tableId, characterId } } }),
  ])
  if (!table) return { ok: false, message: "Стол не найден" }
  if (!character) return { ok: false, message: "Герой не найден" }

  const cell = await placementCell(table, "hero", { ...options, excludeTokenId: existing?.id })
  if (!cell.ok) return { ok: false, message: cell.message }
  await prisma.gameToken.upsert({
    where: { tableId_characterId: { tableId, characterId } },
    update: {
      x: cell.x,
      y: cell.y,
      speed: character.speed > 0 ? character.speed : 30,
      avatarUrl: character.avatarUrl,
    },
    create: {
      tableId,
      characterId,
      name: character.name,
      avatarUrl: character.avatarUrl,
      color: COLORS[count % COLORS.length],
      x: cell.x,
      y: cell.y,
      speed: character.speed > 0 ? character.speed : 30,
    },
  })
  await revalidateTable()
  return { ok: true, message: `${character.name}: клетка ${cell.x + 1}:${cell.y + 1}.` }
}

/** Выставляет врага из каталога на выбранную клетку, случайно или на точку спавна. */
export async function addEnemyToken(
  tableId: string,
  characterId: string,
  options: PlacementOptions = {},
): Promise<{ ok: boolean; message: string }> {
  await requireSAdmin()
  const [table, enemy, existing] = await Promise.all([
    prisma.gameTable.findUnique({ where: { id: tableId } }),
    prisma.character.findFirst({ where: { id: characterId, isEnemy: true } }),
    prisma.gameToken.findUnique({ where: { tableId_characterId: { tableId, characterId } } }),
  ])
  if (!table) return { ok: false, message: "Стол не найден" }
  if (!enemy) return { ok: false, message: "Враг не найден" }

  const cell = await placementCell(table, "enemy", { ...options, excludeTokenId: existing?.id })
  if (!cell.ok) return { ok: false, message: cell.message }
  if (existing) {
    await prisma.gameToken.update({
      where: { id: existing.id },
      data: { isEnemy: true, name: enemy.name, x: cell.x, y: cell.y, speed: enemy.speed > 0 ? enemy.speed : 30 },
    })
  } else {
    await prisma.gameToken.create({
      data: {
        tableId,
        characterId,
        name: enemy.name,
        color: "rose",
        x: cell.x,
        y: cell.y,
        speed: enemy.speed > 0 ? enemy.speed : 30,
        isEnemy: true,
      },
    })
  }
  await revalidateTable()
  return { ok: true, message: `${enemy.name}: клетка ${cell.x + 1}:${cell.y + 1}.` }
}

/** Мастер раскрывает характеристики врага: 0 / 5 / 20 / 50 / 70 / 95%. */
export async function setEnemyReveal(tokenId: string, level: number) {
  await requireSAdmin()
  const safeLevel = Math.min(MAX_REVEAL, Math.max(0, Math.round(Number(level) || 0)))
  if (!VALID_REVEAL.has(safeLevel)) throw new Error("Недоступный процент раскрытия")
  await prisma.gameToken.update({
    where: { id: tokenId },
    data: { revealLevel: safeLevel },
  })
  await revalidateTable()
}

/** Мастер меняет текущие хиты врага прямо с карты. */
export async function setEnemyHp(tokenId: string, hp: number) {
  await requireSAdmin()
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: true },
  })
  if (!token?.isEnemy || !token.character) throw new Error("Враг не найден")
  const safeHp = clamp(hp, 0, Math.max(token.character.maxHp, 9999))
  await prisma.character.update({ where: { id: token.character.id }, data: { hp: safeHp } })
  await revalidateTable()
}

export async function removeToken(tokenId: string) {
  await requireSAdmin()
  await prisma.gameToken.delete({ where: { id: tokenId } })
  await revalidateTable()
}

type MoveResult = {
  ok: boolean
  message: string
  trapDamage?: number
  traps?: number
}

async function performMove(
  tokenId: string,
  targetX: number,
  targetY: number,
  allowAnyTurn = false,
): Promise<MoveResult> {
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: true },
  })
  if (!token) return { ok: false, message: "Токен не найден" }
  const table = await prisma.gameTable.findUnique({ where: { id: token.tableId } })
  if (!table) return { ok: false, message: "Стол не найден" }

  if (!allowAnyTurn) {
    const turnBlock = await checkActiveTurn(table.id, table.turnIndex, token.id)
    if (turnBlock) return { ok: false, message: turnBlock }
  }

  const x = clamp(targetX, 0, table.cols - 1)
  const y = clamp(targetY, 0, table.rows - 1)
  const terrain = parseTerrain(table.terrain)
  const others = await prisma.gameToken.findMany({
    where: { tableId: table.id, id: { not: token.id } },
    select: { x: true, y: true },
  })
  const occupied = new Set(others.map((item) => cellKey(item.x, item.y)))
  const route = findPath({ x: token.x, y: token.y }, { x, y }, table.cols, table.rows, terrain, occupied)
  if (!route) {
    return { ok: false, message: `${token.name}: пути нет — клетка закрыта, яма или занята.` }
  }

  const cells = route.path.length
  const cost = route.cost
  const speed = token.speed > 0 ? token.speed : 30
  const budget = speed * (token.dashUsed ? 2 : 1)
  const remaining = budget - token.movedFeet
  const maxBudget = speed * 2
  const newUsed = token.movedFeet + cost
  const trail = [...parseTrail(token.trail), ...route.path].slice(-200)

  const trapNote = route.traps > 0 ? ` Ловушки: ${route.traps}, урон ${route.trapDamage} ед.` : ""
  const applyTrap = async () => {
    if (route.trapDamage > 0 && token.character) {
      await prisma.character.update({
        where: { id: token.character.id },
        data: { hp: Math.max(0, token.character.hp - route.trapDamage) },
      })
    }
  }

  if (cost <= remaining) {
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { x, y, movedFeet: newUsed, trail },
    })
    await applyTrap()
    await revalidateTable()
    return {
      ok: true,
      message: `${token.name}: ${cells} кл. (${cost} фт). Осталось ${budget - newUsed} фт.${trapNote}`,
      trapDamage: route.trapDamage,
      traps: route.traps,
    }
  }

  if (!token.dashUsed && newUsed <= maxBudget) {
    if (token.actionUsed) {
      return {
        ok: false,
        message: `${token.name}: нужно ${cost} фт, а осталось ${remaining} фт. Рывок недоступен — действие уже потрачено.`,
      }
    }
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { x, y, movedFeet: newUsed, dashUsed: true, actionUsed: true, trail },
    })
    await applyTrap()
    await revalidateTable()
    return {
      ok: true,
      message: `${token.name}: ${cells} кл. (${cost} фт). Пришлось использовать рывок — действие потрачено, осталось ${maxBudget - newUsed} фт.${trapNote}`,
      trapDamage: route.trapDamage,
      traps: route.traps,
    }
  }

  return {
    ok: false,
    message: `${token.name}: ${cells} кл. — это ${cost} фт. Доступно ${remaining} фт (максимум за ход ${maxBudget} фт с рывком).`,
  }
}

/** Проверяет, разрешён ли игроку ход в текущей очереди инициативы. */
async function checkActiveTurn(tableId: string, turnIndex: number, tokenId: string): Promise<string | null> {
  const tokens = await prisma.gameToken.findMany({
    where: { tableId },
    select: { id: true, initiative: true, isEnemy: true, name: true },
  })
  if (tokens.length === 0) return null
  // Очередь включается, как только брошена инициатива или мастер явно сдвинул ход.
  if (!tokens.some((token) => token.initiative !== 0) && turnIndex === 0) return null
  const order = sortTurnTokens(tokens).map((token) => token.id)
  const activeId = order[modulo(turnIndex, order.length)]
  if (!activeId || activeId === tokenId) return null
  const active = tokens.find((token) => token.id === activeId)
  return `Сейчас ход: ${active?.name ?? "другой участник"}. Дождитесь своей очереди или попросите мастера передать ход.`
}

export async function moveToken(tokenId: string, targetX: number, targetY: number): Promise<MoveResult> {
  await requireSAdmin()
  return performMove(tokenId, targetX, targetY, true)
}

/** Игрок двигает только токен своего персонажа. */
export async function moveOwnToken(tokenId: string, targetX: number, targetY: number): Promise<MoveResult> {
  const session = await auth()
  if (!session?.user?.id || !canOpenTablePlay(session.user)) {
    throw new Error("Нет доступа к движению на столе")
  }
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: { select: { userId: true, isEnemy: true } } },
  })
  if (!token || token.isEnemy || !token.character || token.character.userId !== session.user.id) {
    return { ok: false, message: "Вы можете двигать только своего героя" }
  }
  return performMove(tokenId, targetX, targetY, false)
}

export async function toggleDash(tokenId: string): Promise<MoveResult> {
  const session = await auth()
  if (!session?.user) return { ok: false, message: "Не авторизован" }
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: { select: { userId: true, isEnemy: true } } },
  })
  if (!token) return { ok: false, message: "Токен не найден" }

  const isMaster = session.user.role === "sadmin"
  const isOwnHero =
    canOpenTablePlay(session.user) &&
    !token.isEnemy &&
    !!token.character &&
    token.character.userId === session.user.id
  if (!isMaster && !isOwnHero) return { ok: false, message: "Нет доступа к этому токену" }
  if (!isMaster) {
    const table = await prisma.gameTable.findUnique({
      where: { id: token.tableId },
      select: { turnIndex: true },
    })
    const turnBlock = table ? await checkActiveTurn(token.tableId, table.turnIndex, token.id) : null
    if (turnBlock) return { ok: false, message: turnBlock }
  }

  if (!token.dashUsed) {
    if (token.actionUsed) {
      return { ok: false, message: "Действие уже потрачено — рывок недоступен" }
    }
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { dashUsed: true, actionUsed: true },
    })
    await revalidateTable()
    return { ok: true, message: `${token.name} объявляет рывок.` }
  }

  const speed = token.speed > 0 ? token.speed : 30
  await prisma.gameToken.update({
    where: { id: token.id },
    data: { dashUsed: false, actionUsed: false, movedFeet: Math.min(token.movedFeet, speed) },
  })
  await revalidateTable()
  return { ok: true, message: `${token.name} больше не рывком.` }
}

export async function resetTurn(tableId: string = TABLE_ID) {
  await requireSAdmin()
  await prisma.gameToken.updateMany({
    where: { tableId },
    data: { movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false, trail: [] },
  })
  await revalidateTable(tableId)
}

/** Задаёт итог инициативы токену (бросок d20 + бонус персонажа либо вручную мастером). */
export async function setTokenInitiative(tokenId: string, initiative: number) {
  const session = await requireTableViewer()
  const token = await prisma.gameToken.findUnique({ where: { id: tokenId } })
  if (!token) throw new Error("Токен не найден")
  if (session.user.role !== "sadmin") {
    const character = await prisma.character.findUnique({
      where: { id: token.characterId ?? "" },
      select: { userId: true },
    })
    if (!character || character.userId !== session.user.id || token.isEnemy) {
      throw new Error("Инициативу врагов и чужих героев ставит мастер")
    }
  }
  const value = clamp(initiative, -99, 99)
  await prisma.gameToken.update({ where: { id: tokenId }, data: { initiative: value } })
  await revalidateTable(token.tableId)
}

/** Бросает инициативу d20 + бонус всем токенам, строит очередь и публикует итог в чат. */
export async function rollAllInitiative(tableId: string = TABLE_ID) {
  await requireSAdmin()
  const tokens = await prisma.gameToken.findMany({
    where: { tableId },
    orderBy: { createdAt: "asc" },
    include: { character: true },
  })
  if (tokens.length === 0) return { ok: false, message: "На столе нет героев и врагов" }

  const results: { name: string; roll: number; bonus: number; total: number }[] = []
  for (const token of tokens) {
    const bonus = token.character?.initiative ?? 0
    const die = rollDiceExpression("1d20")
    const roll = die?.terms[0].values[0] ?? 1
    const total = roll + bonus
    await prisma.gameToken.update({ where: { id: token.id }, data: { initiative: clamp(total, -99, 99) } })
    results.push({ name: token.name, roll, bonus, total })
  }
  await prisma.gameToken.updateMany({
    where: { tableId },
    data: { movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false, trail: [] },
  })
  await prisma.gameTable.update({ where: { id: tableId }, data: { turnIndex: 0, round: 1 } })

  const session = await auth()
  await prisma.tableMessage.create({
    data: {
      tableId,
      userId: session?.user?.id ?? "",
      authorName: session?.user?.name || session?.user?.schoolNick || "Мастер",
      body: `🎲 Инициатива (d20 + бонус):\n${results
        .map((item) => `${item.name}: ${item.total} [d20 ${item.roll}${item.bonus >= 0 ? " + " : " "}${item.bonus}]`)
        .join("\n")}`,
    },
  })
  await revalidateTable(tableId)
  return { ok: true, message: `Инициатива брошена: ${results.length} участников. Очередь хода обновлена.` }
}

async function setTurnIndex(tableId: string, nextIndex: number, nextRound: number, resetAll = false) {
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const order = sortTurnTokens(
    await prisma.gameToken.findMany({
      where: { tableId },
      select: { id: true, initiative: true, isEnemy: true, name: true },
    }),
  ).map((token) => token.id)
  if (order.length === 0) return
  const index = modulo(nextIndex, order.length)
  if (resetAll) {
    // Новый раунд: сбрасываем движение и все дорожки, включая врагов.
    await prisma.gameToken.updateMany({
      where: { tableId },
      data: { movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false, trail: [] },
    })
  } else {
    // Дорожки героев живут до следующего хода; дорожки врагов — до следующего раунда.
    await prisma.gameToken.updateMany({
      where: { tableId, isEnemy: false },
      data: { trail: [] },
    })
    await resetTokenTurn(order[index])
  }
  await prisma.gameTable.update({ where: { id: tableId }, data: { turnIndex: index, round: Math.max(1, nextRound) } })
  await revalidateTable(tableId)
}

/** Передать ход следующему по инициативе; на последнем участнике начинается новый раунд. */
export async function nextTurn(tableId: string = TABLE_ID) {
  const session = await requireTableViewer()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId }, select: { turnIndex: true, round: true } })
  if (!table) throw new Error("Стол не найден")
  const order = sortTurnTokens(
    await prisma.gameToken.findMany({
      where: { tableId },
      select: { id: true, initiative: true, isEnemy: true, name: true },
    }),
  )
  if (order.length === 0) return
  const index = modulo(table.turnIndex, order.length)
  const active = order[index]
  const isMaster = session.user?.role === "sadmin"
  if (!isMaster) {
    const token = await prisma.gameToken.findUnique({ where: { id: active.id }, include: { character: true } })
    if (!token || token.isEnemy || token.character?.userId !== session.user?.id) {
      throw new Error("Передать ход может только активный участник или мастер")
    }
  }
  const newRound = index + 1 >= order.length
  await setTurnIndex(tableId, index + 1, newRound ? table.round + 1 : table.round, newRound)
}

export async function prevTurn(tableId: string = TABLE_ID) {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId }, select: { turnIndex: true, round: true } })
  if (!table) throw new Error("Стол не найден")
  const order = sortTurnTokens(
    await prisma.gameToken.findMany({
      where: { tableId },
      select: { id: true, initiative: true, isEnemy: true, name: true },
    }),
  )
  if (order.length === 0) return
  const index = modulo(table.turnIndex, order.length)
  await setTurnIndex(tableId, index - 1, index === 0 ? Math.max(1, table.round - 1) : table.round, false)
}

/** Мастер вручную выбирает, чей ход сейчас. */
export async function setTurnToken(tableId: string, tokenId: string) {
  await requireSAdmin()
  const order = sortTurnTokens(
    await prisma.gameToken.findMany({
      where: { tableId },
      select: { id: true, initiative: true, isEnemy: true, name: true },
    }),
  ).map((token) => token.id)
  const index = order.indexOf(tokenId)
  if (index < 0) return
  const table = await prisma.gameTable.findUnique({ where: { id: tableId }, select: { round: true } })
  await setTurnIndex(tableId, index, table?.round ?? 1, false)
}

/** Отметка «действие/бонусное действие потрачено» для активного токена. */
export async function toggleActionUsed(tokenId: string, field: "actionUsed" | "bonusUsed" = "actionUsed") {
  const session = await requireTableViewer()
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: { select: { userId: true } } },
  })
  if (!token) return
  const isMaster = session.user?.role === "sadmin"
  const isOwn = !token.isEnemy && !!token.character && token.character.userId === session.user?.id
  if (!isMaster && !isOwn) return
  if (!isMaster) {
    const table = await prisma.gameTable.findUnique({
      where: { id: token.tableId },
      select: { turnIndex: true },
    })
    const turnBlock = table ? await checkActiveTurn(token.tableId, table.turnIndex, token.id) : null
    if (turnBlock) return
  }
  await prisma.gameToken.update({ where: { id: tokenId }, data: { [field]: !token[field] } })
  await revalidateTable(token.tableId)
}

/** Бросок кубика в чат из подменю (инициатива, атака, урон, проверка). */
export async function rollDice(
  tableId: string = TABLE_ID,
  expression: string = "1d20",
  label: string = "",
): Promise<{ ok: boolean; message: string; total: number }> {
  const session = await requireTableViewer()
  const line = formatDiceLine(expression, label, session.user.name || session.user.schoolNick || "Герой")
  if (!line) return { ok: false, message: "Неверное выражение кубиков (пример: 2d6+3)", total: 0 }
  await prisma.tableMessage.create({
    data: {
      tableId,
      userId: session.user.id!,
      authorName: session.user.name || session.user.schoolNick || "Герой",
      body: line,
    },
  })
  await revalidateTable(tableId)
  const total = Number(/= (-?\d+)/.exec(line)?.[1] ?? 0)
  return { ok: true, message: line, total }
}

export async function listMessages(tableId: string) {
  await requireTableViewer()
  const messages = await prisma.tableMessage.findMany({
    where: { tableId },
    orderBy: { createdAt: "asc" },
    take: MESSAGE_HISTORY,
    select: { id: true, authorName: true, body: true, createdAt: true },
  })
  return messages.map((message) => ({
    id: message.id,
    authorName: message.authorName,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
  }))
}

export async function sendMessage(tableId: string, formData: FormData) {
  const session = await requireTableViewer()
  const body = String(formData.get("body") || "").trim()
  if (!body) return
  if (body.length > 1000) throw new Error("Сообщение слишком длинное")

  await prisma.tableMessage.create({
    data: {
      tableId,
      userId: session.user.id!,
      authorName: session.user.name || session.user.schoolNick || "Герой",
      body: applyDiceToMessage(body).slice(0, 1500),
    },
  })
  await revalidateTable(tableId)
}

/** Отметка на карте: доступна мастеру и игроку `test`. */
export async function addMapMark(tableId: string, formData: FormData) {
  const session = await requireTableViewer()
  const x = clamp(Number(formData.get("x")), 0, 79)
  const y = clamp(Number(formData.get("y")), 0, 59)
  const icon = String(formData.get("icon") || "📍").trim().slice(0, 8) || "📍"
  const note = String(formData.get("note") || "").trim().slice(0, 200)
  await prisma.gameMapMark.create({
    data: {
      tableId,
      userId: session.user.id!,
      authorName: session.user.name || session.user.schoolNick || "Герой",
      x,
      y,
      icon,
      note,
    },
  })
  await revalidateTable()
}

/** Удалить отметку может её автор или мастер. */
export async function removeMapMark(markId: string) {
  const session = await requireTableViewer()
  const mark = await prisma.gameMapMark.findUnique({ where: { id: markId } })
  if (!mark) return
  if (mark.userId !== session.user.id && session.user.role !== "sadmin") {
    throw new Error("Можно удалять только свои отметки")
  }
  await prisma.gameMapMark.delete({ where: { id: markId } })
  await revalidateTable()
}

/** Краткий список врагов каталога для выставления на стол. */
export async function listEnemyCatalog() {
  await requireSAdmin()
  const enemies = await prisma.character.findMany({
    where: { isEnemy: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      race: true,
      class: true,
      level: true,
      enemyKind: true,
      hp: true,
      maxHp: true,
      ac: true,
      speed: true,
    },
  })
  return enemies
}

/** Живой список ожидания для страницы вида стола: обновляется без перезагрузки. */
export async function getTableWaitlist() {
  const now = new Date()
  const [heroes, members] = await Promise.all([
    prisma.character.findMany({
      where: { isEnemy: false, campaign: { status: "approved" } },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, name: true, class: true, level: true, avatarUrl: true },
    }),
    prisma.user.count({ where: { role: { not: "pending" } } }),
  ])
  return {
    heroes,
    members,
    updatedAt: now.toISOString(),
  }
}
