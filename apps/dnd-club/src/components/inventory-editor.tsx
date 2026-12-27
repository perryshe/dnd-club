"use client"

import { useMemo } from "react"
import NumberField from "@/components/number-field"
import CatalogPicker from "@/components/catalog-picker"
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle"
import {
  formatWeight,
  inventoryWeight,
  itemWeight,
  type InventoryItem,
} from "@/lib/inventory"
import type { CatalogItem } from "@/lib/catalog-types"

type Props = {
  gold: number
  onGoldChange: (value: number) => void
  items: InventoryItem[]
  onItemsChange: (items: InventoryItem[]) => void
  inputClass?: string
  catalogItems?: CatalogItem[]
}

const fieldClass =
  "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `item-${Math.random().toString(36).slice(2)}`
}

function newItem(): InventoryItem {
  return { id: makeId(), name: "", qty: 1, note: "", weight: 0 }
}

export default function InventoryEditor({
  gold,
  onGoldChange,
  items,
  onItemsChange,
  inputClass = fieldClass,
  catalogItems = [],
}: Props) {
  const sort = useSortMode()
  const shown = useMemo(() => sortByMode(items, sort), [items, sort])
  const total = inventoryWeight(items, gold)

  function updateItem(id: string, patch: Partial<InventoryItem>) {
    onItemsChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function removeItem(id: string) {
    onItemsChange(items.filter((item) => item.id !== id))
  }

  function addCatalogItem(entry: CatalogItem) {
    const existing = items.find(
      (item) => item.name.trim().toLowerCase() === entry.name.trim().toLowerCase(),
    )
    if (existing) {
      updateItem(existing.id, { qty: existing.qty + 1 })
      return
    }
    onItemsChange([
      ...items,
      {
        id: makeId(),
        name: entry.name,
        qty: 1,
        note: entry.description,
        weight: entry.weight,
      },
    ])
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="text-xs text-slate-400 block mb-1">Золото (зм)</label>
        <div className="flex items-center gap-2">
          <NumberField
            min={0}
            value={gold}
            onValueChange={onGoldChange}
            className={inputClass + " text-center font-bold"}
          />
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {[-10, -1, 1, 10].map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => onGoldChange(Math.max(0, gold + delta))}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-500/60 transition"
            >
              {delta > 0 ? `+${delta}` : delta}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {gold} зм · вес {formatWeight(gold / 50)} (50 монет = 1 фунт)
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-slate-400">Инвентарь</span>
          <span className="text-[11px] text-slate-500">позиций: {items.length}</span>
        </div>

        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <CatalogPicker
            kind="item"
            items={catalogItems}
            onPick={addCatalogItem}
            className="flex-1"
          />
          <div className="flex items-center gap-2">
            <SortToggle />
            <button
              type="button"
              onClick={() => onItemsChange([...items, newItem()])}
              className="shrink-0 rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-sm font-semibold text-amber-300 transition hover:border-amber-500"
            >
              + Свой предмет
            </button>
          </div>
        </div>

        {items.length === 0 && (
          <p className="text-sm text-slate-500">
            Пока пусто. Выбери вещь из каталога или добавь свою.
          </p>
        )}

        <div className="space-y-2">
          {shown.map((item) => (
            <div key={item.id} className="rounded-lg border border-slate-700 bg-slate-900/50 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  value={item.name}
                  onChange={(e) => updateItem(item.id, { name: e.target.value })}
                  placeholder="Название"
                  className={inputClass + " flex-1 min-w-0"}
                />
                <NumberField
                  min={0}
                  max={9999}
                  value={item.qty}
                  onValueChange={(qty) => updateItem(item.id, { qty })}
                  aria-label="Количество"
                  className="w-16 px-2 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-sm outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label="Удалить предмет"
                  className="shrink-0 w-9 h-9 rounded-lg bg-red-900/60 text-red-300 hover:bg-red-800 transition"
                >
                  ×
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[11px] text-slate-500">
                  Вес ед.
                  <NumberField
                    min={0}
                    max={9999}
                    allowDecimal
                    value={item.weight}
                    onValueChange={(weight) => updateItem(item.id, { weight })}
                    aria-label="Вес одной единицы в фунтах"
                    className="w-16 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-xs outline-none focus:border-amber-400"
                  />
                  фнт
                </label>
                <span className="ml-auto text-[11px] text-slate-500">
                  итого: {formatWeight(itemWeight(item))}
                </span>
              </div>
              <input
                value={item.note}
                onChange={(e) => updateItem(item.id, { note: e.target.value })}
                placeholder="Заметка (необязательно)"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-300 focus:border-amber-400 outline-none text-xs"
              />
            </div>
          ))}
        </div>

        {items.length > 0 && (
          <p className="mt-3 text-right text-sm text-slate-300">
            Общий вес: <span className="font-bold text-amber-300">{formatWeight(total)}</span>
          </p>
        )}
      </div>
    </div>
  )
}
