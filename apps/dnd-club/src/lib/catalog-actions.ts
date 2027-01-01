"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import {
  DEFAULT_ITEM_CATEGORY,
  type CatalogBackground,
  type CatalogClass,
  type CatalogFeature,
  type CatalogSubclass,
} from "@/lib/catalog-types"
import { SKILL_KEYS } from "@/lib/character-utils"

async function requireSAdmin() {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "sadmin") {
    throw new Error("Нет доступа: только для суперадмина")
  }
}

function readString(formData: FormData, key: string, maxLength: number): string {
  const raw = formData.get(key)
  if (typeof raw !== "string") return ""
  return raw.trim().slice(0, maxLength)
}

function clampNumber(raw: FormDataEntryValue | null, min: number, max: number): number {
  const value = Number(raw)
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100))
}

function describeError(error: unknown): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  ) {
    throw new Error("Запись с таким названием уже существует")
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2025"
  ) {
    throw new Error("Запись не найдена — возможно, её уже удалили")
  }
  throw error
}

function revalidateCatalog() {
  revalidatePath("/admin/catalog")
  revalidatePath("/admin")
}

/** Создаёт или обновляет предмет каталога. Возвращает сохранённую запись. */
export async function saveCatalogItem(
  formData: FormData,
): Promise<{ id: string; name: string }> {
  await requireSAdmin()

  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название предмета")

  const category = readString(formData, "category", 60) || DEFAULT_ITEM_CATEGORY
  const weight = clampNumber(formData.get("weight"), 0, 9999)
  const description = readString(formData, "description", 2000)

  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogItem.update({
        where: { id },
        data: { name, category, weight, description },
        select: { id: true, name: true },
      })
    } else {
      saved = await prisma.catalogItem.create({
        data: { name, category, weight, description },
        select: { id: true, name: true },
      })
    }
  } catch (error) {
    describeError(error)
  }

  revalidateCatalog()
  return saved
}

/** Удаляет предмет каталога. */
export async function deleteCatalogItem(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogItem.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}

/** Создаёт или обновляет заклинание каталога. Возвращает сохранённую запись. */
export async function saveCatalogSpell(
  formData: FormData,
): Promise<{ id: string; name: string }> {
  await requireSAdmin()

  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название заклинания")

  const level = Math.round(clampNumber(formData.get("level"), 0, 9))
  const school = readString(formData, "school", 40)
  const description = readString(formData, "description", 2000)
  const url = readString(formData, "url", 500)

  if (url && !/^https?:\/\//i.test(url)) {
    throw new Error("Ссылка должна начинаться с http:// или https://")
  }

  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogSpell.update({
        where: { id },
        data: { name, level, school, description, url },
        select: { id: true, name: true },
      })
    } else {
      saved = await prisma.catalogSpell.create({
        data: { name, level, school, description, url },
        select: { id: true, name: true },
      })
    }
  } catch (error) {
    describeError(error)
  }

  revalidateCatalog()
  return saved
}

/** Удаляет заклинание каталога. */
export async function deleteCatalogSpell(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogSpell.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}


const ALLOWED_EFFECT_STATS = new Set(["","ac","maxHp","hp","speed","initiative","proficiencyBonus","str","dex","con","int","wis","cha"])

/** Создать или обновить умение каталога. Возвращает сохранённую запись. */
export async function saveCatalogAbility(
  formData: FormData,
): Promise<{ id: string; name: string }> {
  await requireSAdmin()

  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название умения")

  const description = readString(formData, "description", 2000)
  const effectStatRaw = readString(formData, "effectStat", 40)
  const effectStat = ALLOWED_EFFECT_STATS.has(effectStatRaw) ? effectStatRaw : ""
  const effectValue = Math.round(clampNumber(formData.get("effectValue"), -999, 999))

  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogAbility.update({
        where: { id },
        data: { name, description, effectStat, effectValue: effectStat ? effectValue : 0 },
        select: { id: true, name: true },
      })
    } else {
      saved = await prisma.catalogAbility.create({
        data: { name, description, effectStat, effectValue: effectStat ? effectValue : 0 },
        select: { id: true, name: true },
      })
    }
  } catch (error) {
    describeError(error)
  }

  revalidateCatalog()
  return saved
}

