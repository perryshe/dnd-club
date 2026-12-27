import { prisma } from "@/lib/prisma"
import { STANDARD_ITEMS } from "@/lib/dnd-items"
import { STANDARD_SPELLS } from "@/lib/dnd-spells"
import { DEFAULT_ITEM_CATEGORY, type CatalogItem, type CatalogSpell, type CatalogAbility } from "@/lib/catalog-types"

/**
 * Каталоги вещей и заклинаний живут в базе, чтобы суперадмин мог их править.
 * При первом обращении пустые таблицы наполняются статическими SRD-каталогами.
 */

function staticItems(): CatalogItem[] {
  return STANDARD_ITEMS.map((item, index) => ({
    id: `default-item-${index}`,
    name: item.name,
    category: item.category,
    weight: item.weight,
    description: item.description,
    updatedAt: "",
  }))
}

function staticSpells(): CatalogSpell[] {
  return STANDARD_SPELLS.map((spell, index) => ({
    id: `default-spell-${index}`,
    name: spell.name,
    level: spell.level,
    school: spell.school,
    description: spell.description,
    url: "",
    updatedAt: "",
  }))
}

async function seedItemsIfEmpty() {
  const count = await prisma.catalogItem.count()
  if (count > 0) return
  await prisma.catalogItem.createMany({
    data: STANDARD_ITEMS.map((item) => ({
      name: item.name,
      category: item.category || DEFAULT_ITEM_CATEGORY,
      weight: item.weight,
      description: item.description,
    })),
    skipDuplicates: true,
  })
}

/**
 * Дозаполняет описания у предметов, засеянных до появления SRD-описаний.
 * Пустые описания остаются пустыми, если предмета нет в стандартном каталоге.
 */
async function backfillItemDescriptions() {
  const rows = await prisma.catalogItem.findMany({
    where: { description: "" },
    select: { id: true, name: true },
  })
  if (rows.length === 0) return

  const descriptions = new Map<string, string>(
    STANDARD_ITEMS.map((item) => [item.name, item.description]),
  )
  const updates = rows
    .map((row) => ({ id: row.id, description: descriptions.get(row.name) }))
    .filter((row): row is { id: string; description: string } => !!row.description)

  if (updates.length === 0) return
  await Promise.all(
    updates.map((row) =>
      prisma.catalogItem.update({
        where: { id: row.id },
        data: { description: row.description },
      }),
    ),
  )
}

async function seedSpellsIfEmpty() {
  const count = await prisma.catalogSpell.count()
  if (count > 0) return
  await prisma.catalogSpell.createMany({
    data: STANDARD_SPELLS.map((spell) => ({
      name: spell.name,
      level: spell.level,
      school: spell.school,
      description: spell.description,
      url: "",
    })),
    skipDuplicates: true,
  })
}

/** Все предметы каталога. При недоступной БД отдаёт статический список. */
export async function getCatalogItems(): Promise<CatalogItem[]> {
  try {
    await seedItemsIfEmpty()
    await backfillItemDescriptions()
    const rows = await prisma.catalogItem.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      weight: row.weight,
      description: row.description,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог предметов, использую статический", error)
    return staticItems()
  }
}

/** Все заклинания каталога. При недоступной БД отдаёт статический список. */
export async function getCatalogSpells(): Promise<CatalogSpell[]> {
  try {
    await seedSpellsIfEmpty()
    const rows = await prisma.catalogSpell.findMany({
      orderBy: [{ level: "asc" }, { name: "asc" }],
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      level: row.level,
      school: row.school,
      description: row.description,
      url: row.url,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог заклинаний, использую статический", error)
    return staticSpells()
  }
}

const STANDARD_ABILITIES: Omit<CatalogAbility, "id" | "updatedAt">[] = [
  { name: "Второе дыхание", description: "Бонусным действием восстанавливаете 1d10 + уровень хитов (1 раз/отдых).", effectStat: "", effectValue: 0 },
  { name: "Бдительность", description: "+5 к инициативе, нельзя быть застигнутым врасплох, пока вы в сознании.", effectStat: "initiative", effectValue: 5 },
  { name: "Крепкий", description: "Максимум хитов увеличивается на уровень (и +1 за каждый следующий уровень).", effectStat: "maxHp", effectValue: 1 },
  { name: "Увеличение характеристик", description: "+1 к выбранной характеристике (примените эффект вручную к нужной характеристике).", effectStat: "", effectValue: 0 },
  { name: "Мастер доспехов (лёгкий)", description: "+1 к КД при ношении лёгкого доспеха.", effectStat: "ac", effectValue: 1 },
  { name: "Мастер доспехов (средний)", description: "+1 к КД при ношении среднего доспеха.", effectStat: "ac", effectValue: 1 },
  { name: "Мобильный", description: "Скорость увеличивается на 10 футов.", effectStat: "speed", effectValue: 10 },
  { name: "Стойкий", description: "+1 к Телосложению (примените к ТЕЛ и при необходимости пересчитайте HP).", effectStat: "con", effectValue: 1 },
]

function staticAbilities(): CatalogAbility[] {
  return STANDARD_ABILITIES.map((a, index) => ({
    id: `default-ability-${index}`,
    ...a,
    updatedAt: "",
  }))
}

async function seedAbilitiesIfEmpty() {
  const count = await prisma.catalogAbility.count()
  if (count > 0) return
  await prisma.catalogAbility.createMany({
    data: STANDARD_ABILITIES.map((a) => ({
      name: a.name,
      description: a.description,
      effectStat: a.effectStat,
      effectValue: a.effectValue,
    })),
    skipDuplicates: true,
  })
}

/** Каталог умений. При недоступности БД отдаёт базовый список. */
export async function getCatalogAbilities(): Promise<CatalogAbility[]> {
  try {
    await seedAbilitiesIfEmpty()
    const rows = await prisma.catalogAbility.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      effectStat: row.effectStat,
      effectValue: row.effectValue,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог умений, использую базовый", error)
    return staticAbilities()
  }
}
