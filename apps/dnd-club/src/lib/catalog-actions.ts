"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { DEFAULT_ITEM_CATEGORY } from "@/lib/catalog-types"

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

/** Создаёт или обновляет предмет каталога. */
export async function saveCatalogItem(formData: FormData) {
  await requireSAdmin()

  const id = readString(formData, "id", 64)
  const name = readString(formData, "name", 120)
  if (!name) throw new Error("Укажите название предмета")

  const category = readString(formData, "category", 60) || DEFAULT_ITEM_CATEGORY
  const weight = clampNumber(formData.get("weight"), 0, 9999)
  const description = readString(formData, "description", 2000)

  try {
    if (id) {
      await prisma.catalogItem.update({
        where: { id },
        data: { name, category, weight, description },
      })
    } else {
      await prisma.catalogItem.create({
        data: { name, category, weight, description },
      })
    }
  } catch (error) {
    describeError(error)
  }

  revalidateCatalog()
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

/** Создаёт или обновляет заклинание каталога. */
export async function saveCatalogSpell(formData: FormData) {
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

  try {
    if (id) {
      await prisma.catalogSpell.update({
        where: { id },
        data: { name, level, school, description, url },
      })
    } else {
      await prisma.catalogSpell.create({
        data: { name, level, school, description, url },
      })
    }
  } catch (error) {
    describeError(error)
  }

  revalidateCatalog()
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
