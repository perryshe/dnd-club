"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  deleteCatalogItem,
  deleteCatalogSpell,
  saveCatalogItem,
  saveCatalogSpell,
} from "@/lib/catalog-actions"
import { SPELL_LEVELS, SPELL_SCHOOLS, spellLevelLabel } from "@/lib/dnd-spells"
import { formatWeight } from "@/lib/inventory"
import {
  DEFAULT_ITEM_CATEGORY,
  type CatalogItem,
  type CatalogSpell,
} from "@/lib/catalog-types"

type Tab = "items" | "spells"

type EditorState =
  | { kind: "item"; record: CatalogItem | null }
  | { kind: "spell"; record: CatalogSpell | null }

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
const labelClass = "block text-xs text-slate-400"
const chipClass = (active: boolean) =>
  "rounded-full border px-3 py-1 text-xs font-semibold transition " +
  (active
    ? "border-amber-500 bg-amber-600/30 text-amber-100"
    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-amber-700/70 hover:text-amber-200")

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "Не удалось сохранить изменения"
}

export default function CatalogAdmin({
  items,
  spells,
}: {
  items: CatalogItem[]
  spells: CatalogSpell[]
}) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>("items")
  const [query, setQuery] = useState("")
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  const needle = query.trim().toLowerCase()
  const matches = (text: string) => !needle || text.toLowerCase().includes(needle)

  const visibleItems = items
    .filter((item) => matches(`${item.name} ${item.category} ${item.description}`))
    .sort(
      (a, b) =>
        (a.category || DEFAULT_ITEM_CATEGORY).localeCompare(
          b.category || DEFAULT_ITEM_CATEGORY,
          "ru",
        ) || a.name.localeCompare(b.name, "ru"),
    )

  const visibleSpells = spells
    .filter((spell) => matches(`${spell.name} ${spell.school} ${spell.description}`))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "ru"))

  const categories = Array.from(
    new Set([...items.map((item) => item.category || DEFAULT_ITEM_CATEGORY), DEFAULT_ITEM_CATEGORY]),
  ).sort((a, b) => a.localeCompare(b, "ru"))

  function closeEditor() {
    setEditor(null)
    setError("")
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor) return
    const formData = new FormData(event.currentTarget)
    const action = editor.kind === "item" ? saveCatalogItem : saveCatalogSpell

    setSaving(true)
    setError("")
    void (async () => {
      try {
        await action(formData)
        setEditor(null)
        router.refresh()
      } catch (err) {
        setError(describeError(err))
      } finally {
        setSaving(false)
      }
    })()
  }

  function handleDelete(kind: Tab, record: CatalogItem | CatalogSpell) {
    if (!window.confirm(`Удалить «${record.name}» из каталога?`)) return
    setSaving(true)
    setError("")
    void (async () => {
      try {
        if (kind === "items") {
          await deleteCatalogItem(record.id)
        } else {
          await deleteCatalogSpell(record.id)
        }
        router.refresh()
      } catch (err) {
        setError(describeError(err))
      } finally {
        setSaving(false)
      }
    })()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setTab("items")
            setQuery("")
          }}
          className={chipClass(tab === "items")}
        >
          Вещи · {items.length}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("spells")
            setQuery("")
          }}
          className={chipClass(tab === "spells")}
        >
          Заклинания · {spells.length}
        </button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tab === "items" ? "Поиск по вещам…" : "Поиск по заклинаниям…"}
          className={`${inputClass} sm:flex-1`}
        />
        <button
          type="button"
          onClick={() => {
            setEditor(tab === "items" ? { kind: "item", record: null } : { kind: "spell", record: null })
            setError("")
          }}
          className="shrink-0 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500"
        >
          {tab === "items" ? "+ Новая вещь" : "+ Новое заклинание"}
        </button>
      </div>

      {error && !editor && (
        <p className="rounded-lg border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {tab === "items" ? (
        visibleItems.length === 0 ? (
          <p className="rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-8 text-center text-sm text-slate-500">
            {items.length === 0 ? "Каталог пуст — добавьте первую вещь." : "Ничего не найдено."}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-700 bg-slate-900/60 p-3 transition hover:border-amber-700/70"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditor({ kind: "item", record: item })
                      setError("")
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-semibold text-amber-100">{item.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {item.category || DEFAULT_ITEM_CATEGORY} · {formatWeight(item.weight)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete("items", item)}
                    disabled={saving}
                    aria-label={`Удалить ${item.name}`}
                    className="shrink-0 rounded px-2 py-1 text-xs text-red-400 transition hover:bg-red-950/60 hover:text-red-300 disabled:opacity-40"
                  >
                    Удалить
                  </button>
                </div>
                {item.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.description}</p>
                )}
              </div>
            ))}
          </div>
        )
      ) : visibleSpells.length === 0 ? (
        <p className="rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-8 text-center text-sm text-slate-500">
          {spells.length === 0 ? "Каталог пуст — добавьте первое заклинание." : "Ничего не найдено."}
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {visibleSpells.map((spell) => (
            <div
              key={spell.id}
              className="rounded-lg border border-slate-700 bg-slate-900/60 p-3 transition hover:border-amber-700/70"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditor({ kind: "spell", record: spell })
                    setError("")
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-sm font-semibold text-amber-100">{spell.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {spellLevelLabel(spell.level)}
                    {spell.school ? ` · ${spell.school}` : ""}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete("spells", spell)}
                  disabled={saving}
                  aria-label={`Удалить ${spell.name}`}
                  className="shrink-0 rounded px-2 py-1 text-xs text-red-400 transition hover:bg-red-950/60 hover:text-red-300 disabled:opacity-40"
                >
                  Удалить
                </button>
              </div>
              {spell.description && (
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{spell.description}</p>
              )}
            </div>
          ))}
        </div>
      )}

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

      {editor && (
        <div
          className="fixed inset-0 z-[70] overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editor.kind === "item" ? "Редактор вещи" : "Редактор заклинания"}
          onClick={closeEditor}
        >
          <div
            className="mx-auto my-4 w-full max-w-xl overflow-hidden rounded-2xl border border-amber-700/60 bg-gradient-to-b from-amber-950 via-amber-950/95 to-slate-950 shadow-2xl shadow-black/70 sm:my-8"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="h-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
            <form
              key={editor.record?.id ?? "new"}
              onSubmit={handleSubmit}
              className="space-y-3 px-4 py-4 sm:px-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber-500/70">
                    {editor.record ? "Правка каталога" : "Новая запись"}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-bold text-amber-100">
                    {editor.kind === "item" ? "Вещь" : "Заклинание"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeEditor}
                  className="text-2xl leading-none text-amber-500/70 transition hover:text-amber-200"
                  aria-label="Закрыть"
                >
                  ×
                </button>
              </div>

              {editor.record && (
                <input type="hidden" name="id" value={editor.record.id} />
              )}

              <label className={labelClass}>
                Название *
                <input
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editor.record?.name ?? ""}
                  className={`${inputClass} mt-1`}
                />
              </label>

              {editor.kind === "item" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={labelClass}>
                    Категория
                    <input
                      name="category"
                      list="catalog-item-categories"
                      maxLength={60}
                      defaultValue={
                        editor.record?.category ?? DEFAULT_ITEM_CATEGORY
                      }
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className={labelClass}>
                    Вес за единицу (фнт)
                    <input
                      name="weight"
                      type="number"
                      min={0}
                      max={9999}
                      step={0.01}
                      defaultValue={editor.record?.weight ?? 0}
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
                        name="level"
                        defaultValue={editor.record?.level ?? 0}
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
                        name="school"
                        list="catalog-schools"
                        maxLength={40}
                        defaultValue={editor.record?.school ?? ""}
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                  </div>
                  <label className={labelClass}>
                    Ссылка на полное описание
                    <input
                      name="url"
                      type="url"
                      maxLength={500}
                      placeholder="https://…"
                      defaultValue={editor.record?.url ?? ""}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </>
              )}

              <label className={labelClass}>
                Описание
                <textarea
                  name="description"
                  rows={4}
                  maxLength={2000}
                  defaultValue={editor.record?.description ?? ""}
                  className={`${inputClass} mt-1 resize-y`}
                />
              </label>

              {error && (
                <p className="rounded-lg border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500 disabled:opacity-50"
                >
                  {saving ? "Сохраняю…" : "Сохранить"}
                </button>
              </div>

              {editor.record && (
                <p className="text-[11px] text-amber-200/40">
                  Удаление — кнопкой на карточке в списке.
                </p>
              )}
            </form>
            <div className="h-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
          </div>
        </div>
      )}
    </div>
  )
}
