"use client"

import { useEffect, useMemo, useState } from "react"
import CatalogPicker from "@/components/catalog-picker"
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle"
import UsageBoxes from "@/components/usage-boxes"
import { ABILITY_EFFECT_STATS, type CatalogAbility } from "@/lib/catalog-types"
import { abilityEffectLabel, abilityEffectPatch, type CharacterAbility } from "@/lib/character-abilities"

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

/** Числовое поле эффекта: черновик хранится до blur/Enter, чтобы не дёргались значения формы. */
function EffectValueInput({
  value,
  disabled,
  onCommit,
}: {
  value: number
  disabled: boolean
  onCommit: (next: number) => void
}) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])

  function commit() {
    const parsed = Number(draft)
    const next = Number.isFinite(parsed) ? Math.max(-999, Math.min(999, Math.round(parsed))) : 0
    setDraft(String(next))
    if (next !== value) onCommit(next)
  }

  return (
    <input
      type="number"
      value={draft}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          commit()
          e.currentTarget.blur()
        }
      }}
      aria-label="Значение эффекта"
      className="w-20 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm disabled:opacity-40"
    />
  )
}

export default function AbilityEditor({ abilities, onChange, onApplyEffect, catalogAbilities = [] }: Props) {
  const sort = useSortMode()
  const shown = useMemo(() => sortByMode(abilities, sort), [abilities, sort])

  /** Откатить прежний эффект умения и применить новый. */
  function applyEffectDelta(prev: CharacterAbility, next: { effectStat: string; effectValue: number }) {
    if (!onApplyEffect) return
    const before = abilityEffectPatch(prev.effectStat, prev.effectValue)
    const after = abilityEffectPatch(next.effectStat, next.effectValue)
    for (const [key, delta] of Object.entries(before)) {
      onApplyEffect(key.startsWith("stat:") ? key.slice(5) : key, -delta)
    }
    for (const [key, delta] of Object.entries(after)) {
      onApplyEffect(key.startsWith("stat:") ? key.slice(5) : key, delta)
    }
  }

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
        equipped: true,
        maxUses: 0,
        used: 0,
      },
    ])
    if (entry.effectStat && entry.effectValue) onApplyEffect?.(entry.effectStat, entry.effectValue)
  }

  function addCustom() {
    onChange([
      ...abilities,
      { id: makeId(), name: "", description: "", effectStat: "", effectValue: 0, equipped: true, maxUses: 0, used: 0 },
    ])
  }

  function update(id: string, patch: Partial<CharacterAbility>) {
    const prev = abilities.find((a) => a.id === id)
    if (prev && ("effectStat" in patch || "effectValue" in patch)) {
      applyEffectDelta(prev, {
        effectStat: patch.effectStat ?? prev.effectStat,
        effectValue: patch.effectValue ?? prev.effectValue,
      })
    }
    onChange(abilities.map((a) => {
      if (a.id !== id) return a
      const next = { ...a, ...patch }
      if (patch.effectStat === "") next.effectValue = 0
      if ("maxUses" in patch) next.used = Math.min(next.used, next.maxUses)
      return next
    }))
  }

  function remove(id: string) {
    const prev = abilities.find((a) => a.id === id)
    if (prev) applyEffectDelta(prev, { effectStat: "", effectValue: 0 })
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
            <div key={a.id} className={"rounded-lg border p-3 space-y-2 " + (a.equipped ? "border-emerald-700/60 bg-emerald-950/20" : "border-slate-700 bg-slate-900/50")}>
              <div className="flex items-start gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 shrink-0 pt-2">
                  <input
                    type="checkbox"
                    checked={a.equipped}
                    onChange={(e) => update(a.id, { equipped: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-emerald-500"
                  />
                  <span className={a.equipped ? "text-emerald-300 font-semibold" : "text-slate-400"}>Экипировано</span>
                </label>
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
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Меняет характеристику:</span>
                <select
                  value={a.effectStat}
                  onChange={(e) => update(a.id, { effectStat: e.target.value })}
                  aria-label="Характеристика, которую меняет умение"
                  className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"
                >
                  {ABILITY_EFFECT_STATS.map((stat) => (
                    <option key={stat.value} value={stat.value}>{stat.label}</option>
                  ))}
                </select>
                <EffectValueInput
                  value={a.effectValue}
                  disabled={!a.effectStat}
                  onCommit={(next) => update(a.id, { effectValue: next })}
                />
                {effect && <span className="text-emerald-300">{effect} применится к листу</span>}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-500">Лимит использований (0 = без лимита)</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={a.maxUses}
                    onChange={(e) => {
                      const max = Math.max(0, Math.min(20, Math.floor(Number(e.target.value) || 0)))
                      update(a.id, { maxUses: max })
                    }}
                    className="w-16 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs text-center outline-none focus:border-amber-400"
                  />
                </div>
                <UsageBoxes
                  max={a.maxUses}
                  used={a.used}
                  color="emerald"
                  disabled={!a.equipped}
                  onChange={(used) => update(a.id, { used })}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
