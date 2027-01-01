import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, BookOpen } from "lucide-react"
import { auth } from "@/lib/auth"
import { getCatalogAbilities, getCatalogClasses, getCatalogExtras, getCatalogItems, getCatalogRaces, getCatalogSpells } from "@/lib/catalog"
import CatalogAdmin from "@/components/catalog-admin"

export default async function CatalogAdminPage() {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "sadmin") {
    redirect("/admin")
  }

  const [items, spells, abilities, races, classes] = await Promise.all([
    getCatalogItems(),
    getCatalogSpells(),
    getCatalogAbilities(),
    getCatalogRaces(),
    getCatalogClasses(),
  ])
  const extras = await getCatalogExtras()

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="container mx-auto px-4 py-8">
        <Link
          href="/admin"
          className="mb-6 inline-flex items-center gap-2 text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={20} />
          В админ-панель
        </Link>
        <div className="flex items-center gap-3">
          <BookOpen className="text-amber-400" size={32} />
          <div>
            <h1 className="text-3xl font-bold">Каталоги D&amp;D</h1>
            <p className="mt-1 text-sm text-slate-400">
              Расы, классы, вещи, заклинания и навыки D&amp;D 5e, из которых игроки выбирают в листах героев.
              Изменения сразу попадают в каталог.
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-4 pb-16">
        <section className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
          <CatalogAdmin items={items} spells={spells} abilities={abilities} races={races} classes={classes} {...extras} />
        </section>
        <p className="mt-4 text-xs text-slate-500">
          Совет: у заклинания можно указать ссылку на полное описание — она появится
          в свитке каталога и в листе героя.
        </p>
      </main>
    </div>
  )
}
