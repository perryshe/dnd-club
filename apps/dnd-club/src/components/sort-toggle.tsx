"use client"

import { useEffect, useState } from "react"
import { ArrowDownAZ, Clock } from "lucide-react"

export type SortMode = "recent" | "alpha"

const STORAGE_KEY = "d21-list-sort"
const CHANGE_EVENT = "d21-list-sort-change"

export function readSortMode(): SortMode {
  if (typeof window === "undefined") return "recent"
  return window.localStorage.getItem(STORAGE_KEY) === "alpha" ? "alpha" : "recent"
}

export function setSortMode(mode: SortMode) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(STORAGE_KEY, mode)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Общая настройка сортировки для магии, навыков и инвентаря. */
export function useSortMode(): SortMode {
  const [mode, setMode] = useState<SortMode>("recent")
  useEffect(() => {
    setMode(readSortMode())
    const sync = () => setMode(readSortMode())
    window.addEventListener("storage", sync)
    window.addEventListener(CHANGE_EVENT, sync)
    return () => {
      window.removeEventListener("storage", sync)
      window.removeEventListener(CHANGE_EVENT, sync)
    }
  }, [])
  return mode
}

/** По умолчанию — последние добавленные сверху, иначе по алфавиту. */
export function sortByMode<T extends { name: string }>(items: T[], mode: SortMode): T[] {
  const indexed = items.map((item, index) => ({ item, index }))
  if (mode === "alpha") {
    indexed.sort((a, b) => a.item.name.localeCompare(b.item.name, "ru"))
  } else {
    indexed.sort((a, b) => b.index - a.index)
  }
  return indexed.map((entry) => entry.item)
}

const buttonClass =
  "inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 text-slate-300 transition hover:border-amber-500/60 hover:text-amber-200"

export default function SortToggle({ className = "" }: { className?: string }) {
  const mode = useSortMode()
  const next = mode === "recent" ? "alpha" : "recent"
  return (
    <button
      type="button"
      onClick={() => setSortMode(next)}
      title={
        mode === "recent"
          ? "Сортировка: последние добавленные сверху. Нажмите для сортировки по алфавиту (А–Я)"
          : "Сортировка: по алфавиту (А–Я). Нажмите, чтобы последние добавленные были сверху"
      }
      aria-label={mode === "recent" ? "Сортировать по алфавиту" : "Сортировать по добавлению"}
      className={`${buttonClass} ${className}`}
    >
      {mode === "recent" ? <Clock size={16} /> : <ArrowDownAZ size={16} />}
    </button>
  )
}
