"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Flame, RefreshCw, Shield, Sparkles, Swords } from "lucide-react"
import { getTableWaitlist } from "@/lib/table-actions"

type WaitlistData = Awaited<ReturnType<typeof getTableWaitlist>>

const FATE_LINES = [
  "Точит клинок у очага",
  "Пересчитывает зелья",
  "Сверяет карту подземелья",
  "Уговаривает мастера открыть портал",
  "Уже надел доспех",
  "Проверяет спасброски",
]

export default function WaitlistClient({ initial }: { initial: WaitlistData }) {
  const [data, setData] = useState(initial)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const poll = setInterval(async () => {
      try {
        setData(await getTableWaitlist())
        setTick((value) => value + 1)
      } catch {
        /* лист ожидания терпеливо ждёт */
      }
    }, 8000)
    return () => clearInterval(poll)
  }, [])

  // Прогресс «запечатывания портала» дышит со временем и числом героев.
  const progress = Math.min(97, 58 + data.heroes.length * 4 + (tick % 5) * 2)
  const waiting = Math.max(0, data.members - data.heroes.length)

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="container mx-auto max-w-4xl px-4 py-12">
        <div className="relative overflow-hidden rounded-2xl border border-amber-700/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-6 sm:p-10 shadow-2xl">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber-600/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-rose-700/10 blur-3xl" />

          <div className="relative flex items-center gap-3 text-amber-300">
            <Flame className="animate-pulse" size={28} />
            <span className="font-mono text-xs uppercase tracking-[0.3em]">Таверна «У Огненного Котла»</span>
          </div>

          <h1 className="relative mt-5 text-3xl font-black text-amber-100 sm:text-5xl">
            Портал в Подземелье ещё запечатан
          </h1>
          <p className="relative mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Мастер пока куёт подземелье Забытых Рунов: гоблины точат ржавые сабли, каменный голем
            притирает суставы, а дракон репетирует рык так, что дрожит крыша таверны.
            Как только последняя руна вспыхнет — отряд войдёт к столу.
          </p>

          <div className="relative mt-8 rounded-xl border border-amber-800/40 bg-slate-950/70 p-4">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 font-semibold text-amber-200">
                <Sparkles size={14} className="text-amber-400" />
                Рунная печать портала
              </span>
              <span className="font-mono text-amber-300">{progress}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full border border-amber-900/60 bg-slate-900">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-700 via-amber-400 to-rose-400 transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Лист ожидания обновляется автоматически каждые 8 секунд</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <RefreshCw size={10} className={tick > 0 ? "animate-spin" : ""} />
                обновление #{tick + 1}
              </span>
            </div>
          </div>

          <div className="relative mt-8 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4">
              <Swords size={18} className="text-rose-400" />
              <div className="mt-2 text-2xl font-black text-white">{data.heroes.length}</div>
              <div className="text-xs text-slate-400">героев записано в отряд</div>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4">
              <Shield size={18} className="text-cyan-400" />
              <div className="mt-2 text-2xl font-black text-white">{waiting}</div>
              <div className="text-xs text-slate-400">приключенцев ждут приглашения</div>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4">
              <Flame size={18} className="text-amber-400" />
              <div className="mt-2 text-2xl font-black text-white">{data.members}</div>
              <div className="text-xs text-slate-400">участников клуба в зале</div>
            </div>
          </div>

          <section className="relative mt-8">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-200">
              📜 Лист ожидания отряда
            </h2>
            {data.heroes.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
                Пока ни одного героя. Первым впишите своё имя в свиток — у входа в подземелье всегда нужен разведчик.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.heroes.map((hero, index) => (
                  <li
                    key={hero.id}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-700/60 bg-amber-950/60 text-sm font-black text-amber-200">
                      {hero.avatarUrl ? (
                        <img src={hero.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        hero.name.charAt(0)
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-100">{hero.name}</span>
                      <span className="block text-[11px] text-slate-500">
                        {hero.class} {hero.level} ур. · {FATE_LINES[(index + tick) % FATE_LINES.length]}
                      </span>
                    </span>
                    <span className="rounded-full border border-amber-800/50 bg-amber-950/40 px-2 py-0.5 text-[10px] text-amber-300">
                      в списке
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="relative mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5 text-xs text-slate-500">
            <span>Пока стол закрыт, можно полировать доспехи и перечитывать лист персонажа.</span>
            <Link href="/" className="text-amber-300 transition hover:text-amber-100">
              Вернуться в клуб →
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
