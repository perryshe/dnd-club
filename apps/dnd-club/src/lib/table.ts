import { prisma } from "@/lib/prisma"
import { DEFAULT_TABLE_LAYOUT } from "@/lib/table-types"

export const TABLE_ID = "main"

/** Одна общая доска для стола мастера и вида героя. */
export async function getMainTable() {
  const table = await prisma.gameTable.upsert({
    where: { id: TABLE_ID },
    update: {},
    create: { id: TABLE_ID, ...DEFAULT_TABLE_LAYOUT },
  })
  // Обновляем только нетронутую доску со старым дефолтом 24×16 — раскраска и токены не затрагиваются.
  if (
    table.cols === 24 &&
    table.rows === 16 &&
    table.cellSize === 48 &&
    table.mapScale === 1 &&
    table.mapX === 0 &&
    table.mapY === 0
  ) {
    const [row, tokens, marks] = await Promise.all([
      prisma.gameTable.findUnique({ where: { id: TABLE_ID }, select: { terrain: true } }),
      prisma.gameToken.count({ where: { tableId: TABLE_ID } }),
      prisma.gameMapMark.count({ where: { tableId: TABLE_ID } }),
    ])
    if (tokens === 0 && marks === 0 && Object.keys((row?.terrain as object) ?? {}).length === 0) {
      return prisma.gameTable.update({
        where: { id: TABLE_ID },
        data: { cols: DEFAULT_TABLE_LAYOUT.cols },
      })
    }
  }
  return table
}
