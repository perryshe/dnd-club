"use client"

import { useEffect, useState } from "react"
import { SPELL_LEVELS, SPELL_SCHOOLS, spellLevelLabel } from "@/lib/dnd-spells"
import { formatWeight } from "@/lib/inventory"
import { DEFAULT_ITEM_CATEGORY, abilityEffectLabel, type CatalogAbility, type CatalogItem, type CatalogSpell } from "@/lib/catalog-types"

type SpellPickerProps = {
  kind: "spell"
  spells: CatalogSpell[]
  onPick: (spell: CatalogSpell) => void
  label?: string
  className?: string
}

type ItemPickerProps = {
  kind: "item"
  items: CatalogItem[]
  onPick: (item: CatalogItem) => void
  label?: string
  className?: string
}

type AbilityPickerProps = {
  kind: "ability"
  items: CatalogAbility[]
  onPick: (item: CatalogAbility) => void
  label?: string
  className?: string
}

type Props = SpellPickerProps | ItemPickerProps | AbilityPickerProps

const triggerClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-sm font-semibold text-amber-300 transition hover:border-amber-500 hover:text-amber-200"

const chipClass = (active: boolean) =>
  "rounded-full border px-2.5 py-1 text-xs font-semibold transition " +
  (active
    ? "border-amber-500 bg-amber-600/30 text-amber-100"
    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-amber-700/70 hover:text-amber-200")

/**
 * Модальный каталог в стиле «свитка отчётов»: поиск, фильтр по уровню/категории,
 * карточки и панель с описанием выбранной записи.
 */
export default function CatalogPicker(props: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [level, setLevel] = useState<number | "all">("all")
  const [school, setSchool] = useState<string>("all")
  const [category, setCategory] = useState<string>("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  const isSpell = props.kind === "spell"
  const isAbility = props.kind === "ability"
  const defaultLabel = isSpell
    ? "✦ Добавить из каталога заклинаний"
    : isAbility
      ? "✦ Добавить из каталога навыков"
      : "✦ Добавить из каталога вещей"

  function openPicker() {
    setQuery("")
    setLevel("all")
    setSchool("all")
    setCategory("all")
    setSelectedId(null)
    setOpen(true)
  }

  const needle = query.trim().toLowerCase()

  const matches = (record: { name: string; description: string; school?: string }) => {
    if (!needle) return true
    return `${record.name} ${record.description} ${record.school ?? ""}`
      .toLowerCase()
      .includes(needle)
  }

  const categories =
    props.kind === "item"
      ? Array.from(
          new Set(props.items.map((item) => item.category || DEFAULT_ITEM_CATEGORY)),
        ).sort((a, b) => a.localeCompare(b, "ru"))
      : []

  // Школы магии, реально присутствующие в каталоге: кнопки не пустые.
  const spellSchools =
    props.kind === "spell"
      ? SPELL_SCHOOLS.filter((name) => props.spells.some((spell) => spell.school === name))
      : []

  const cards =
    props.kind === "spell"
      ? props.spells
          .filter((spell) => (level === "all" ? true : spell.level === level))
          .filter((spell) => (school === "all" ? true : spell.school === school))
          .filter(matches)
          .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "ru"))
          .map((spell) => ({
            id: spell.id,
            title: spell.name,
            meta: `${spellLevelLabel(spell.level)}${spell.school ? ` · ${spell.school}` : ""}`,
          }))
      : props.kind === "ability"
        ? props.items
            .filter(matches)
            .sort((a, b) => a.name.localeCompare(b.name, "ru"))
            .map((a) => ({
              id: a.id,
              title: a.name,
              meta: abilityEffectLabel(a.effectStat, a.effectValue) || "Без изменения характеристик",
            }))
        : props.items
            .filter((item) =>
              category === "all"
                ? true
                : (item.category || DEFAULT_ITEM_CATEGORY) === category,
            )
            .filter(matches)
            .sort((a, b) => a.name.localeCompare(b.name, "ru"))
            .map((item) => ({
              id: item.id,
              title: item.name,
              meta: `${item.category || DEFAULT_ITEM_CATEGORY} · ${formatWeight(item.weight)}`,
            }))

  const selectedSpell =
    props.kind === "spell" && selectedId
      ? props.spells.find((spell) => spell.id === selectedId) ?? null
      : null
  const selectedItem =
    props.kind === "item" && selectedId
      ? props.items.find((item) => item.id === selectedId) ?? null
      : null
  const selectedAbility =
    props.kind === "ability" && selectedId
      ? props.items.find((a) => a.id === selectedId) ?? null
      : null

  function confirmPick() {
    if (props.kind === "spell" && selectedSpell) {
      props.onPick(selectedSpell)
    } else if (props.kind === "ability" && selectedAbility) {
      props.onPick(selectedAbility)
    } else if (props.kind === "item" && selectedItem) {
      props.onPick(selectedItem)
    }
    setOpen(false)
    setSelectedId(null)
  }

  function pickLevel(value: number | "all") {
    setLevel(value)
    if (props.kind !== "spell" || value === "all") return
    const first = props.spells
      .filter((spell) => spell.level === value)
      .filter((spell) => (school === "all" ? true : spell.school === school))
      .filter(matches)
      .sort((a, b) => a.name.localeCompare(b.name, "ru"))[0]
    setSelectedId(first?.id ?? null)
  }

  function pickSchool(value: string) {
    setSchool(value)
    if (props.kind !== "spell" || value === "all") return
    const first = props.spells
      .filter((spell) => (level === "all" ? true : spell.level === level))
      .filter((spell) => spell.school === value)
      .filter(matches)
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "ru"))[0]
    setSelectedId(first?.id ?? null)
  }

  function pickCategory(value: string) {
    setCategory(value)
    if (props.kind !== "item" || value === "all") return
    const first = props.items
      .filter((item) => (item.category || DEFAULT_ITEM_CATEGORY) === value)
      .filter(matches)
      .sort((a, b) => a.name.localeCompare(b.name, "ru"))[0]
    setSelectedId(first?.id ?? null)
  }

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        className={`${triggerClass} ${props.className ?? ""}`}
      >
        {props.label ?? defaultLabel}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isSpell ? "Каталог заклинаний" : isAbility ? "Каталог навыков" : "Каталог вещей"}
          onClick={() => setOpen(false)}
        >
          <div
            className="mx-auto my-4 w-full max-w-2xl overflow-hidden rounded-2xl border border-amber-700/60 bg-gradient-to-b from-amber-950 via-amber-950/95 to-slate-950 shadow-2xl shadow-black/70 sm:my-8"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="h-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />

            <div className="px-4 py-4 text-amber-100 sm:px-6">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber-500/70">
                    Свиток каталога
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-bold text-amber-100">
                    {isSpell ? "Заклинания" : isAbility ? "Навыки и умения" : "Вещи и снаряжение"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-2xl leading-none text-amber-500/70 transition hover:text-amber-200"
                  aria-label="Закрыть каталог"
                >
                  ×
                </button>
              </div>

              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  // Не даём Enter отправить внешнюю форму персонажа.
                  if (event.key === "Enter") event.preventDefault()
                }}
                placeholder={isSpell ? "Найти заклинание…" : isAbility ? "Найти навык…" : "Найти предмет…"}
                className="w-full rounded-lg border border-amber-900/60 bg-slate-950/70 px-3 py-2 text-sm text-amber-50 outline-none placeholder:text-amber-200/30 focus:border-amber-500"
              />

              <div className="mt-3">
                {props.kind === "spell" ? (
                  <>
                    <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-amber-500/60">
                      Уровень
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLevel("all")}
                        className={chipClass(level === "all")}
                      >
                        Все
                      </button>
                      {SPELL_LEVELS.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => pickLevel(value)}
                          className={chipClass(level === value)}
                        >
                          {value === 0 ? "Заговор" : `${value} ур.`}
                        </button>
                      ))}
                    </div>

                    <p className="mb-1.5 mt-3 text-[10px] font-mono uppercase tracking-[0.2em] text-amber-500/60">
                      Школа магии
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => pickSchool("all")}
                        className={chipClass(school === "all")}
                      >
                        Все школы
                      </button>
                      {spellSchools.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => pickSchool(value)}
                          className={chipClass(school === value)}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </>
                ) : props.kind === "item" ? (
                  <>
                    <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-amber-500/60">
                      Категория
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCategory("all")}
                        className={chipClass(category === "all")}
                      >
                        Все
                      </button>
                      {categories.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => pickCategory(value)}
                          className={chipClass(category === value)}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>

              <div className="my-3 flex items-center justify-between text-[11px] text-amber-200/50">
                <span>Найдено: {cards.length}</span>
                <span className="hidden sm:inline">Esc — закрыть</span>
              </div>

              {cards.length === 0 ? (
                <p className="rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-6 text-center text-sm text-slate-500">
                  Ничего не найдено. Попробуй другой запрос или уровень.
                </p>
              ) : (
                <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:max-h-64 sm:grid-cols-2">
                  {cards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedId(card.id)}
                      className={
                        "rounded-lg border px-3 py-2 text-left transition " +
                        (selectedId === card.id
                          ? "border-amber-500 bg-amber-900/30"
                          : "border-slate-700 bg-slate-900/60 hover:border-amber-700/70 hover:bg-slate-800/70")
                      }
                    >
                      <div className="truncate text-sm font-semibold text-amber-100">
                        {card.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">{card.meta}</div>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-4 rounded-xl border border-amber-700/40 bg-black/20 p-3 sm:p-4">
                {selectedSpell && (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-serif text-lg font-bold text-amber-100">
                        {selectedSpell.name}
                      </h4>
                      <span className="rounded border border-amber-700/50 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
                        {spellLevelLabel(selectedSpell.level)}
                        {selectedSpell.school ? ` · ${selectedSpell.school}` : ""}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap font-serif text-sm leading-relaxed text-amber-50/90">
                      {selectedSpell.description || "Описание пока не заполнено."}
                    </p>
                    {selectedSpell.url && (
                      <a
                        href={selectedSpell.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-xs text-cyan-300 hover:text-cyan-200"
                      >
                        Открыть полное описание →
                      </a>
                    )}
                  </>
                )}

                {selectedItem && (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-serif text-lg font-bold text-amber-100">
                        {selectedItem.name}
                      </h4>
                      <span className="rounded border border-amber-700/50 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
                        {selectedItem.category || DEFAULT_ITEM_CATEGORY} ·{" "}
                        {formatWeight(selectedItem.weight)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap font-serif text-sm leading-relaxed text-amber-50/90">
                      {selectedItem.description || "Описание пока не заполнено."}
                    </p>
                  </>
                )}

                {selectedAbility && (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-serif text-lg font-bold text-amber-100">
                        {selectedAbility.name}
                      </h4>
                      {abilityEffectLabel(selectedAbility.effectStat, selectedAbility.effectValue) && (
                        <span className="rounded border border-amber-700/50 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
                          {abilityEffectLabel(selectedAbility.effectStat, selectedAbility.effectValue)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap font-serif text-sm leading-relaxed text-amber-50/90">
                      {selectedAbility.description || "Описание пока не заполнено."}
                    </p>
                  </>
                )}

                {!selectedSpell && !selectedItem && !selectedAbility && (
                  <p className="text-sm text-amber-200/50">
                    Выбери карточку — здесь появится описание.
                  </p>
                )}

                <button
                  type="button"
                  onClick={confirmPick}
                  disabled={!selectedSpell && !selectedItem && !selectedAbility}
                  className="mt-3 w-full rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSpell
                    ? "Добавить заклинание"
                    : isAbility
                      ? "Добавить навык"
                      : "Добавить в инвентарь"}
                </button>
              </div>
            </div>

            <div className="h-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
          </div>
        </div>
      )}
    </>
  )
}
