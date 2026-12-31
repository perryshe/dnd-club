"use client"

import { useMemo } from "react"
import NumberField from "@/components/number-field"
import CatalogPicker from "@/components/catalog-picker"
import SortToggle, { useSortMode } from "@/components/sort-toggle"
import {
  deriveItemStatsFromNote,
  formatWeight,
  inventoryWeight,
  itemWeight,
  sortInventoryForCombat,
  type InventoryItem,
} from "@/lib/inventory"
import type { CatalogItem } from "@/lib/catalog-types"

type Props = {
  items: InventoryItem[]
  onItemsChange: (items: InventoryItem[]) => void
  inputClass?: string
  catalogItems?: CatalogItem[]
  /** Показывать поля оружия (атака/урон). */
  showWeaponFields?: boolean
  /** Золото в зм: 50 монет = 1 фнт., учитывается в весе переноски. */
  gold?: number
}

const fieldClass =
  "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm"

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `item-${Math.random().toString(36).slice(2)}`
}

function newItem(): InventoryItem {
  return {
    id: makeId(), name: "", qty: 1, note: "", weight: 0, equipped: false, kind: "other",
    attackAbility: "", damageDice: "", weaponBonus: 0, atkBonus: "", damage: "", damageType: "",
    ac: 0, dexCap: null, shield: false, attunement: false, bonusToHit: 0, bonusToDc: 0,
  }
}

