"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import NumberField from "@/components/number-field"
import {
  deleteCatalogAbility,
  deleteCatalogItem,
  deleteCatalogSpell,
  saveCatalogAbility,
  saveCatalogItem,
  saveCatalogSpell,
} from "@/lib/catalog-actions"
import { SPELL_LEVELS, SPELL_SCHOOLS, spellLevelLabel } from "@/lib/dnd-spells"
import { formatWeight } from "@/lib/inventory"
import {
  ABILITY_EFFECT_STATS,
  DEFAULT_ITEM_CATEGORY,
  abilityEffectLabel,
  type CatalogAbility,
  type CatalogItem,
  type CatalogSpell,
} from "@/lib/catalog-types"

type Tab = "items" | "spells" | "abilities"
type Filter = "all" | "missing" | "recent"

/** Единый черновик для вещи, заклинания и навыка: неиспользуемые поля игнорируются. */
type Draft = {
  id: string | null
  name: string
  category: string
  weight: number
  level: number
  school: string
  description: string
  url: string
  effectStat: string
  effectValue: number
}

type Editor = { kind: "item" | "spell" | "ability"; draft: Draft }

type Toast = { text: string; undo?: () => void } | null

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
const labelClass = "block text-xs text-slate-400"
const chipClass = (active: boolean) =>
  "rounded-full border px-3 py-1 text-xs font-semibold transition " +
  (active
    ? "border-amber-500 bg-amber-600/30 text-amber-100"
    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-amber-700/70 hover:text-amber-200")
const buttonClass =
  "rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-40"

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "Не удалось сохранить изменения"
}

function blankDraft(): Draft {
  return {
    id: null,
    name: "",
    category: DEFAULT_ITEM_CATEGORY,
    weight: 0,
    level: 0,
    school: "",
    description: "",
    url: "",
    effectStat: "",
    effectValue: 0,
  }
}

function draftFromItem(item: CatalogItem): Draft {
  return {
    ...blankDraft(),
    id: item.id,
    name: item.name,
    category: item.category || DEFAULT_ITEM_CATEGORY,
    weight: item.weight,
    description: item.description,
  }
}

function draftFromSpell(spell: CatalogSpell): Draft {
  return {
    ...blankDraft(),
    id: spell.id,
    name: spell.name,
    level: spell.level,
    school: spell.school,
    description: spell.description,
    url: spell.url,
  }
}

function draftFromAbility(a: CatalogAbility): Draft {
  return {
    ...blankDraft(),
    id: a.id,
    name: a.name,
    description: a.description,
    effectStat: a.effectStat,
    effectValue: a.effectValue,
  }
}

function editorFromRecord(
  kind: "item" | "spell" | "ability",
  record: CatalogItem | CatalogSpell | CatalogAbility,
): Editor {
  return {
    kind,
    draft:
      kind === "item"
        ? draftFromItem(record as CatalogItem)
        : kind === "ability"
          ? draftFromAbility(record as CatalogAbility)
          : draftFromSpell(record as CatalogSpell),
  }
}

function newEditor(tab: Tab): Editor {
  return {
    kind: tab === "items" ? "item" : tab === "abilities" ? "ability" : "spell",
    draft: blankDraft(),
  }
}

type AnyRecord = CatalogItem | CatalogSpell | CatalogAbility