/** Удалить умение каталога. */
export async function deleteCatalogAbility(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogAbility.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}

const ABILITY_KEYS = new Set(["str", "dex", "con", "int", "wis", "cha"])
const CASTER_KINDS = new Set(["none", "full", "half", "warlock"])
const VALID_SKILLS = new Set(SKILL_KEYS)

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function sanitizeAbilityBonuses(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: Record<string, number> = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!ABILITY_KEYS.has(key)) continue
    const num = Math.round(Number(value))
    if (!Number.isFinite(num) || num === 0) continue
    out[key] = Math.min(10, Math.max(-10, num))
  }
  return out
}

function sanitizeSavingThrows(raw: unknown): string[] {
  return Array.isArray(raw)
    ? Array.from(new Set(raw.filter((v): v is string => typeof v === "string" && ABILITY_KEYS.has(v))))
    : []
}

function sanitizeSkillOptions(raw: unknown): string[] {
  return Array.isArray(raw)
    ? Array.from(new Set(raw.filter((v): v is string => typeof v === "string" && VALID_SKILLS.has(v))))
    : []
}

function sanitizeStartingEquipment(raw: unknown): { name: string; qty: number }[] {
  if (!Array.isArray(raw)) return []
  return raw
    .slice(0, 40)
    .map((entry: unknown) => {
      const row = (entry ?? {}) as Record<string, unknown>
      return {
        name: typeof row.name === "string" ? row.name.trim().slice(0, 120) : "",
        qty: Math.max(1, Math.min(999, Math.floor(Number(row.qty) || 1))),
      }
    })
    .filter((entry) => entry.name)
}

function sanitizeStartingGold(raw: unknown): { dice: number; sides: number; multiplier: number } {
  const row = (raw ?? {}) as Record<string, unknown>
  return {
    dice: Math.max(0, Math.min(20, Math.floor(Number(row.dice) || 0))),
    sides: Math.max(2, Math.min(100, Math.floor(Number(row.sides) || 4))),
    multiplier: Math.max(0, Math.min(1000, Math.floor(Number(row.multiplier) || 0))),
  }
}

/** Создаёт или обновляет расу каталога. */
export async function saveCatalogRace(formData: FormData): Promise<{ id: string; name: string }> {
  await requireSAdmin()
  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название расы")

  const abilityBonuses = sanitizeAbilityBonuses(parseJson(readString(formData, "abilityBonuses", 500), {}))
  const speed = Math.round(clampNumber(formData.get("speed"), 0, 120))
  const size = readString(formData, "size", 40) || "Средний"
  const description = readString(formData, "description", 2000)

  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogRace.update({
        where: { id },
        data: { name, abilityBonuses, speed, size, description },
        select: { id: true, name: true },
      })
    } else {
      saved = await prisma.catalogRace.create({
        data: { name, abilityBonuses, speed, size, description },
        select: { id: true, name: true },
      })
    }
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
  return saved
}

/** Удаляет расу каталога. */
export async function deleteCatalogRace(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogRace.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}

/** Создаёт или обновляет класс каталога. */
export async function saveCatalogClass(formData: FormData): Promise<{ id: string; name: string }> {
  await requireSAdmin()
  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название класса")

  const hitDieRaw = readString(formData, "hitDie", 4).toLowerCase()
  const hitDie = ["d6", "d8", "d10", "d12"].includes(hitDieRaw) ? hitDieRaw : "d8"
  const savingThrows = sanitizeSavingThrows(parseJson(readString(formData, "savingThrows", 100), []))
  const skillOptions = sanitizeSkillOptions(parseJson(readString(formData, "skillOptions", 1000), []))
  const skillCount = Math.round(clampNumber(formData.get("skillCount"), 0, 8))
  const abilityRaw = readString(formData, "spellcastingAbility", 10).toLowerCase()
  const spellcastingAbility = ABILITY_KEYS.has(abilityRaw) ? abilityRaw : ""
  const casterRaw = readString(formData, "casterKind", 20)
  const casterKind: CatalogClass["casterKind"] = CASTER_KINDS.has(casterRaw)
    ? (casterRaw as CatalogClass["casterKind"])
    : "none"
  const startingEquipment = sanitizeStartingEquipment(parseJson(readString(formData, "startingEquipment", 6000), []))
  const startingGold = sanitizeStartingGold(parseJson(readString(formData, "startingGold", 200), {}))
  const description = readString(formData, "description", 2000)

  const data = {
    name, hitDie, savingThrows, skillOptions, skillCount,
    spellcastingAbility, casterKind, startingEquipment, startingGold, description,
  }
  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogClass.update({ where: { id }, data, select: { id: true, name: true } })
    } else {
      saved = await prisma.catalogClass.create({ data, select: { id: true, name: true } })
    }
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
  return saved
}

