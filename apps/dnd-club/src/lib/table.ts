import { prisma } from "@/lib/prisma"

export const TABLE_ID = "main"

/** Одна общая доска для тестового стола мастера. */
export async function getMainTable() {
  return prisma.gameTable.upsert({
    where: { id: TABLE_ID },
    update: {},
    create: { id: TABLE_ID },
  })
}
