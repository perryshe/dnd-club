import Link from "next/link"
import { ScrollText, Plus, Clock } from "lucide-react"

export type OneShotItem = {
  id: string
  name: string
  slug: string
  description: string
  status: string
  characters: number
  imageUrl?: string
}

/**
 * Отдельный сворачиваемый список коротких кампаний (ваншотов).
 * В свёрнутом виде видно только «Всего кампаний проведено: N».
 */
export default function OneShotSection({
  items,
  played,
  canCreate,
}: {
  items: OneShotItem[]
  played: number
  canCreate: boolean
}) {
  return (
    <section className="container mx-auto mt-10 max-w-5xl px-4 pb-12">
      <details className="group rounded-2xl border border-slate-700/70 bg-slate-900/70 open:bg-slate-900/90 transition">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-700/30 bg-amber-950/40 text-amber-400">
            <ScrollText size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-amber-100">Ваншоты</span>
            <span className="block text-sm text-slate-400">
              Всего кампаний проведено: <span className="font-mono font-semibold text-amber-300">{played}</span>
            </span>
          </span>
          <span className="text-slate-400 transition-transform duration-200 group-open:rotate-180" aria-hidden="true">
            ▼
          </span>
        </summary>

        <div className="border-t border-slate-700/60 p-4 sm:p-5">
          {items.length === 0 ? (
            <p className="text-sm text-slate-400">Пока ни одного ваншота. Можно добавить первый.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const pending = item.status !== "approved"
                return (
                  <Link
                    key={item.id}
                    href={`/${item.slug}`}
                    className="group/card flex flex-col overflow-hidden rounded-xl border border-amber-900/40 bg-slate-800/70 transition hover:border-amber-600/70 hover:bg-slate-800"
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="h-28 w-full object-cover"
                      />
                    )}
                    <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start gap-2">
                      <span className="min-w-0 flex-1 font-bold text-amber-100">{item.name}</span>
                      {pending && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-yellow-700/50 bg-yellow-950/50 px-1.5 py-0.5 text-[10px] font-mono uppercase text-yellow-300">
                          <Clock size={10} />
                          {item.status === "rejected" ? "отклонён" : "на модерации"}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-400">
                        {item.description}
                      </p>
                    )}
                    <span className="mt-auto pt-2 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      Героев: {item.characters}
                    </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}

          {canCreate && (
            <div className="mt-4">
              <Link
                href="/oneshots/new"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-700 to-amber-800 px-4 py-2 text-sm transition hover:from-amber-600 hover:to-amber-700"
              >
                <Plus size={16} />
                Добавить ваншот
              </Link>
              <p className="mt-2 text-xs text-slate-500">
                Новая заявка появится в списке сразу и станет доступна после одобрения админом.
              </p>
            </div>
          )}
        </div>
      </details>
    </section>
  )
}
