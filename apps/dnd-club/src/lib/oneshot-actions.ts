"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { saveFile } from "@/lib/admin-actions"
import { Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

const RESERVED = new Set([
  "dead-band",
  "shards",
  "admin",
  "api",
  "profile",
  "guide",
  "login",
  "register",
  "oneshots",
  "oneshot",
  "table",
  "uploads",
  "images",
  "favicon",
  "_next",
])

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .split("")
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  return base || "shot"
}

async function uniqueSlug(name: string): Promise<string> {
  const base = `shot-${slugify(name)}`
  let candidate = RESERVED.has(base) ? `${base}-shot` : base
  let n = 2
  while (await prisma.campaign.findUnique({ where: { slug: candidate } })) {
    candidate = `${base}-${n}`
    n += 1
  }
  return candidate
}

async function requireRegistered() {
  const session = await auth()
  if (!session?.user?.id || session.user.role === "pending") {
    throw new Error("Только для подтверждённых участников")
  }
  return session
}

async function requireAdmin() {
  const session = await auth()
  if (session?.user?.role !== "admin" && session?.user?.role !== "sadmin") {
    throw new Error("Только для администратора")
  }
  return session
}

/** Заявка на вылазку. Появляется в списке сразу, но играть можно после одобрения. */
export async function requestOneShot(formData: FormData) {
  const session = await requireRegistered()
  const name = ((formData.get("name") as string) || "").trim()
  const description = ((formData.get("description") as string) || "").trim()

  if (name.length < 2) throw new Error("Название слишком короткое")
  if (name.length > 80) throw new Error("Название слишком длинное")

  const slug = await uniqueSlug(name)
  const campaign = await prisma.campaign.create({
    data: {
      name,
      slug,
      kind: "oneshot",
      status: "pending",
      description: description.slice(0, 1000),
      createdById: session.user.id,
    },
  })

  revalidatePath("/")
  revalidatePath("/admin")
  redirect(`/${campaign.slug}`)
}

export async function approveOneShot(campaignId: string) {
  await requireAdmin()
  await prisma.campaign.update({ where: { id: campaignId }, data: { status: "approved" } })
  revalidatePath("/")
  revalidatePath("/admin")
}

export async function rejectOneShot(campaignId: string) {
  await requireAdmin()
  await prisma.campaign.update({ where: { id: campaignId }, data: { status: "rejected" } })
  revalidatePath("/")
  revalidatePath("/admin")
}

export async function deleteOneShot(campaignId: string) {
  const session = await requireAdmin()
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } })
  if (!campaign) throw new Error("Вылазка не найдена")
  if (campaign.kind !== "oneshot") throw new Error("Это не вылазка")
  await prisma.campaign.delete({ where: { id: campaignId } })
  revalidatePath("/")
  revalidatePath("/admin")
}

/**
 * Редактирование информации о вылазке: название, описание, картинка.
 * Доступно админам и автору заявки.
 */
export async function updateOneShot(campaignId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Не авторизован")

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } })
  if (!campaign || campaign.kind !== "oneshot") throw new Error("Вылазка не найдена")

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  const isAuthor = session.user.id === campaign.createdById
  if (!isAdmin && !isAuthor) throw new Error("Нет доступа")

  const name = ((formData.get("name") as string) || "").trim()
  if (name.length < 2) throw new Error("Название слишком короткое")
  if (name.length > 80) throw new Error("Название слишком длинное")

  const description = ((formData.get("description") as string) || "").trim().slice(0, 1000)

  let imageUrl = campaign.imageUrl
  const file = formData.get("image")
  if (file instanceof File && file.size > 0) {
    imageUrl = await saveFile(file)
  }

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: { name, description, imageUrl },
  })

  revalidatePath("/")
  revalidatePath(`/${campaign.slug}`)
  revalidatePath("/admin")
}

/**
 * Передача управления вылазкой другому участнику.
 * Доступно только супер-администратору: он может назначить нового автора.
 */
export async function transferOneShot(campaignId: string, formData: FormData) {
  const session = await auth()
  if (session?.user?.role !== "sadmin") throw new Error("Только для супер-администратора")

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } })
  if (!campaign || campaign.kind !== "oneshot") throw new Error("Вылазка не найдена")

  const targetId = ((formData.get("userId") as string) || "").trim()
  if (!targetId) throw new Error("Выберите участника")

  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, role: true },
  })
  if (!target) throw new Error("Участник не найден")
  if (target.role === "pending") throw new Error("Участник ещё не подтверждён")

  if (target.id !== campaign.createdById) {
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { createdById: target.id },
    })
  }

  revalidatePath("/")
  revalidatePath(`/${campaign.slug}`)
  revalidatePath("/admin")
}

/**
 * Копирование героя в другую кампанию (обычную или вылазку).
 * Это отдельное действие, исходный герой остаётся на месте.
 */
export async function copyCharacterToCampaign(characterId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Не авторизован")

  const targetId = formData.get("targetCampaignId") as string
  if (!targetId) throw new Error("Выберите кампанию")

  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true },
  })
  if (!character) throw new Error("Персонаж не найден")

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  if (!isAdmin && character.userId !== session.user.id) throw new Error("Нет доступа")

  const target = await prisma.campaign.findUnique({ where: { id: targetId } })
  if (!target) throw new Error("Кампания не найдена")
  if (target.id === character.campaignId) throw new Error("Выберите другую кампанию")
  if (target.kind === "oneshot" && target.status !== "approved") {
    throw new Error("Вылазка ещё не одобрена")
  }
  if (target.kind === "campaign" && target.status !== "approved") {
    throw new Error("Кампания недоступна")
  }

  const count = await prisma.character.count({
    where: { userId: character.userId, campaignId: target.id },
  })
  if (count >= 3) throw new Error("В этой кампании уже 3 персонажа")

  await prisma.character.create({
    data: {
      userId: character.userId,
      campaignId: target.id,
      name: character.name,
      race: character.race,
      class: character.class,
      level: character.level,
      background: character.background,
      alignment: character.alignment,
      experiencePoints: character.experiencePoints,
      avatarUrl: character.avatarUrl,
      hp: character.hp,
      maxHp: character.maxHp,
      tempHp: character.tempHp,
      ac: character.ac,
      initiative: character.initiative,
      speed: character.speed,
      proficiencyBonus: character.proficiencyBonus,
      inspiration: character.inspiration,
      hitDice: character.hitDice,
      hitDiceTotal: character.hitDiceTotal,
      stats: character.stats as Prisma.InputJsonValue,
      sheet: character.sheet as Prisma.InputJsonValue,
      equipment: character.equipment,
      gold: character.gold,
      inventory: character.inventory as Prisma.InputJsonValue,
      notes: character.notes,
      backstory: character.backstory,
    },
  })

  revalidatePath(`/${character.campaign.slug}`)
  revalidatePath(`/${target.slug}`)
}
