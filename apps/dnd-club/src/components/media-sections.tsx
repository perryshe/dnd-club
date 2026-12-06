"use client"

import { useEffect, useState, type ReactNode } from "react"

export type MediaSection = {
  id: string
  title: string
  icon: ReactNode
  count?: number
  content: ReactNode
}

/**
 * Три медиа-раздела (правила / карты / галерея) в одну строку.
 * Свёрнуты по умолчанию: превью и миниатюры не грузятся, пока раздел не раскрыт.
 * Поддерживает якоря #rules / #maps / #gallery из навигации кампании.
 */
export default function MediaSections({
  items,
  accent = "amber",
}: {
  items: MediaSection[]
  accent?: "amber" | "cyan"
}) {
  const ids = items.map((item) => item.id).join("|")
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    function sync() {
      const hash = window.location.hash.replace("#", "")
      if (hash && ids.split("|").includes(hash)) setOpenId(hash)
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [ids])

  const isCyan = accent === "cyan"
  const open = items.find((item) => item.id === openId)

  return (
    <div>
      <div className={"grid gap-3 " + (items.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
        {items.map((item) => {
          const isOpen = openId === item.id
          return (
            <button
              key={item.id}
              id={item.id}
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className={
                "group scroll-mt-24 flex items-center gap-3 rounded-xl border p-4 text-left transition " +
                (isOpen
                  ? isCyan
                    ? "border-cyan-400/70 bg-slate-800 shadow-lg shadow-cyan-900/20"
                    : "border-amber-500/70 bg-slate-800 shadow-lg shadow-amber-900/20"
                  : isCyan
                    ? "border-cyan-900/50 bg-slate-900/80 hover:border-cyan-500/70 hover:bg-slate-800/80"
                    : "border-amber-900/50 bg-slate-900/80 hover:border-amber-600/70 hover:bg-slate-800/80")
              }
            >
              <span className={"text-xl " + (isCyan ? "text-cyan-400" : "text-amber-400")} aria-hidden="true">
                {item.icon}
              </span>
              <span className={"text-lg font-bold " + (isCyan ? "font-mono text-cyan-100" : "text-amber-100")}>
                {item.title}
              </span>
              {typeof item.count === "number" && (
                <span
                  className={
                    "ml-auto rounded-full border px-2 py-0.5 text-xs font-mono " +
                    (isCyan
                      ? "border-cyan-800/60 bg-cyan-950 text-cyan-300"
                      : "border-amber-800/60 bg-amber-950 text-amber-300")
                  }
                >
                  {item.count}
                </span>
              )}
              <span
                className={
                  "text-sm text-slate-400 transition-transform duration-200 " +
                  (typeof item.count === "number" ? "" : "ml-auto ") +
                  (isOpen ? "rotate-180" : "")
                }
                aria-hidden="true"
              >
                ▼
              </span>
            </button>
          )
        })}
      </div>

      {open && (
        <div
          className={
            "mt-4 rounded-xl border p-4 sm:p-6 " +
            (isCyan ? "border-cyan-900/50 bg-slate-900/60" : "border-amber-900/40 bg-slate-900/60")
          }
        >
          {open.content}
        </div>
      )}
    </div>
  )
}
