// Идемпотентный сид первого ваншота. Запускается при деплое после `prisma db push`.
// Обычный сид (`prisma/seed.ts`) деплой не запускает, поэтому это отдельный скрипт.
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const slug = "shot-daria"
  const existing = await prisma.campaign.findUnique({ where: { slug } })
  if (existing) {
    console.log(`One-shot already exists: ${slug}`)
    return
  }

  const author = await prisma.user.findFirst({
    where: {
      OR: [{ email: "dashalav00@gmail.com" }, { schoolNick: "dahliaam" }],
    },
    select: { id: true, name: true },
  })

  await prisma.campaign.create({
    data: {
      name: "Первый ваншот",
      slug,
      kind: "oneshot",
      status: "approved",
      description:
        "Короткая кампания на один вечер. Первый ваншот клуба: сюда можно добавлять героев по тем же правилам, что и в обычные кампании.",
      createdById: author?.id ?? null,
    },
  })

  console.log(`One-shot created: ${slug}${author ? ` (author: ${author.name})` : " (no author)"}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