/** Удаляет класс каталога. */
export async function deleteCatalogClass(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogClass.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}

/** Создаёт или обновляет предыстории каталога. */
export async function saveCatalogBackground(formData: FormData): Promise<{ id: string; name: string }> {
  await requireSAdmin()
  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название предыстории")

  const skillOptions = sanitizeSkillOptions(parseJson(readString(formData, "skillOptions", 1000), []))
  const startingEquipment = sanitizeStartingEquipment(parseJson(readString(formData, "startingEquipment", 6000), []))
  const feature = readString(formData, "feature", 200)
  const description = readString(formData, "description", 2000)
  const data: Omit<CatalogBackground, "id" | "updatedAt"> = {
    name, skillOptions, startingEquipment, feature, description,
  }
  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogBackground.update({ where: { id }, data, select: { id: true, name: true } })
    } else {
      saved = await prisma.catalogBackground.create({ data, select: { id: true, name: true } })
    }
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
  return saved
}

/** Удаляет предыстории каталога. */
export async function deleteCatalogBackground(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogBackground.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}

/** Создаёт или обновляет подкласс каталога. */
export async function saveCatalogSubclass(formData: FormData): Promise<{ id: string; name: string }> {
  await requireSAdmin()
  const id = readString(formData, "id", 64)
  const className = readString(formData, "className", 120)
  const name = readString(formData, "name", 120)
  if (!className || !name) throw new Error("Укажите класс и название подкласса")

  const chosenLevel = Math.round(clampNumber(formData.get("chosenLevel"), 1, 20))
  const description = readString(formData, "description", 2000)
  const data: Omit<CatalogSubclass, "id" | "updatedAt"> = { className, name, chosenLevel, description }
  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogSubclass.update({ where: { id }, data, select: { id: true, name: true } })
    } else {
      saved = await prisma.catalogSubclass.create({ data, select: { id: true, name: true } })
    }
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
  return saved
}

/** Удаляет подкласс каталога. */
export async function deleteCatalogSubclass(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogSubclass.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}

const ALLOWED_FEATURE_STATS = new Set<string>(["", ...Array.from(ALLOWED_EFFECT_STATS)])

/** Создаёт или обновляет умение по уровням. */
export async function saveCatalogFeature(formData: FormData): Promise<{ id: string; name: string }> {
  await requireSAdmin()
  const id = readString(formData, "id", 64)
  const className = readString(formData, "className", 120)
  const subclass = readString(formData, "subclass", 120)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название умения")

  const level = Math.round(clampNumber(formData.get("level"), 1, 20))
  const description = readString(formData, "description", 2000)
  const effectStatRaw = readString(formData, "effectStat", 40)
  const effectStat = ALLOWED_FEATURE_STATS.has(effectStatRaw) ? effectStatRaw : ""
  const effectValue = Math.round(clampNumber(formData.get("effectValue"), -999, 999))
  const data: Omit<CatalogFeature, "id" | "updatedAt"> = {
    className, subclass, name, level, description,
    effectStat, effectValue: effectStat ? effectValue : 0,
  }
  let saved: { id: string; name: string }
  try {
    if (id) {
      saved = await prisma.catalogFeature.update({ where: { id }, data, select: { id: true, name: true } })
    } else {
      saved = await prisma.catalogFeature.create({ data, select: { id: true, name: true } })
    }
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
  return saved
}

/** Удаляет умение по уровням. */
export async function deleteCatalogFeature(id: string) {
  await requireSAdmin()
  try {
    await prisma.catalogFeature.delete({ where: { id } })
  } catch (error) {
    describeError(error)
  }
  revalidateCatalog()
}