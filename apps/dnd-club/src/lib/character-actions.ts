"use server"

import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { saveFile } from "./admin-actions"
import { abilityModifier } from "@/lib/character-utils"
import { normalizeInventory } from "@/lib/inventory"
import { normalizeSpellEntries } from "@/lib/dnd-spells"
import { normalizeAbilities } from "@/lib/character-abilities"
import { normalizeRaceBonuses } from "@/lib/character-derivation"

function parseInventoryField(formData: FormData) {
  const raw = formData.get("inventory")
  if (typeof raw !== "string" || !raw.trim()) return []
  try {
    return normalizeInventory(JSON.parse(raw))
  } catch {
    return []
  }
}

function parseSpellEntriesField(formData: FormData) {
  const raw = formData.get("spellEntries")
  if (typeof raw !== "string" || !raw.trim()) return []
  try {
    return normalizeSpellEntries(JSON.parse(raw))
  } catch {
    return []
  }
}

function parseCharacterAbilitiesField(formData: FormData) {
  const raw = formData.get("characterAbilities")
  if (typeof raw !== "string" || !raw.trim()) {
    // Старые герои без поля сохраняют уже имеющиеся умения.
    return null
  }
  try {
    return normalizeAbilities(JSON.parse(raw))
  } catch {
    return []
  }
}

function parseRaceBonusesField(formData: FormData) {
  const raw = formData.get("raceBonuses")
  if (typeof raw !== "string" || !raw.trim()) return null
  try {
    return normalizeRaceBonuses(JSON.parse(raw))
  } catch {
    return normalizeRaceBonuses({})
  }
}

async function handleAvatar(formData: FormData): Promise<string> {
  const avatarFile = formData.get("avatar") as File | null
  if (!avatarFile || avatarFile.size === 0) return ""
  return await saveFile(avatarFile)
}

export async function createCharacter(slug: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Не авторизован")
  if (session.user.role === "pending") throw new Error("Только для подтверждённых участников")

  const campaign = await prisma.campaign.findUnique({ where: { slug } })
  if (!campaign) throw new Error("Кампания не найдена")

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  if (
    campaign.kind === "oneshot" &&
    campaign.status !== "approved" &&
    !isAdmin &&
    campaign.createdById !== session.user.id
  ) {
    throw new Error("Вылазка ещё не одобрена")
  }

  const count = await prisma.character.count({
    where: { userId: session.user.id, campaignId: campaign.id },
  })
  if (count >= 3) throw new Error("Не более 3 персонажей на аккаунт в одной кампании")

  const getNum = (name: string, def = 0, min?: number, max?: number) => {
    const raw = formData.get(name)
    const parsed = Number(raw)
    let value = raw === null || String(raw).trim() === "" || !Number.isFinite(parsed) ? def : parsed
    if (min !== undefined) value = Math.max(min, value)
    if (max !== undefined) value = Math.min(max, value)
    return value
  }
  const getStr = (name: string, def = "") => (formData.get(name) as string) || def

  const str = getNum("str", 10, 1, 30)
  const dex = getNum("dex", 10, 1, 30)
  const con = getNum("con", 10, 1, 30)
  const int = getNum("int", 10, 1, 30)
  const wis = getNum("wis", 10, 1, 30)
  const cha = getNum("cha", 10, 1, 30)

  const stats = { str, dex, con, int, wis, cha }

  const savingThrowsRaw = formData.get("savingThrows") as string || "{}"
  const skillsRaw = formData.get("skills") as string || "{}"
  const attacksRaw = formData.get("attacks") as string || "[]"
  const spellsRaw = formData.get("spells") as string || "{}"

  const sheet = {
    savingThrows: JSON.parse(savingThrowsRaw),
    skills: JSON.parse(skillsRaw),
    attacks: JSON.parse(attacksRaw),
    spells: JSON.parse(spellsRaw),
    spellEntries: parseSpellEntriesField(formData) as unknown as Prisma.InputJsonValue,
    characterAbilities: (parseCharacterAbilitiesField(formData) ?? []) as unknown as Prisma.InputJsonValue,
    subclass: getStr("subclass"),
    featuresAndTraits: getStr("featuresAndTraits"),
    personalityTraits: getStr("personalityTraits"),
    ideals: getStr("ideals"),
    bonds: getStr("bonds"),
    flaws: getStr("flaws"),
    spellcastingAbility: getStr("spellcastingAbility"),
    spellSaveDc: getNum("spellSaveDc", 0, 0),
    spellAttackBonus: getStr("spellAttackBonus"),
    spellAuto: formData.has("spellAuto") ? formData.get("spellAuto") === "on" : true,
    acAuto: formData.has("acAuto") ? formData.get("acAuto") === "on" : true,
    concentration: formData.get("concentration") === "on",
    spellSlotUses: formData.has("spellSlotUses") ? JSON.parse(formData.get("spellSlotUses") as string) : [],
    deathSaveSuccesses: getNum("deathSaveSuccesses", 0, 0, 2),
    deathSaveFailures: getNum("deathSaveFailures", 0, 0, 2),
    passivePerception: getNum("passivePerception", 10 + abilityModifier(wis)),
    raceBonuses: (parseRaceBonusesField(formData) ?? normalizeRaceBonuses({})) as unknown as Prisma.InputJsonValue,
  }

  const avatarUrl = await handleAvatar(formData)

  await prisma.character.create({
    data: {
      userId: session.user.id,
      campaignId: campaign.id,
      name: getStr("name"),
      race: getStr("race"),
      class: getStr("class"),
      level: getNum("level", 1, 1),
      background: getStr("background"),
      alignment: getStr("alignment"),
      experiencePoints: getNum("experiencePoints", 0, 0),
      avatarUrl,
      hp: getNum("hp", 10, 0),
      maxHp: getNum("maxHp", 10, 1),
      tempHp: getNum("tempHp", 0, 0),
      ac: getNum("ac", 10, 1),
      initiative: getNum("initiative"),
      speed: getNum("speed", 30, 0),
      proficiencyBonus: getNum("proficiencyBonus", 2, 1),
      inspiration: formData.get("inspiration") === "on",
      hasBonusAction: formData.get("hasBonusAction") === "on",
      hitDice: getStr("hitDice", "d10"),
      hitDiceTotal: getNum("hitDiceTotal", 1, 1),
      stats,
      sheet,
      equipment: getStr("equipment"),
      gold: getNum("gold", 0, 0),
      inventory: parseInventoryField(formData) as unknown as Prisma.InputJsonValue,
      notes: getStr("notes"),
      backstory: getStr("backstory"),
    },
  })

  revalidatePath(`/${slug}`)
}

