import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, Skull } from "lucide-react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { enemyTemplateNames } from "@/lib/enemy-generator"
import EnemyCatalog, { type EnemyCatalogEntry } from "@/components/enemy-catalog"

export const metadata = {
  title: "Бестиарий — d21 Club",
}

export default async function EnemiesPage() {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "sadmin") {
    redirect("/admin")
  }

  const enemies = await prisma.character.findMany({
    where: { isEnemy: true },
    orderBy: { createdAt: "desc" },
  })

  const entries: EnemyCatalogEntry[] = enemies.map((enemy) => {
    const sheet = enemy.sheet && typeof enemy.sheet === "object" ? (enemy.sheet as Record<string, unknown>) : {}
    const rawAttacks = Array.isArray(sheet.attacks) ? sheet.attacks : []
    const stats = enemy.stats && typeof enemy.stats === "object" ? (enemy.stats as Record<string, number>) : {}
    return {
      id: enemy.id,
      name: enemy.name,
      race: enemy.race,
      className: enemy.class,
      level: enemy.level,
      enemyKind: enemy.enemyKind,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      ac: enemy.ac,
      initiative: enemy.initiative,
      speed: enemy.speed,
      stats,
      attacks: rawAttacks
        .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object")
        .map((entry) => ({
          name: typeof entry.name === "string" ? entry.name : "Атака",
          atkBonus: typeof entry.atkBonus === "string" ? entry.atkBonus : "",
          damage: typeof entry.damage === "string" ? entry.damage : "",
          type: typeof entry.type === "string" ? entry.type : "",
        })),
      equipment: enemy.equipment,
      notes: enemy.notes,
      createdAt: enemy.createdAt.toISOString(),
    }
  })

  const templates = enemyTemplateNames().map((item, index) => ({ index, ...item }))

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="container mx-auto px-4 py-8">
        <Link
          href="/table"
          className="mb-6 inline-flex items-center gap-2 text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={20} />
          К столу мастера
        </Link>
        <div className="flex items-center gap-3">
          <Skull className="text-rose-400" size={32} />
          <div>
            <h1 className="text-3xl font-bold">Бестиарий мастера</h1>
            <p className="mt-1 text-sm text-slate-400">
              Отдельный скрытый каталог врагов: случайная генерация по правилам 5e, оружие, характеристики и выставление на стол.
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-4 pb-16">
        <EnemyCatalog enemies={entries} templates={templates} />
      </main>
    </div>
  )
}
