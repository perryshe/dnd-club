"use client"

import { useMemo } from "react"
import {
  emptySpellEntry,
  SPELL_LEVELS,
  SPELL_SCHOOLS,
  spellEntryFromStandard,
  type SpellEntry,
} from "@/lib/dnd-spells"
import type { CatalogSpell } from "@/lib/catalog-types"
import CatalogPicker from "@/components/catalog-picker"
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle"
import UsageBoxes from "@/components/usage-boxes"

type Props = {
  entries: SpellEntry[]
  onChange: (entries: SpellEntry[]) => void
  inputClass?: string
  spells?: CatalogSpell[]
}

const fieldClass =
  "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"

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
        ...spellEntryFromStandard({
          name: spell.name,
          level: spell.level,
          school: spell.school,
          description: spell.description,
        }),
        url: spell.url || "",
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
            + Свое заклинание
          </button>
        </div>
      </div>

      {entries.length === 0 && (
        <p className="text-sm text-slate-500">
          Заклинаний нет. Выберите из каталога или добавьте своё.
        </p>
      )}

      <div className="space-y-3">
        {sorted.map((entry) => (
          <div
            key={entry.id}
            className={"rounded-xl border p-3 space-y-2 " + (entry.equipped ? "border-cyan-700/60 bg-cyan-950/20" : "border-slate-700 bg-slate-900/50")}
          >
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 shrink-0">
                <input
                  type="checkbox"
                  checked={entry.equipped}
                  onChange={(e) => updateEntry(entry.id, { equipped: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500"
                />
                <span className={entry.equipped ? "text-cyan-300 font-semibold" : "text-slate-400"}>Экипировано</span>
              </label>
              <input
                value={entry.name}
                onChange={(e) => updateEntry(entry.id, { name: e.target.value })}
                placeholder="Название заклинания"
                className={inputClass + " flex-1 min-w-[140px]"}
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

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={entry.school}
                onChange={(e) => updateEntry(entry.id, { school: e.target.value })}
                aria-label="Школа магии"
                className="w-40 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs outline-none focus:border-amber-400"
              >
                <option value="">Школа</option>
                {SPELL_SCHOOLS.map((school) => (
                  <option key={school} value={school}>
                    {school}
                  </option>
                ))}
              </select>
              <input
                value={entry.url}
                onChange={(e) => updateEntry(entry.id, { url: e.target.value })}
                placeholder="Ссылка на заклинание"
                className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-300 text-xs outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-500">Лимит использований (0 = без лимита)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={entry.maxUses}
                  onChange={(e) => {
                    const max = Math.max(0, Math.min(20, Math.floor(Number(e.target.value) || 0)))
                    updateEntry(entry.id, { maxUses: max, used: Math.min(entry.used, max) })
                  }}
                  className="w-16 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs text-center outline-none focus:border-amber-400"
                />
              </div>
              <UsageBoxes
                max={entry.maxUses}
                used={entry.used}
                color="cyan"
                disabled={!entry.equipped}
                onChange={(used) => updateEntry(entry.id, { used })}
              />
            </div>

            <textarea
              value={entry.description}
              onChange={(e) => updateEntry(entry.id, { description: e.target.value })}
              rows={3}
              placeholder="Описание / эффект заклинания"
              className="w-full px-3 py-2 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-200 text-xs outline-none focus:border-amber-400 resize-y"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