export default function InventoryEditor({
  items,
  onItemsChange,
  inputClass = fieldClass,
  catalogItems = [],
  showWeaponFields = true,
  gold = 0,
}: Props) {
  const sort = useSortMode()
  const shown = useMemo(() => sortInventoryForCombat(items, sort), [items, sort])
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
    const derived = deriveItemStatsFromNote(entry.name, entry.description)
    const lower = `${entry.name} ${entry.category}`.toLowerCase()
    const kind = /оруж|меч|лук|топор|кинжал|копь|молот|посох|арбалет|булав|дубин|цеп|глеф|серп|пика|трезубец|хлыст|праща|клуб|секира/.test(lower)
      ? "weapon"
      : derived.shield || derived.ac > 0 || /доспех|брон|щит|лат|кольчуг|кожан/.test(lower)
        ? "armor"
        : "other"
    onItemsChange([
      ...items,
      {
        id: makeId(),
        name: entry.name,
        qty: 1,
        note: entry.description,
        weight: entry.weight,
        equipped: false,
        kind,
        attackAbility: derived.attackAbility,
        damageDice: derived.damageDice,
        weaponBonus: 0,
        atkBonus: "",
        damage: "",
        damageType: derived.damageType || entry.category || "",
        ac: derived.ac,
        dexCap: derived.dexCap,
        shield: derived.shield,
        attunement: derived.attunement,
        bonusToHit: derived.bonusToHit,
        bonusToDc: derived.bonusToDc,
      },
    ])
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-400">Предметы инвентаря</span>
        <span className="text-[11px] text-slate-500">Всего: {items.length} · Вес с золотом: {formatWeight(total)} фнт.</span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
          Пусто. Добавь предмет из каталога или вручную.
        </p>
      )}

      <div className="space-y-2">
        {shown.map((item) => (
          <div key={item.id} className={"rounded-lg border p-2 space-y-2 " + (item.equipped ? "border-emerald-700/60 bg-emerald-950/20" : "border-slate-700 bg-slate-900/50")}>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 shrink-0">
                <input
                  type="checkbox"
                  checked={item.equipped}
                  onChange={(e) => updateItem(item.id, { equipped: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-emerald-500"
                />
                <span className={item.equipped ? "text-emerald-300 font-semibold" : "text-slate-400"}>Экипировано</span>
              </label>
              <select
                value={item.kind}
                onChange={(e) => updateItem(item.id, { kind: e.target.value as InventoryItem["kind"] })}
                className="w-28 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs outline-none focus:border-amber-400"
                aria-label="Тип предмета"
              >
                <option value="other">Предмет</option>
                <option value="weapon">Оружие</option>
                <option value="armor">Доспех</option>
              </select>
              <input
                value={item.name}
                onChange={(e) => updateItem(item.id, { name: e.target.value })}
                placeholder="Название"
                className={inputClass + " flex-1 min-w-[140px]"}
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

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 shrink-0">Вес (фнт.)</span>
                <NumberField
                  min={0}
                  max={9999}
                  step={0.1}
                  allowDecimal
                  value={item.weight}
                  onValueChange={(weight) => updateItem(item.id, { weight })}
                  aria-label="Вес одной единицы"
                  className="w-20 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-sm outline-none focus:border-amber-400"
                />
              </div>
              <input
                value={item.note}
                onChange={(e) => updateItem(item.id, { note: e.target.value })}
                placeholder="Описание / бонус (экипированное: «+1 к КД», «+2 к СИЛ» и т.п. учитываются автоматически)"
                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 text-slate-300 text-xs outline-none focus:border-amber-400"
              />
            </div>

            {showWeaponFields && item.kind === "weapon" && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Х-ка атаки</label>
                  <select
                    value={item.attackAbility}
                    onChange={(e) => updateItem(item.id, { attackAbility: e.target.value as InventoryItem["attackAbility"] })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  >
                    <option value="">Авто</option>
                    <option value="str">СИЛ</option>
                    <option value="dex">ЛВК</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Кубик урона</label>
                  <input
                    value={item.damageDice}
                    onChange={(e) => updateItem(item.id, { damageDice: e.target.value })}
                    placeholder="1d8"
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Бонус оружия</label>
                  <NumberField
                    allowNegative
                    value={item.weaponBonus}
                    onValueChange={(weaponBonus) => updateItem(item.id, { weaponBonus })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Доп. к попаданию</label>
                  <input
                    value={item.atkBonus}
                    onChange={(e) => updateItem(item.id, { atkBonus: e.target.value })}
                    placeholder="+0"
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Тип урона</label>
                  <input
                    value={item.damageType}
                    onChange={(e) => updateItem(item.id, { damageType: e.target.value })}
                    placeholder="рубящий"
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            )}
            {item.kind === "armor" && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Базовый КД</label>
                  <NumberField
                    min={0}
                    max={30}
                    value={item.ac}
                    onValueChange={(ac) => updateItem(item.id, { ac })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Макс. ЛВК</label>
                  <select
                    value={item.dexCap === null ? "none" : String(item.dexCap ?? 0)}
                    onChange={(e) => updateItem(item.id, { dexCap: e.target.value === "none" ? null : Number(e.target.value) })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  >
                    <option value="none">Без лимита</option>
                    <option value="0">Без ЛВК</option>
                    <option value="1">+1</option>
                    <option value="2">+2</option>
                    <option value="3">+3</option>
                    <option value="4">+4</option>
                    <option value="5">+5</option>
                  </select>
                </div>
                <p className="col-span-full text-[10px] text-slate-500">Щит — отдельный предмет из каталога (+2 к КД поверх доспеха).</p>
              </div>
            )}
            {(item.kind === "other" || item.attunement || item.bonusToHit || item.bonusToDc) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 self-end pb-1.5">
                  <input
                    type="checkbox"
                    checked={item.attunement}
                    onChange={(e) => updateItem(item.id, { attunement: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-purple-500"
                  />
                  Настройка
                </label>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Бонус к атаке</label>
                  <NumberField
                    allowNegative
                    value={item.bonusToHit}
                    onValueChange={(bonusToHit) => updateItem(item.id, { bonusToHit })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Бонус к DC</label>
                  <NumberField
                    allowNegative
                    value={item.bonusToDc}
                    onValueChange={(bonusToDc) => updateItem(item.id, { bonusToDc })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            )}
            <div className="text-[10px] text-slate-500">
              Вес позиции: {formatWeight(itemWeight(item))} фнт.
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