export async function updateCharacter(characterId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Не авторизован")

  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true },
  })
  if (!character) throw new Error("Персонаж не найден")

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  const isOwner = character.userId === session.user.id
  if (!isAdmin && !isOwner) throw new Error("Нет доступа")

  const getNum = (name: string, def = 0, min?: number, max?: number) => {
    const raw = formData.get(name)
    const parsed = Number(raw)
    let value = raw === null || String(raw).trim() === "" || !Number.isFinite(parsed) ? def : parsed
    if (min !== undefined) value = Math.max(min, value)
    if (max !== undefined) value = Math.min(max, value)
    return value
  }
  const getStr = (name: string, def = "") => (formData.get(name) as string) || def

  const str = getNum("str", 10, 1, 30)
  const dex = getNum("dex", 10, 1, 30)
  const con = getNum("con", 10, 1, 30)
  const int = getNum("int", 10, 1, 30)
  const wis = getNum("wis", 10, 1, 30)
  const cha = getNum("cha", 10, 1, 30)

  const stats = { str, dex, con, int, wis, cha }

  const savingThrowsRaw = formData.get("savingThrows") as string || "{}"
  const skillsRaw = formData.get("skills") as string || "{}"
  const attacksRaw = formData.get("attacks") as string || "[]"
  const spellsRaw = formData.get("spells") as string || "{}"

  const sheet = {
    savingThrows: JSON.parse(savingThrowsRaw),
    skills: JSON.parse(skillsRaw),
    attacks: JSON.parse(attacksRaw),
    spells: JSON.parse(spellsRaw),
    spellEntries: (formData.has("spellEntries")
      ? parseSpellEntriesField(formData)
      : normalizeSpellEntries((character.sheet as unknown as Record<string, unknown> | null)?.spellEntries)) as unknown as Prisma.InputJsonValue,
    characterAbilities: (parseCharacterAbilitiesField(formData) ??
      normalizeAbilities((character.sheet as unknown as Record<string, unknown> | null)?.characterAbilities)) as unknown as Prisma.InputJsonValue,
    subclass: getStr("subclass"),
    featuresAndTraits: getStr("featuresAndTraits"),
    personalityTraits: getStr("personalityTraits"),
    ideals: getStr("ideals"),
    bonds: getStr("bonds"),
    flaws: getStr("flaws"),
    spellcastingAbility: getStr("spellcastingAbility"),
    spellSaveDc: getNum("spellSaveDc", 0, 0),
    spellAttackBonus: getStr("spellAttackBonus"),
    spellAuto: formData.has("spellAuto") ? formData.get("spellAuto") === "on" : true,
    acAuto: formData.has("acAuto") ? formData.get("acAuto") === "on" : true,
    concentration: formData.get("concentration") === "on",
    spellSlotUses: formData.has("spellSlotUses") ? JSON.parse(formData.get("spellSlotUses") as string) : [],
    deathSaveSuccesses: getNum("deathSaveSuccesses", 0, 0, 2),
    deathSaveFailures: getNum("deathSaveFailures", 0, 0, 2),
    passivePerception: getNum("passivePerception", 10 + abilityModifier(wis)),
    raceBonuses: (parseRaceBonusesField(formData) ??
      normalizeRaceBonuses(((character.sheet as Record<string, unknown> | null) ?? {}).raceBonuses)) as unknown as Prisma.InputJsonValue,
  }

  const avatarUrl = await handleAvatar(formData)

  const prevStats = (character.stats || {}) as Record<string, number>
  const prevSheet = (character.sheet || {}) as Record<string, unknown>
  const statsChanged = (["str", "dex", "con", "int", "wis", "cha"] as const).some(
    (key) => Number(prevStats[key] ?? 10) !== stats[key]
  )
  const sheetChanged = JSON.stringify(prevSheet) !== JSON.stringify(sheet)
  const characteristicsChanged = statsChanged || sheetChanged

  await prisma.character.update({
    where: { id: characterId },
    data: {
      name: getStr("name"),
      race: getStr("race"),
      class: getStr("class"),
      level: getNum("level", 1, 1),
      background: getStr("background"),
      alignment: getStr("alignment"),
      experiencePoints: getNum("experiencePoints", 0, 0),
      ...(avatarUrl ? { avatarUrl } : {}),
      hp: getNum("hp", 10, 0),
      maxHp: getNum("maxHp", 10, 1),
      tempHp: getNum("tempHp", 0, 0),
      ac: getNum("ac", 10, 1),
      initiative: getNum("initiative"),
      speed: getNum("speed", 30, 0),
      proficiencyBonus: getNum("proficiencyBonus", 2, 1),
      inspiration: formData.get("inspiration") === "on",
      ...(formData.has("hasBonusAction") || formData.has("hasBonusActionSet")
        ? { hasBonusAction: formData.get("hasBonusAction") === "on" }
        : {}),
      hitDice: getStr("hitDice", "d10"),
      hitDiceTotal: getNum("hitDiceTotal", 1, 1),
      stats,
      sheet,
      equipment: getStr("equipment"),
      ...(formData.has("gold") ? { gold: getNum("gold", 0, 0) } : {}),
      ...(formData.has("inventory")
        ? { inventory: parseInventoryField(formData) as unknown as Prisma.InputJsonValue }
        : {}),
      notes: getStr("notes"),
      backstory: getStr("backstory"),
      ...(characteristicsChanged ? { statsChangedAt: new Date() } : {}),
    },
  })

  revalidatePath(`/${character.campaign.slug}`)
}

export async function transferCharacter(characterId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id || session?.user?.role !== "sadmin") throw new Error("Только SAdmin")

  const newUserId = formData.get("userId") as string
  if (!newUserId) throw new Error("Выберите пользователя")

  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true },
  })
  if (!character) throw new Error("Персонаж не найден")

  const newUser = await prisma.user.findUnique({ where: { id: newUserId } })
  if (!newUser) throw new Error("Пользователь не найден")

  await prisma.character.update({
    where: { id: characterId },
    data: { userId: newUserId },
  })

  revalidatePath(`/${character.campaign.slug}`)
}

export async function deleteCharacter(characterId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Не авторизован")

  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true },
  })
  if (!character) throw new Error("Персонаж не найден")

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  const isOwner = character.userId === session.user.id
  if (!isAdmin && !isOwner) throw new Error("Нет доступа")

  await prisma.character.delete({ where: { id: characterId } })

  revalidatePath(`/${character.campaign.slug}`)
}
