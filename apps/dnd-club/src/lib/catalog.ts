import { prisma } from "@/lib/prisma"
import { STANDARD_ITEMS } from "@/lib/dnd-items"
import { STANDARD_SPELLS } from "@/lib/dnd-spells"
import { DEFAULT_ITEM_CATEGORY, type CatalogItem, type CatalogSpell } from "@/lib/catalog-types"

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
    description: "",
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
      description: "",
    })),
    skipDuplicates: true,
  })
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
    const rows = await prisma.catalogItem.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      weight: row.weight,
      description: row.description,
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
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог заклинаний, использую статический", error)
    return staticSpells()
  }
}
