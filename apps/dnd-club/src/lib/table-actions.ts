"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { saveFile } from "@/lib/admin-actions"
import { revalidatePath } from "next/cache"
import type { Character } from "@prisma/client"
import { canOpenTablePlay, isTestUser } from "@/lib/table-access"
import { cellKey, findPath, parseTerrain, parseTrail } from "@/lib/table-pathfinding"
import type {
  EnemyInfo,
  MarkData,
  MessageData,
  TableData,
  TerrainKind,
  TerrainMap,
  TokenData,
  TokenTrailPoint,
} from "@/lib/table-types"

const COLORS = ["amber", "cyan", "emerald", "rose", "violet", "orange", "lime", "sky"]
const MAX_REVEAL = 95
const VALID_REVEAL = new Set([0, 5, 20, 50, 70, 95])
const VALID_TERRAIN = new Set<TerrainKind>(["wall", "difficult", "trap", "pit"])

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

function revalidateTable() {
  revalidatePath("/table")
  revalidatePath("/table/play")
  revalidatePath("/admin/enemies")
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
  return {
    id: character.id,
    name: character.name,
    race: character.race,
    className: character.class,
    level: character.level,
    hp: character.hp,
    maxHp: character.maxHp,
    ac: character.ac,
    speed: character.speed,
    initiative: character.initiative,
    stats: asRecord(character.stats) as Record<string, number>,
    sheet: {
      attacks: rawAttacks
        .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object")
        .map((entry) => ({
          name: typeof entry.name === "string" ? entry.name : "Атака",
          atkBonus: typeof entry.atkBonus === "string" ? entry.atkBonus : "",
          damage: typeof entry.damage === "string" ? entry.damage : "",
          type: typeof entry.type === "string" ? entry.type : "",
        })),
      savingThrows: asRecord(sheet.savingThrows) as Record<string, boolean>,
      skills: asRecord(sheet.skills) as Record<string, boolean>,
      spellcastingAbility: typeof sheet.spellcastingAbility === "string" ? sheet.spellcastingAbility : "",
      spellSaveDc: typeof sheet.spellSaveDc === "number" ? sheet.spellSaveDc : 0,
      spellAttackBonus: typeof sheet.spellAttackBonus === "string" ? sheet.spellAttackBonus : "",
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

async function loadState(tableId: string, forMaster: boolean) {
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const [tokenRows, marks, messages] = await Promise.all([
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
      take: 200,
    }),
  ])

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
    terrain: parseTerrain(table.terrain),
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
      note: token.note,
      isEnemy: token.isEnemy,
      revealLevel: token.revealLevel,
      trail: parseTrail(token.trail),
      enemy: enemy ? (forMaster ? enemy : maskEnemyForPlayer(enemy, token.revealLevel)) : null,
    }
  })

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

/** Состояние стола для героя (враги скрыты согласно проценту раскрытия). */
export async function getPlayTableState(tableId: string) {
  await requireTableViewer()
  return loadState(tableId, false)
}

async function firstFreeCell(tableId: string, cols: number, rows: number, index: number, terrain: TerrainMap) {
  const tokens = await prisma.gameToken.findMany({
    where: { tableId },
    select: { x: true, y: true },
  })
  const occupied = new Set(tokens.map((token) => cellKey(token.x, token.y)))
  const total = Math.max(1, cols * rows)
  const start = index % total
  for (let offset = 0; offset < total; offset += 1) {
    const cell = (start + offset) % total
    const x = cell % cols
    const y = Math.floor(cell / cols)
    const key = cellKey(x, y)
    if (!occupied.has(key) && terrain[key] !== "wall" && terrain[key] !== "pit") return { x, y }
  }
  return { x: index % cols, y: Math.min(rows - 1, Math.floor(index / cols)) }
}

export async function saveTableMap(tableId: string, formData: FormData) {
  await requireSAdmin()
  const file = formData.get("map") as File | null
  if (!file || !file.size) throw new Error("Выберите изображение карты")
  const url = await saveFile(file)
  await prisma.gameTable.update({ where: { id: tableId }, data: { mapUrl: url } })
  revalidateTable()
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
  revalidateTable()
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
  for (const update of updates) {
    const x = Math.round(Number(update.x))
    const y = Math.round(Number(update.y))
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= table.cols || y >= table.rows) {
      continue
    }
    const key = cellKey(x, y)
    if (update.terrain === null) delete terrain[key]
    else if (VALID_TERRAIN.has(update.terrain)) terrain[key] = update.terrain
  }
  await prisma.gameTable.update({ where: { id: tableId }, data: { terrain } })
  revalidateTable()
}

/** Очистить всю раскраску клеток. */
export async function clearTableTerrain(tableId: string) {
  await requireSAdmin()
  await prisma.gameTable.update({ where: { id: tableId }, data: { terrain: {} } })
  revalidateTable()
}

