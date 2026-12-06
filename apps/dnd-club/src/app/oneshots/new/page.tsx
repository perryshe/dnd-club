import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ScrollText } from "lucide-react"
import { requestOneShot } from "@/lib/oneshot-actions"

export default async function NewOneShotPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  if (session.user.role === "pending") redirect("/")

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="container mx-auto px-4 py-8">
        <Link href="/" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition">
          <ArrowLeft size={20} />
          На главную
        </Link>
        <div className="flex items-center gap-3">
          <ScrollText className="text-amber-400" size={30} />
          <div>
            <h1 className="text-3xl font-bold">Новая вылазка</h1>
            <p className="text-slate-400 mt-1">
              Короткая кампания на один вечер. Заявка уйдёт админу на одобрение.
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 pb-16">
        <form action={requestOneShot} className="max-w-xl space-y-5 rounded-xl border border-slate-700 bg-slate-800 p-6">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium text-slate-300">
              Название
            </label>
            <input
              id="name"
              name="name"
              required
              minLength={2}
              maxLength={80}
              placeholder="Например: Пропавший караван"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-white outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium text-slate-300">
              Описание
            </label>
            <textarea
              id="description"
              name="description"
              rows={5}
              maxLength={1000}
              placeholder="Коротко: о чём история, сколько игроков, какой уровень."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-white outline-none focus:border-amber-500"
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-gradient-to-r from-amber-700 to-amber-800 px-5 py-2.5 font-medium transition hover:from-amber-600 hover:to-amber-700"
          >
            Отправить на одобрение
          </button>
        </form>
      </main>
    </div>
  )
}
