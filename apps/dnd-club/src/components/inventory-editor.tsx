"use client"

import NumberField from "@/components/number-field"
import type { InventoryItem } from "@/lib/inventory"

type Props = {
  gold: number
  onGoldChange: (value: number) => void
  items: InventoryItem[]
  onItemsChange: (items: InventoryItem[]) => void
  inputClass?: string
}

const fieldClass =
  "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"

function newItem(): InventoryItem {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `item-${Math.random().toString(36).slice(2)}`
  return { id, name: "", qty: 1, note: "" }
}

export default function InventoryEditor({
  gold,
  onGoldChange,
  items,
  onItemsChange,
  inputClass = fieldClass,
}: Props) {
  function updateItem(id: string, patch: Partial<InventoryItem>) {
    onItemsChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function removeItem(id: string) {
    onItemsChange(items.filter((item) => item.id !== id))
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
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-slate-400">Инвентарь</span>
          <button
            type="button"
            onClick={() => onItemsChange([...items, newItem()])}
            className="text-sm font-semibold text-amber-400 hover:text-amber-300"
          >
            + Предмет
          </button>
        </div>

        {items.length === 0 && (
          <p className="text-sm text-slate-500">Пока пусто. Добавь первый предмет.</p>
        )}

        <div className="space-y-2">
          {items.map((item) => (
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
              <input
                value={item.note}
                onChange={(e) => updateItem(item.id, { note: e.target.value })}
                placeholder="Заметка (необязательно)"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-300 focus:border-amber-400 outline-none text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