/** Фильтрация, поиск и сортировка общего списка каталога. */
function visibleRecords(
  records: AnyRecord[],
  kind: Tab,
  query: string,
  filter: Filter,
): AnyRecord[] {
  const needle = query.trim().toLowerCase()
  const matched = records.filter((record) => {
    if (filter === "missing" && record.description.trim()) return false
    if (!needle) return true
    if (kind === "items") {
      const item = record as CatalogItem
      return `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(needle)
    }
    if (kind === "abilities") {
      const ability = record as CatalogAbility
      return `${ability.name} ${ability.description} ${abilityEffectLabel(ability.effectStat, ability.effectValue)}`.toLowerCase().includes(needle)
    }
    const spell = record as CatalogSpell
    return `${spell.name} ${spell.school} ${spell.description}`.toLowerCase().includes(needle)
  })

  const sorted = [...matched]
  if (filter === "recent") {
    sorted.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
    return sorted
  }
  if (kind === "items") {
    sorted.sort((a, b) => {
      const itemA = a as CatalogItem
      const itemB = b as CatalogItem
      return (
        (itemA.category || DEFAULT_ITEM_CATEGORY).localeCompare(
          itemB.category || DEFAULT_ITEM_CATEGORY,
          "ru",
        ) || itemA.name.localeCompare(itemB.name, "ru")
      )
    })
  } else if (kind === "spells") {
    sorted.sort((a, b) => {
      const spellA = a as CatalogSpell
      const spellB = b as CatalogSpell
      return spellA.level - spellB.level || spellA.name.localeCompare(spellB.name, "ru")
    })
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name, "ru"))
  }
  return sorted
}

export default function CatalogAdmin({
  items,
  spells,
  abilities = [],
}: {
  items: CatalogItem[]
  spells: CatalogSpell[]
  abilities?: CatalogAbility[]
}) {
  const [tab, setTab] = useState<Tab>("items")
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [itemList, setItemList] = useState<CatalogItem[]>(items)
  const [spellList, setSpellList] = useState<CatalogSpell[]>(spells)
  const [abilityList, setAbilityList] = useState<CatalogAbility[]>(abilities)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<Toast>(null)

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveRef = useRef<(advance: boolean) => void>(() => {})
  const hasEditorRef = useRef(false)

  const activeList: AnyRecord[] =
    tab === "items" ? itemList : tab === "abilities" ? abilityList : spellList
  const visible = visibleRecords(activeList, tab, query, filter)
  const activeId = editor?.draft.id ?? null

  const categories = Array.from(
    new Set([...itemList.map((item) => item.category || DEFAULT_ITEM_CATEGORY), DEFAULT_ITEM_CATEGORY]),
  ).sort((a, b) => a.localeCompare(b, "ru"))

  function showToast(text: string, undo?: () => void) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ text, undo })
    toastTimer.current = setTimeout(() => setToast(null), 8000)
  }

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  function patchDraft(patch: Partial<Draft>) {
    setEditor((prev) => (prev ? { ...prev, draft: { ...prev.draft, ...patch } } : prev))
  }

  function switchTab(next: Tab) {
    if (next === tab) return
    setTab(next)
    setEditor(null)
    setQuery("")
    setFilter("all")
    setError("")
  }

  function selectRecord(record: AnyRecord) {
    setEditor(editorFromRecord(tab === "items" ? "item" : tab === "abilities" ? "ability" : "spell", record))
    setError("")
  }

  async function handleSave(advance: boolean) {
    if (!editor || saving) return
    const { kind, draft } = editor
    if (!draft.name.trim()) {
      setError("Укажите название")
      return
    }

    const formData = new FormData()
    if (draft.id) formData.set("id", draft.id)
    formData.set("name", draft.name)
    formData.set("description", draft.description)
    if (kind === "item") {
      formData.set("category", draft.category)
      formData.set("weight", String(draft.weight))
    } else if (kind === "ability") {
      formData.set("effectStat", draft.effectStat)
      formData.set("effectValue", String(draft.effectValue))
    } else {
      formData.set("level", String(draft.level))
      formData.set("school", draft.school)
      formData.set("url", draft.url)
    }

    setSaving(true)
    setError("")
    try {
      const saved =
        kind === "item"
          ? await saveCatalogItem(formData)
          : kind === "ability"
            ? await saveCatalogAbility(formData)
            : await saveCatalogSpell(formData)
      const now = new Date().toISOString()
      let nextList: AnyRecord[]

      if (kind === "item") {
        const record: CatalogItem = {
          id: saved.id,
          name: draft.name.trim(),
          category: draft.category.trim() || DEFAULT_ITEM_CATEGORY,
          weight: draft.weight,
          description: draft.description.trim(),
          updatedAt: now,
        }
        nextList = draft.id
          ? itemList.map((existing) => (existing.id === saved.id ? record : existing))
          : [...itemList, record]
        setItemList(nextList as CatalogItem[])
      } else if (kind === "ability") {
        const record: CatalogAbility = {
          id: saved.id,
          name: draft.name.trim(),
          description: draft.description.trim(),
          effectStat: draft.effectStat,
          effectValue: draft.effectStat ? draft.effectValue : 0,
          updatedAt: now,
        }
        nextList = draft.id
          ? abilityList.map((existing) => (existing.id === saved.id ? record : existing))
          : [...abilityList, record]
        setAbilityList(nextList as CatalogAbility[])
      } else {
        const record: CatalogSpell = {
          id: saved.id,
          name: draft.name.trim(),
          level: draft.level,
          school: draft.school.trim(),
          description: draft.description.trim(),
          url: draft.url.trim(),
          updatedAt: now,
        }
        nextList = draft.id
          ? spellList.map((existing) => (existing.id === saved.id ? record : existing))
          : [...spellList, record]
        setSpellList(nextList as CatalogSpell[])
      }

      if (advance) {
        const listTab: Tab = kind === "item" ? "items" : kind === "ability" ? "abilities" : "spells"
        const ordered = visibleRecords(nextList, listTab, query, filter)
        const index = ordered.findIndex((record) => record.id === saved.id)
        const next = index >= 0 ? ordered[index + 1] ?? null : null
        setEditor(next ? editorFromRecord(kind, next) : null)
      } else {
        setEditor({ kind, draft: { ...draft, id: saved.id, name: saved.name } })
      }
      showToast(draft.id ? "Изменения сохранены" : "Запись добавлена")
    } catch (err) {
      setError(describeError(err))
    } finally {
      setSaving(false)
    }
  }

  async function restoreRecord(kind: "item" | "spell" | "ability", record: AnyRecord) {
    const formData = new FormData()
    formData.set("name", record.name)
    formData.set("description", record.description)
    if (kind === "item") {
      const item = record as CatalogItem
      formData.set("category", item.category)
      formData.set("weight", String(item.weight))
    } else if (kind === "ability") {
      const a = record as CatalogAbility
      formData.set("effectStat", a.effectStat)
      formData.set("effectValue", String(a.effectValue))
    } else {
      const spell = record as CatalogSpell
      formData.set("level", String(spell.level))
      formData.set("school", spell.school)
      formData.set("url", spell.url)
    }
    try {
      const saved =
        kind === "item"
          ? await saveCatalogItem(formData)
          : kind === "ability"
            ? await saveCatalogAbility(formData)
            : await saveCatalogSpell(formData)
      const now = new Date().toISOString()
      if (kind === "item") {
        setItemList((prev) => [...prev, { ...(record as CatalogItem), id: saved.id, updatedAt: now }])
      } else if (kind === "ability") {
        setAbilityList((prev) => [...prev, { ...(record as CatalogAbility), id: saved.id, updatedAt: now }])
      } else {
        setSpellList((prev) => [...prev, { ...(record as CatalogSpell), id: saved.id, updatedAt: now }])
      }
      showToast(`Восстановлено «${saved.name}»`)
    } catch (err) {
      setError(describeError(err))
    }
  }

  function handleDelete() {
    if (!editor?.draft.id) return
    const { kind, draft } = editor
    const recordId = draft.id
    const recordName = draft.name
    if (!recordId) return
    if (!window.confirm(`Удалить «${recordName}» из каталога?`)) return

    const snapshot: AnyRecord | undefined =
      kind === "item"
        ? itemList.find((item) => item.id === recordId)
        : kind === "ability"
          ? abilityList.find((a) => a.id === recordId)
          : spellList.find((spell) => spell.id === recordId)

    setSaving(true)
    setError("")
    void (async () => {
      try {
        if (kind === "item") {
          await deleteCatalogItem(recordId)
          setItemList((prev) => prev.filter((item) => item.id !== recordId))
        } else if (kind === "ability") {
          await deleteCatalogAbility(recordId)
          setAbilityList((prev) => prev.filter((a) => a.id !== recordId))
        } else {
          await deleteCatalogSpell(recordId)
          setSpellList((prev) => prev.filter((spell) => spell.id !== recordId))
        }
        setEditor(null)
        showToast(
          `Удалено «${recordName}»`,
          snapshot ? () => void restoreRecord(kind, snapshot) : undefined,
        )
      } catch (err) {
        setError(describeError(err))
      } finally {
        setSaving(false)
      }
    })()
  }

  function handleDuplicate() {
    if (!editor) return
    setEditor({
      kind: editor.kind,
      draft: { ...editor.draft, id: null, name: `${editor.draft.name} (копия)` },
    })
    setError("")
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSave(false)
  }

  useEffect(() => {
    saveRef.current = handleSave
    hasEditorRef.current = !!editor
  })

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        if (!hasEditorRef.current) return
        event.preventDefault()
        saveRef.current(false)
      } else if (event.key === "Escape" && hasEditorRef.current) {
        setEditor(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Левая панель: список и фильтры */}
      <aside className={editor ? "hidden lg:block" : "block"}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => switchTab("items")} className={chipClass(tab === "items")}>
              Вещи · {itemList.length}
            </button>
            <button type="button" onClick={() => switchTab("spells")} className={chipClass(tab === "spells")}>
              Заклинания · {spellList.length}
            </button>
            <button type="button" onClick={() => switchTab("abilities")} className={chipClass(tab === "abilities")}>
              Навыки · {abilityList.length}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                tab === "items"
                  ? "Поиск по вещам…"
                  : tab === "abilities"
                    ? "Поиск по навыкам…"
                    : "Поиск по заклинаниям…"
              }
              className={`${inputClass} flex-1`}
            />
            <button
              type="button"
              onClick={() => {
                setEditor(newEditor(tab))
                setError("")
              }}
              className="shrink-0 rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-500"
            >
              + Добавить
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setFilter("all")} className={chipClass(filter === "all")}>
              Все
            </button>
            <button type="button" onClick={() => setFilter("missing")} className={chipClass(filter === "missing")}>
              Без описания
            </button>
            <button type="button" onClick={() => setFilter("recent")} className={chipClass(filter === "recent")}>
              Недавно правленные
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {visible.length} {visible.length === 1 ? "запись" : "записей"}
            </span>
            {query && (
              <button type="button" onClick={() => setQuery("")} className="text-amber-400/80 hover:text-amber-200">
                Сбросить поиск
              </button>
            )}
          </div>

          {error && !editor && (
            <p className="rounded-lg border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1 lg:max-h-[calc(100vh-16rem)]">
            {visible.length === 0 ? (
              <p className="rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-8 text-center text-sm text-slate-500">
                {activeList.length === 0 ? "Каталог пуст — добавьте первую запись." : "Ничего не найдено."}
              </p>
            ) : (
              visible.map((record) => {
                const isItem = tab === "items"
                const isAbility = tab === "abilities"
                const item = record as CatalogItem
                const spell = record as CatalogSpell
                const ability = record as CatalogAbility
                const subtitle = isItem
                  ? `${item.category || DEFAULT_ITEM_CATEGORY} · ${formatWeight(item.weight)}`
                  : isAbility
                    ? abilityEffectLabel(ability.effectStat, ability.effectValue) || "Навык"
                    : `${spellLevelLabel(spell.level)}${spell.school ? ` · ${spell.school}` : ""}`
                return (
                  <button
                    key={record.id}
                    type="button"
                    onClick={() => selectRecord(record)}
                    className={
                      "w-full rounded-lg border p-2.5 text-left transition " +
                      (activeId === record.id
                        ? "border-amber-500 bg-amber-600/15"
                        : "border-slate-700 bg-slate-900/60 hover:border-amber-700/70")
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-amber-100">{record.name}</span>
                      <span className="shrink-0 text-[10px] uppercase tracking-wide text-slate-500">
                        {subtitle}
                      </span>
                    </div>
                    {record.description ? (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{record.description}</p>
                    ) : (
                      <p className="mt-0.5 text-[11px] italic text-amber-700/70">Без описания</p>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      </aside>

      {/* Правая панель: редактор */}
      <section className={editor ? "block" : "hidden lg:block"}>
        {editor ? (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/40 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber-500/70">
                  {editor.draft.id ? "Правка каталога" : "Новая запись"}
                </p>
                <h3 className="mt-1 text-lg font-bold text-amber-100">
                  {editor.kind === "item" ? "Вещь" : editor.kind === "ability" ? "Навык" : "Заклинание"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditor(null)}
                className="text-2xl leading-none text-amber-500/70 transition hover:text-amber-200"
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>

            <label className={labelClass}>
              Название *
              <input
                value={editor.draft.name}
                onChange={(event) => patchDraft({ name: event.target.value })}
                required
                maxLength={120}
                className={`${inputClass} mt-1`}
              />
            </label>

            {editor.kind === "item" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Категория
                  <input
                    value={editor.draft.category}
                    onChange={(event) => patchDraft({ category: event.target.value })}
                    list="catalog-item-categories"
                    maxLength={60}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className={labelClass}>
                  Вес за единицу (фнт)
                  <NumberField
                    value={editor.draft.weight}
                    onValueChange={(weight) => patchDraft({ weight })}
                    min={0}
                    max={9999}
                    allowDecimal
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>
            ) : editor.kind === "ability" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Влияние на характеристику
                  <select
                    value={editor.draft.effectStat}
                    onChange={(event) => patchDraft({ effectStat: event.target.value })}
                    className={`${inputClass} mt-1`}
                  >
                    {ABILITY_EFFECT_STATS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Значение эффекта
                  <NumberField
                    value={editor.draft.effectValue}
                    onValueChange={(effectValue) => patchDraft({ effectValue })}
                    allowNegative
                    min={-999}
                    max={999}
                    disabled={!editor.draft.effectStat}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={labelClass}>
                    Уровень
                    <select
                      value={editor.draft.level}
                      onChange={(event) => patchDraft({ level: Number(event.target.value) })}
                      className={`${inputClass} mt-1`}
                    >
                      {SPELL_LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {level === 0 ? "Заговор" : `${level} уровень`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Школа
                    <input
                      value={editor.draft.school}
                      onChange={(event) => patchDraft({ school: event.target.value })}
                      list="catalog-schools"
                      maxLength={40}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </div>
                <label className={labelClass}>
                  Ссылка на полное описание
                  <input
                    value={editor.draft.url}
                    onChange={(event) => patchDraft({ url: event.target.value })}
                    type="url"
                    maxLength={500}
                    placeholder="https://…"
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </>
            )}

            <label className={labelClass}>
              Описание
              <textarea
                value={editor.draft.description}
                onChange={(event) => patchDraft({ description: event.target.value })}
                rows={5}
                maxLength={2000}
                className={`${inputClass} mt-1 resize-y`}
              />
            </label>
            <div className="flex justify-end text-[11px] text-slate-500">
              {editor.draft.description.length}/2000
            </div>

            {error && (
              <p className="rounded-lg border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500 disabled:opacity-50"
              >
                {saving ? "Сохраняю…" : "Сохранить"}
              </button>
              <button
                type="button"
                onClick={() => void handleSave(true)}
                disabled={saving}
                className="rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-sm font-semibold text-amber-300 transition hover:border-amber-500 hover:text-amber-200 disabled:opacity-40"
              >
                Сохранить и далее
              </button>
              {editor.draft.id && (
                <button type="button" onClick={handleDuplicate} disabled={saving} className={buttonClass}>
                  Дублировать
                </button>
              )}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {editor.draft.id && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={saving}
                    className="rounded-lg px-3 py-2 text-sm text-red-400 transition hover:bg-red-950/60 hover:text-red-300 disabled:opacity-40"
                  >
                    Удалить
                  </button>
                )}
                <button type="button" onClick={() => setEditor(null)} className={buttonClass}>
                  Закрыть
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">Ctrl+S — сохранить. Esc — закрыть редактор.</p>
          </form>
        ) : (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-6 text-center">
            <p className="text-sm font-semibold text-slate-300">Выберите запись слева</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              Клик по карточке откроет её здесь для правки. Или создайте новую запись.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditor(newEditor(tab))
                setError("")
              }}
              className="mt-4 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500"
            >
              + {tab === "items" ? "Новая вещь" : "Новое заклинание"}
            </button>
          </div>
        )}
      </section>

      <datalist id="catalog-item-categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
      <datalist id="catalog-schools">
        {SPELL_SCHOOLS.map((school) => (
          <option key={school} value={school} />
        ))}
      </datalist>

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-2 text-sm text-slate-200 shadow-2xl shadow-black/60">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                const undo = toast.undo
                setToast(null)
                undo?.()
              }}
              className="rounded-md border border-amber-600/60 px-2 py-1 text-xs font-semibold text-amber-300 transition hover:border-amber-400 hover:text-amber-200"
            >
              Отменить
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-500 transition hover:text-slate-300"
            aria-label="Скрыть уведомление"
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
