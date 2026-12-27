import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ScrollText } from "lucide-react"
import { auth } from "@/lib/auth"
import ActionLogView from "@/components/action-log-view"

export default async function ActionLogsPage() {
  const session = await auth()
  if (session?.user?.role !== "sadmin") redirect("/admin")

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="container mx-auto px-4 py-8">
        <Link
          href="/admin"
          className="mb-6 inline-flex items-center gap-2 text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={20} />
          К админ-панели
        </Link>
        <div className="flex items-center gap-3">
          <ScrollText className="text-amber-400" size={30} />
          <div>
            <h1 className="text-3xl font-bold">Лог действий</h1>
            <p className="mt-1 text-sm text-slate-400">
              Все изменения зарегистрированных пользователей (только для SAdmin).
            </p>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 pb-16">
        <ActionLogView />
      </main>
    </div>
  )
}
