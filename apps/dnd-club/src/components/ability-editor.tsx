"use client"

import { useMemo } from "react"
import CatalogPicker from "@/components/catalog-picker"
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle"
import type { CatalogAbility } from "@/lib/catalog-types"
import { abilityEffectLabel, type CharacterAbility } from "@/lib/character-abilities"

type Props = {
  abilities: CharacterAbility[]
  onChange: (items: CharacterAbility[]) => void
  onApplyEffect?: (stat: string, value: number) => void
  catalogAbilities?: CatalogAbility[]
}

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `ab-${Math.random().toString(36).slice(2)}`
}

export default function AbilityEditor({ abilities, onChange, onApplyEffect, catalogAbilities = [] }: Props) {
  const sort = useSortMode()
  const shown = useMemo(() => sortByMode(abilities, sort), [abilities, sort])

  function addFromCatalog(entry: CatalogAbility) {
    const exists = abilities.find((a) => a.name.trim().toLowerCase() === entry.name.trim().toLowerCase())
    if (exists) return
    onChange([
      ...abilities,
      {
        id: makeId(),
        name: entry.name,
        description: entry.description,
        effectStat: entry.effectStat,
        effectValue: entry.effectValue,
      },
    ])
    if (entry.effectStat && entry.effectValue) onApplyEffect?.(entry.effectStat, entry.effectValue)
  }

  function addCustom() {
    onChange([
      ...abilities,
      { id: makeId(), name: "", description: "", effectStat: "", effectValue: 0 },
    ])
  }

  function update(id: string, patch: Partial<CharacterAbility>) {
    onChange(abilities.map((a) => (a.id === id ? { ...a, ...patch } : a)))
  }

  function remove(id: string) {
    onChange(abilities.filter((a) => a.id !== id))
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <CatalogPicker
          kind="ability"
          items={catalogAbilities}
          onPick={addFromCatalog}
          className="flex-1"
        />
        <div className="flex items-center gap-2">
          <SortToggle />
          <button
            type="button"
            onClick={addCustom}
            className="shrink-0 rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-sm font-semibold text-amber-300 transition hover:border-amber-500"
          >
            + Свое умение
          </button>
        </div>
      </div>

      {abilities.length === 0 && (
        <p className="text-sm text-slate-500">Навыков пока нет. Выберите из каталога или добавьте свой.</p>
      )}

      <div className="space-y-2">
        {shown.map((a) => {
          const effect = abilityEffectLabel(a.effectStat, a.effectValue)
          return (
            <div key={a.id} className="rounded-lg border border-slate-700 bg-slate-900/50 p-3 space-y-2">
              <div className="flex items-start gap-2">
                <input
                  value={a.name}
                  onChange={(e) => update(a.id, { name: e.target.value })}
                  placeholder="Название навыка"
                  className="w-full flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"
                />
                {effect && (
                  <span className="shrink-0 rounded bg-emerald-900/40 border border-emerald-700/40 px-2 py-1 text-[11px] text-emerald-300">
                    {effect}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => remove(a.id)}
                  className="shrink-0 px-2 py-1 text-slate-500 hover:text-red-400 transition"
                  title="Удалить"
                >
                  ×
                </button>
              </div>
              <textarea
                value={a.description}
                onChange={(e) => update(a.id, { description: e.target.value })}
                placeholder="Описание / эффект"
                rows={2}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm resize-y"
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