export async function loadCampaign(tableId: string, campaignId: string) {
  await requireSAdmin()
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { characters: { where: { isEnemy: false }, orderBy: { name: "asc" } } },
  })
  if (!campaign) throw new Error("Кампания не найдена")

  await prisma.gameTable.update({ where: { id: tableId }, data: { campaignId: campaign.id } })
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const terrain = parseTerrain(table.terrain)

  const existing = await prisma.gameToken.findMany({
    where: { tableId, characterId: { not: null } },
    select: { characterId: true },
  })
  const known = new Set(existing.map((token) => token.characterId))

  let index = existing.length
  for (const character of campaign.characters) {
    if (known.has(character.id)) continue
    const cell = await firstFreeCell(tableId, table.cols, table.rows, index, terrain)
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

  revalidateTable()
}

export async function addHeroToken(tableId: string, characterId: string) {
  await requireSAdmin()
  const [table, character, count] = await Promise.all([
    prisma.gameTable.findUnique({ where: { id: tableId } }),
    prisma.character.findFirst({ where: { id: characterId, isEnemy: false } }),
    prisma.gameToken.count({ where: { tableId } }),
  ])
  if (!table) throw new Error("Стол не найден")
  if (!character) throw new Error("Герой не найден")

  const terrain = parseTerrain(table.terrain)
  const cell = await firstFreeCell(tableId, table.cols, table.rows, count, terrain)
  await prisma.gameToken.upsert({
    where: { tableId_characterId: { tableId, characterId } },
    update: { speed: character.speed > 0 ? character.speed : 30, avatarUrl: character.avatarUrl },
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
  revalidateTable()
}

/** Выставляет врага из каталога на стол мастера. */
export async function addEnemyToken(tableId: string, characterId: string) {
  await requireSAdmin()
  const [table, enemy, count] = await Promise.all([
    prisma.gameTable.findUnique({ where: { id: tableId } }),
    prisma.character.findFirst({ where: { id: characterId, isEnemy: true } }),
    prisma.gameToken.count({ where: { tableId } }),
  ])
  if (!table) throw new Error("Стол не найден")
  if (!enemy) throw new Error("Враг не найден")

  const terrain = parseTerrain(table.terrain)
  const cell = await firstFreeCell(tableId, table.cols, table.rows, count, terrain)
  const existing = await prisma.gameToken.findUnique({
    where: { tableId_characterId: { tableId, characterId } },
  })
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
  revalidateTable()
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
  revalidateTable()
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
  revalidateTable()
}

export async function removeToken(tokenId: string) {
  await requireSAdmin()
  await prisma.gameToken.delete({ where: { id: tokenId } })
  revalidateTable()
}

type MoveResult = {
  ok: boolean
  message: string
  trapDamage?: number
  traps?: number
}

async function performMove(tokenId: string, targetX: number, targetY: number): Promise<MoveResult> {
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: true },
  })
  if (!token) return { ok: false, message: "Токен не найден" }
  const table = await prisma.gameTable.findUnique({ where: { id: token.tableId } })
  if (!table) return { ok: false, message: "Стол не найден" }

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
    revalidateTable()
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
    revalidateTable()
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

export async function moveToken(tokenId: string, targetX: number, targetY: number): Promise<MoveResult> {
  await requireSAdmin()
  return performMove(tokenId, targetX, targetY)
}

/** Игрок двигает только токен своего персонажа. */
export async function moveOwnToken(tokenId: string, targetX: number, targetY: number): Promise<MoveResult> {
  const session = await auth()
  if (!session?.user?.id || !isTestUser(session.user)) {
    throw new Error("Нет доступа к движению на столе")
  }
  const token = await prisma.gameToken.findUnique({
    where: { id: tokenId },
    include: { character: { select: { userId: true, isEnemy: true } } },
  })
  if (!token || token.isEnemy || !token.character || token.character.userId !== session.user.id) {
    return { ok: false, message: "Вы можете двигать только своего героя" }
  }
  return performMove(tokenId, targetX, targetY)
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
    isTestUser(session.user) &&
    !token.isEnemy &&
    !!token.character &&
    token.character.userId === session.user.id
  if (!isMaster && !isOwnHero) return { ok: false, message: "Нет доступа к этому токену" }

  if (!token.dashUsed) {
    if (token.actionUsed) {
      return { ok: false, message: "Действие уже потрачено — рывок недоступен" }
    }
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { dashUsed: true, actionUsed: true },
    })
    revalidateTable()
    return { ok: true, message: `${token.name} объявляет рывок.` }
  }

  const speed = token.speed > 0 ? token.speed : 30
  await prisma.gameToken.update({
    where: { id: token.id },
    data: { dashUsed: false, actionUsed: false, movedFeet: Math.min(token.movedFeet, speed) },
  })
  revalidateTable()
  return { ok: true, message: `${token.name} больше не рывком.` }
}

export async function resetTurn(tableId: string) {
  await requireSAdmin()
  await prisma.gameToken.updateMany({
    where: { tableId },
    data: { movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false, trail: [] },
  })
  revalidateTable()
}

export async function listMessages(tableId: string) {
  await requireTableViewer()
  const messages = await prisma.tableMessage.findMany({
    where: { tableId },
    orderBy: { createdAt: "asc" },
    take: 200,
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
      body,
    },
  })
  revalidateTable()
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
  revalidateTable()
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
  revalidateTable()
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
