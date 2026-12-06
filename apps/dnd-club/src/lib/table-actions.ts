"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { saveFile } from "@/lib/admin-actions"
import { revalidatePath } from "next/cache"

const COLORS = ["amber", "cyan", "emerald", "rose", "violet", "orange", "lime", "sky"]

async function requireSAdmin() {
  const session = await auth()
  if (!session?.user || session.user.role !== "sadmin") {
    throw new Error("Стол доступен только супер-администратору")
  }
  return session
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function toInt(value: FormDataEntryValue | null, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

async function firstFreeCell(tableId: string, cols: number, rows: number, index: number) {
  const tokens = await prisma.gameToken.findMany({
    where: { tableId },
    select: { x: true, y: true },
  })
  const occupied = new Set(tokens.map((token) => `${token.x}:${token.y}`))
  const start = index % Math.max(1, cols * rows)
  for (let offset = 0; offset < cols * rows; offset++) {
    const cell = (start + offset) % (cols * rows)
    const x = cell % cols
    const y = Math.floor(cell / cols)
    if (!occupied.has(`${x}:${y}`)) return { x, y }
  }
  return { x: index % cols, y: Math.min(rows - 1, Math.floor(index / cols)) }
}

export async function saveTableMap(tableId: string, formData: FormData) {
  await requireSAdmin()
  const file = formData.get("map") as File | null
  if (!file || !file.size) throw new Error("Выберите изображение карты")
  const url = await saveFile(file)
  await prisma.gameTable.update({ where: { id: tableId }, data: { mapUrl: url } })
  revalidatePath("/table")
}

export async function saveTableSettings(tableId: string, formData: FormData) {
  await requireSAdmin()
  const table = await prisma.gameTable.findUnique({ where: { id: tableId } })
  if (!table) throw new Error("Стол не найден")
  const cols = clamp(toInt(formData.get("cols"), table.cols), 4, 80)
  const rows = clamp(toInt(formData.get("rows"), table.rows), 4, 60)
  await prisma.gameTable.update({
    where: { id: tableId },
    data: {
      cols,
      rows,
      mapScale: Math.min(4, Math.max(0.25, toInt(formData.get("mapScale"), table.mapScale))),
      mapX: clamp(toInt(formData.get("mapX"), table.mapX), -2000, 2000),
      mapY: clamp(toInt(formData.get("mapY"), table.mapY), -2000, 2000),
      cellSize: clamp(toInt(formData.get("cellSize"), table.cellSize), 24, 96),
    },
  })
  revalidatePath("/table")
}

export async function loadCampaign(tableId: string, campaignId: string) {
  await requireSAdmin()
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { characters: { orderBy: { name: "asc" } } },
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
    const cell = await firstFreeCell(tableId, table.cols, table.rows, index)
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

  revalidatePath("/table")
}

export async function addHeroToken(tableId: string, characterId: string) {
  await requireSAdmin()
  const [table, character, count] = await Promise.all([
    prisma.gameTable.findUnique({ where: { id: tableId } }),
    prisma.character.findUnique({ where: { id: characterId } }),
    prisma.gameToken.count({ where: { tableId } }),
  ])
  if (!table) throw new Error("Стол не найден")
  if (!character) throw new Error("Герой не найден")

  const cell = await firstFreeCell(tableId, table.cols, table.rows, count)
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
  revalidatePath("/table")
}

export async function removeToken(tokenId: string) {
  await requireSAdmin()
  await prisma.gameToken.delete({ where: { id: tokenId } })
  revalidatePath("/table")
}

type MoveResult = { ok: boolean; message: string }

export async function moveToken(tokenId: string, targetX: number, targetY: number): Promise<MoveResult> {
  await requireSAdmin()
  const token = await prisma.gameToken.findUnique({ where: { id: tokenId } })
  if (!token) return { ok: false, message: "Токен не найден" }
  const table = await prisma.gameTable.findUnique({ where: { id: token.tableId } })
  if (!table) return { ok: false, message: "Стол не найден" }

  const x = clamp(targetX, 0, table.cols - 1)
  const y = clamp(targetY, 0, table.rows - 1)
  const cells = Math.max(Math.abs(x - token.x), Math.abs(y - token.y))
  if (cells === 0) return { ok: false, message: "Герой уже стоит в этой клетке" }

  const speed = token.speed > 0 ? token.speed : 30
  const cost = cells * 5
  const budget = speed * (token.dashUsed ? 2 : 1)
  const remaining = budget - token.movedFeet
  const maxBudget = speed * 2
  const newUsed = token.movedFeet + cost

  if (cost <= remaining) {
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { x, y, movedFeet: newUsed },
    })
    revalidatePath("/table")
    return {
      ok: true,
      message: `${token.name}: ${cells} кл. (${cost} фт). Осталось ${budget - newUsed} фт.`,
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
      data: { x, y, movedFeet: newUsed, dashUsed: true, actionUsed: true },
    })
    revalidatePath("/table")
    return {
      ok: true,
      message: `${token.name}: ${cells} кл. (${cost} фт). Пришлось использовать рывок — действие потрачено, осталось ${maxBudget - newUsed} фт.`,
    }
  }

  return {
    ok: false,
    message: `${token.name}: ${cells} кл. — это ${cost} фт. Доступно ${remaining} фт (максимум за ход ${maxBudget} фт с рывком).`,
  }
}

export async function toggleDash(tokenId: string): Promise<MoveResult> {
  await requireSAdmin()
  const token = await prisma.gameToken.findUnique({ where: { id: tokenId } })
  if (!token) return { ok: false, message: "Токен не найден" }

  if (!token.dashUsed) {
    if (token.actionUsed) {
      return { ok: false, message: "Действие уже потрачено — рывок недоступен" }
    }
    await prisma.gameToken.update({
      where: { id: token.id },
      data: { dashUsed: true, actionUsed: true },
    })
    revalidatePath("/table")
    return { ok: true, message: `${token.name} объявляет рывок.` }
  }

  const speed = token.speed > 0 ? token.speed : 30
  await prisma.gameToken.update({
    where: { id: token.id },
    data: { dashUsed: false, actionUsed: false, movedFeet: Math.min(token.movedFeet, speed) },
  })
  revalidatePath("/table")
  return { ok: true, message: `${token.name} больше не рывком.` }
}

export async function resetTurn(tableId: string) {
  await requireSAdmin()
  await prisma.gameToken.updateMany({
    where: { tableId },
    data: { movedFeet: 0, dashUsed: false, actionUsed: false, bonusUsed: false },
  })
  revalidatePath("/table")
}

export async function listMessages(tableId: string) {
  await requireSAdmin()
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
  const session = await requireSAdmin()
  const body = String(formData.get("body") || "").trim()
  if (!body) return
  if (body.length > 1000) throw new Error("Сообщение слишком длинное")

  await prisma.tableMessage.create({
    data: {
      tableId,
      userId: session.user.id!,
      authorName: session.user.name || "Мастер",
      body,
    },
  })
  revalidatePath("/table")
}
