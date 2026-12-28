"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { Prisma } from "@prisma/client"
import { generateEnemyCharacter } from "@/lib/enemy-generator"

const BESTIARY_SLUG = "bestiary"

async function requireSAdmin() {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "sadmin") {
    throw new Error("Каталог врагов доступен только суперадмину")
  }
  return session
}

/** Служебная скрытая кампания для врагов: не показывается в списках кампаний. */
async function getBestiaryCampaign() {
  return prisma.campaign.upsert({
    where: { slug: BESTIARY_SLUG },
    update: {},
    create: {
      name: "Бестиарий мастера",
      slug: BESTIARY_SLUG,
      kind: "bestiary",
      status: "bestiary",
      description: "Скрытый каталог сгенерированных врагов",
    },
  })
}

function toNumber(raw: FormDataEntryValue | null, fallback: number, min: number, max: number) {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, Math.round(parsed)))
}

/** Случайно генерирует 1–6 врагов с оружием, характеристиками и хитами. */
export async function generateEnemies(formData: FormData) {
  const session = await requireSAdmin()
  const count = toNumber(formData.get("count"), 1, 1, 6)
  const templateRaw = formData.get("template")
  const templateIndex = templateRaw !== null && String(templateRaw) !== "" ? Number(templateRaw) : undefined
  const levelRaw = formData.get("level")
  const level = levelRaw !== null && String(levelRaw) !== "" ? Number(levelRaw) : undefined
  const name = String(formData.get("name") || "").trim().slice(0, 120)

  const bestiary = await getBestiaryCampaign()
  const created: { id: string; name: string }[] = []

  for (let i = 0; i < count; i += 1) {
    const enemy = generateEnemyCharacter({
      templateIndex: Number.isFinite(templateIndex) ? templateIndex : undefined,
      level: Number.isFinite(level) ? level : undefined,
      name: count === 1 ? name : "",
    })
    const saved = await prisma.character.create({
      data: {
        userId: session.user.id,
        campaignId: bestiary.id,
        name: enemy.name,
        race: enemy.race,
        class: enemy.className,
        level: enemy.level,
        alignment: enemy.alignment,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        ac: enemy.ac,
        initiative: enemy.initiative,
        speed: enemy.speed,
        proficiencyBonus: enemy.proficiencyBonus,
        hitDice: enemy.hitDice,
        hitDiceTotal: enemy.hitDiceTotal,
        stats: enemy.stats as unknown as Prisma.InputJsonValue,
        sheet: enemy.sheet,
        equipment: enemy.equipment,
        gold: enemy.gold,
        inventory: enemy.inventory as unknown as Prisma.InputJsonValue,
        notes: enemy.notes,
        isEnemy: true,
        enemyKind: enemy.enemyKind,
      },
      select: { id: true, name: true },
    })
    created.push(saved)
  }

  revalidatePath("/admin/enemies")
  revalidatePath("/table")
  return created
}

/** Обновляет параметры врага в каталоге. */
export async function updateEnemy(id: string, formData: FormData) {
  await requireSAdmin()
  const enemy = await prisma.character.findFirst({ where: { id, isEnemy: true } })
  if (!enemy) throw new Error("Враг не найден")

  const name = String(formData.get("name") || "").trim().slice(0, 120) || enemy.name
  const enemyKind = String(formData.get("enemyKind") || "").trim().slice(0, 120)
  const maxHp = toNumber(formData.get("maxHp"), enemy.maxHp, 1, 9999)
  const hp = Math.min(maxHp, toNumber(formData.get("hp"), enemy.hp, 0, 9999))
  const ac = toNumber(formData.get("ac"), enemy.ac, 1, 99)
  const speed = toNumber(formData.get("speed"), enemy.speed, 0, 120)
  const notes = String(formData.get("notes") || "").slice(0, 3000)

  await prisma.character.update({
    where: { id },
    data: { name, enemyKind, hp, maxHp, ac, speed, notes },
  })
  revalidatePath("/admin/enemies")
  revalidatePath("/table")
}

/** Удаляет врага из каталога и со стола. */
export async function deleteEnemy(id: string) {
  await requireSAdmin()
  const enemy = await prisma.character.findFirst({ where: { id, isEnemy: true } })
  if (!enemy) throw new Error("Враг не найден")
  await prisma.gameToken.deleteMany({ where: { characterId: id } })
  await prisma.character.delete({ where: { id } })
  revalidatePath("/admin/enemies")
  revalidatePath("/table")
}
