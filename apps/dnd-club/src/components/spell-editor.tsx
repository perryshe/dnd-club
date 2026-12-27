"use client"

import { useMemo } from "react"
import {
  emptySpellEntry,
  SPELL_LEVELS,
  SPELL_SCHOOLS,
  type SpellEntry,
} from "@/lib/dnd-spells"
import type { CatalogSpell } from "@/lib/catalog-types"
import CatalogPicker from "@/components/catalog-picker"
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle"

type Props = {
  entries: SpellEntry[]
  onChange: (entries: SpellEntry[]) => void
  inputClass?: string
  spells?: CatalogSpell[]
}

const fieldClass =
  "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"

function makeSpellId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `spell-${Math.random().toString(36).slice(2)}`
}

export default function SpellEditor({
  entries,
  onChange,
  inputClass = fieldClass,
  spells = [],
}: Props) {
  const sort = useSortMode()
  const sorted = useMemo(() => sortByMode(entries, sort), [entries, sort])

  function updateEntry(id: string, patch: Partial<SpellEntry>) {
    onChange(entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)))
  }

  function removeEntry(id: string) {
    onChange(entries.filter((entry) => entry.id !== id))
  }

  function addCatalogSpell(spell: CatalogSpell) {
    const already = entries.some(
      (entry) => entry.name.trim().toLowerCase() === spell.name.trim().toLowerCase(),
    )
    if (already) return
    onChange([
      ...entries,
      {
        id: makeSpellId(),
        name: spell.name,
        level: spell.level,
        school: spell.school,
        description: spell.description,
        url: spell.url,
      },
    ])
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <CatalogPicker
          kind="spell"
          spells={spells}
          onPick={addCatalogSpell}
          className="flex-1"
        />
        <div className="flex items-center gap-2">
          <SortToggle />
          <button
            type="button"
            onClick={() => onChange([...entries, emptySpellEntry()])}
            className="shrink-0 rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-sm font-semibold text-amber-300 transition hover:border-amber-500"
          >
            + Своё заклинание
          </button>
        </div>
      </div>

      {entries.length === 0 && (
        <p className="text-sm text-slate-500">
          Пока пусто. Выбери заклинание из каталога или добавь своё.
        </p>
      )}

      <div className="space-y-3">
        {sorted.map((entry) => (
          <div
            key={entry.id}
            className="rounded-xl border border-slate-700 bg-slate-900/50 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={entry.name}
                onChange={(e) => updateEntry(entry.id, { name: e.target.value })}
                placeholder="Название заклинания"
                className={inputClass + " flex-1 min-w-[160px]"}
              />
              <select
                value={entry.level}
                onChange={(e) => updateEntry(entry.id, { level: Number(e.target.value) })}
                aria-label="Уровень заклинания"
                className="w-28 px-2 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm outline-none focus:border-amber-400"
              >
                {SPELL_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level === 0 ? "Заговор" : `${level} ур.`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => removeEntry(entry.id)}
                aria-label="Удалить заклинание"
                className="shrink-0 w-9 h-9 rounded-lg bg-red-900/60 text-red-300 hover:bg-red-800 transition"
              >
                ×
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={entry.school}
                onChange={(e) => updateEntry(entry.id, { school: e.target.value })}
                aria-label="Школа магии"
                className="w-40 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs outline-none focus:border-amber-400"
              >
                <option value="">Школа…</option>
                {SPELL_SCHOOLS.map((school) => (
                  <option key={school} value={school}>
                    {school}
                  </option>
                ))}
              </select>
              <input
                value={entry.url}
                onChange={(e) => updateEntry(entry.id, { url: e.target.value })}
                placeholder="Ссылка на описание (необязательно)"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-300 text-xs outline-none focus:border-amber-400"
              />
            </div>

            <textarea
              value={entry.description}
              onChange={(e) => updateEntry(entry.id, { description: e.target.value })}
              rows={3}
              placeholder="Описание / параметры"
              className="w-full px-3 py-2 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-200 text-xs outline-none focus:border-amber-400 resize-y"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
