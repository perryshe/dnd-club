"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import NumberField from "@/components/number-field"
import {
  deleteCatalogAbility,
  deleteCatalogBackground,
  deleteCatalogClass,
  deleteCatalogFeature,
  deleteCatalogItem,
  deleteCatalogRace,
  deleteCatalogSpell,
  deleteCatalogSubclass,
  saveCatalogAbility,
  saveCatalogBackground,
  saveCatalogClass,
  saveCatalogFeature,
  saveCatalogItem,
  saveCatalogRace,
  saveCatalogSpell,
  saveCatalogSubclass,
} from "@/lib/catalog-actions"
import { SPELL_LEVELS, SPELL_SCHOOLS, spellLevelLabel } from "@/lib/dnd-spells"
import { formatWeight } from "@/lib/inventory"
import { ABILITY_KEYS, SKILL_KEYS, SKILL_LABELS } from "@/lib/character-utils"
import {
  ABILITY_EFFECT_STATS,
  ABILITY_SHORT_LABELS,
  DEFAULT_ITEM_CATEGORY,
  abilityEffectLabel,
  classBonusLabel,
  raceBonusLabel,
  type CatalogAbility,
  type CatalogBackground,
  type CatalogClass,
  type CatalogFeature,
  type CatalogItem,
  type CatalogRace,
  type CatalogSpell,
  type CatalogSubclass,
} from "@/lib/catalog-types"

type Tab = "items" | "spells" | "abilities" | "races" | "classes" | "backgrounds" | "subclasses" | "features"
type EditorKind = "item" | "spell" | "ability" | "race" | "class" | "background" | "subclass" | "feature"
type Filter = "all" | "missing" | "recent"

/** Единый черновик для всех пяти каталогов: неиспользуемые поля игнорируются. */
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
  abilityBonuses: Record<string, number>
  speed: number
  size: string
  hitDie: string
  savingThrows: string[]
  skillOptions: string[]
  skillCount: number
  spellcastingAbility: string
  casterKind: CatalogClass["casterKind"]
  equipmentText: string
  goldDice: number
  goldSides: number
  goldMultiplier: number
  className: string
  subclass: string
  chosenLevel: number
  feature: string
}

type Editor = { kind: EditorKind; draft: Draft }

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

function formatKit(entries: { name: string; qty: number }[]): string {
  return entries.map((e) => (e.qty > 1 ? `${e.name}: ${e.qty}` : e.name)).join("\n")
}

function parseKit(text: string): { name: string; qty: number }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((line) => {
      const [nameRaw, qtyRaw] = line.split(":")
      const name = (nameRaw ?? "").trim().slice(0, 120)
      const qty = Math.max(1, Math.min(999, Math.floor(Number(qtyRaw) || 1)))
      return { name, qty }
    })
    .filter((entry) => entry.name)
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
    abilityBonuses: Object.fromEntries(ABILITY_KEYS.map((k) => [k, 0])),
    speed: 30,
    size: "Средний",
    hitDie: "d8",
    savingThrows: [],
    skillOptions: [],
    skillCount: 2,
    spellcastingAbility: "",
    casterKind: "none",
    equipmentText: "",
    goldDice: 0,
    goldSides: 4,
    goldMultiplier: 10,
    className: "",
    subclass: "",
    chosenLevel: 3,
    feature: "",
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

function draftFromRace(race: CatalogRace): Draft {
  return {
    ...blankDraft(),
    id: race.id,
    name: race.name,
    abilityBonuses: Object.fromEntries(ABILITY_KEYS.map((k) => [k, Number(race.abilityBonuses[k]) || 0])),
    speed: race.speed,
    size: race.size || "Средний",
    description: race.description,
  }
}

function draftFromClass(cls: CatalogClass): Draft {
  return {
    ...blankDraft(),
    id: cls.id,
    name: cls.name,
    hitDie: cls.hitDie || "d8",
    savingThrows: cls.savingThrows,
    skillOptions: cls.skillOptions,
    skillCount: cls.skillCount,
    spellcastingAbility: cls.spellcastingAbility,
    casterKind: cls.casterKind,
    equipmentText: formatKit(cls.startingEquipment),
    goldDice: cls.startingGold.dice,
    goldSides: cls.startingGold.sides,
    goldMultiplier: cls.startingGold.multiplier,
    description: cls.description,
  }
}

function draftFromBackground(bg: CatalogBackground): Draft {
  return {
    ...blankDraft(),
    id: bg.id,
    name: bg.name,
    skillOptions: bg.skillOptions,
    equipmentText: formatKit(bg.startingEquipment),
    feature: bg.feature,
    description: bg.description,
  }
}

function draftFromSubclass(sub: CatalogSubclass): Draft {
  return {
    ...blankDraft(),
    id: sub.id,
    name: sub.name,
    className: sub.className,
    chosenLevel: sub.chosenLevel,
    description: sub.description,
  }
}

function draftFromFeature(feature: CatalogFeature): Draft {
  return {
    ...blankDraft(),
    id: feature.id,
    name: feature.name,
    className: feature.className,
    subclass: feature.subclass,
    level: feature.level,
    effectStat: feature.effectStat,
    effectValue: feature.effectValue,
    description: feature.description,
  }
}

function editorFromRecord(kind: EditorKind, record: AnyRecord): Editor {
  if (kind === "race") return { kind, draft: draftFromRace(record as CatalogRace) }
  if (kind === "class") return { kind, draft: draftFromClass(record as CatalogClass) }
  if (kind === "background") return { kind, draft: draftFromBackground(record as CatalogBackground) }
  if (kind === "subclass") return { kind, draft: draftFromSubclass(record as CatalogSubclass) }
  if (kind === "feature") return { kind, draft: draftFromFeature(record as CatalogFeature) }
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

function kindForTab(tab: Tab): EditorKind {
  return tab === "items" ? "item"
    : tab === "abilities" ? "ability"
      : tab === "races" ? "race"
        : tab === "classes" ? "class"
          : tab === "backgrounds" ? "background"
            : tab === "subclasses" ? "subclass"
              : tab === "features" ? "feature" : "spell"
}

function tabForKind(kind: EditorKind): Tab {
  return kind === "item" ? "items"
    : kind === "ability" ? "abilities"
      : kind === "race" ? "races"
        : kind === "class" ? "classes"
          : kind === "background" ? "backgrounds"
            : kind === "subclass" ? "subclasses"
              : kind === "feature" ? "features" : "spells"
}

function newEditor(tab: Tab): Editor {
  return { kind: kindForTab(tab), draft: blankDraft() }
}

type AnyRecord =
  | CatalogItem
  | CatalogSpell
  | CatalogAbility
  | CatalogRace
  | CatalogClass
  | CatalogBackground
  | CatalogSubclass
  | CatalogFeature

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
    if (kind === "races") {
      const race = record as CatalogRace
      return `${race.name} ${race.description} ${raceBonusLabel(race.abilityBonuses)}`.toLowerCase().includes(needle)
    }
    if (kind === "classes") {
      const cls = record as CatalogClass
      return `${cls.name} ${cls.description} ${classBonusLabel(cls)}`.toLowerCase().includes(needle)
    }
    if (kind === "backgrounds") {
      const bg = record as CatalogBackground
      return `${bg.name} ${bg.description} ${bg.feature} ${bg.skillOptions.join(" ")}`.toLowerCase().includes(needle)
    }
    if (kind === "subclasses") {
      const sub = record as CatalogSubclass
      return `${sub.name} ${sub.className} ${sub.description}`.toLowerCase().includes(needle)
    }
    if (kind === "features") {
      const f = record as CatalogFeature
      return `${f.name} ${f.className} ${f.subclass} ${f.description} ${f.level}`.toLowerCase().includes(needle)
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

function formDataForDraft(kind: EditorKind, draft: Draft): FormData {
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
  } else if (kind === "race") {
    formData.set("abilityBonuses", JSON.stringify(draft.abilityBonuses))
    formData.set("speed", String(draft.speed))
    formData.set("size", draft.size)
  } else if (kind === "class") {
    formData.set("hitDie", draft.hitDie)
    formData.set("savingThrows", JSON.stringify(draft.savingThrows))
    formData.set("skillOptions", JSON.stringify(draft.skillOptions))
    formData.set("skillCount", String(draft.skillCount))
    formData.set("spellcastingAbility", draft.spellcastingAbility)
    formData.set("casterKind", draft.casterKind)
    formData.set("startingEquipment", JSON.stringify(parseKit(draft.equipmentText)))
    formData.set("startingGold", JSON.stringify({
      dice: draft.goldDice,
      sides: draft.goldSides,
      multiplier: draft.goldMultiplier,
    }))
  } else if (kind === "background") {
    formData.set("skillOptions", JSON.stringify(draft.skillOptions))
    formData.set("startingEquipment", JSON.stringify(parseKit(draft.equipmentText)))
    formData.set("feature", draft.feature)
  } else if (kind === "subclass") {
    formData.set("className", draft.className)
    formData.set("chosenLevel", String(draft.chosenLevel))
  } else if (kind === "feature") {
    formData.set("className", draft.className)
    formData.set("subclass", draft.subclass)
    formData.set("level", String(draft.level))
    formData.set("effectStat", draft.effectStat)
    formData.set("effectValue", String(draft.effectValue))
  } else {
    formData.set("level", String(draft.level))
    formData.set("school", draft.school)
    formData.set("url", draft.url)
  }
  return formData
}

async function saveDraft(kind: EditorKind, formData: FormData): Promise<{ id: string; name: string }> {
  if (kind === "item") return saveCatalogItem(formData)
  if (kind === "ability") return saveCatalogAbility(formData)
  if (kind === "race") return saveCatalogRace(formData)
  if (kind === "class") return saveCatalogClass(formData)
  if (kind === "background") return saveCatalogBackground(formData)
  if (kind === "subclass") return saveCatalogSubclass(formData)
  if (kind === "feature") return saveCatalogFeature(formData)
  return saveCatalogSpell(formData)
}

async function deleteByKind(kind: EditorKind, id: string) {
  if (kind === "item") return deleteCatalogItem(id)
  if (kind === "ability") return deleteCatalogAbility(id)
  if (kind === "race") return deleteCatalogRace(id)
  if (kind === "class") return deleteCatalogClass(id)
  if (kind === "background") return deleteCatalogBackground(id)
  if (kind === "subclass") return deleteCatalogSubclass(id)
  if (kind === "feature") return deleteCatalogFeature(id)
  return deleteCatalogSpell(id)
}

function recordFromDraft(kind: EditorKind, draft: Draft, id: string, name: string): AnyRecord {
  const now = new Date().toISOString()
  if (kind === "race") {
    return {
      id, name: name.trim(), abilityBonuses: draft.abilityBonuses,
      speed: draft.speed, size: draft.size.trim() || "Средний",
      description: draft.description.trim(), updatedAt: now,
    }
  }
  if (kind === "class") {
    return {
      id, name: name.trim(), hitDie: draft.hitDie,
      savingThrows: draft.savingThrows, skillOptions: draft.skillOptions,
      skillCount: draft.skillCount, spellcastingAbility: draft.spellcastingAbility,
      casterKind: draft.casterKind, startingEquipment: parseKit(draft.equipmentText),
      startingGold: { dice: draft.goldDice, sides: draft.goldSides, multiplier: draft.goldMultiplier },
      description: draft.description.trim(), updatedAt: now,
    }
  }
  if (kind === "background") {
    return {
      id, name: name.trim(), skillOptions: draft.skillOptions,
      startingEquipment: parseKit(draft.equipmentText), feature: draft.feature.trim(),
      description: draft.description.trim(), updatedAt: now,
    }
  }
  if (kind === "subclass") {
    return {
      id, name: name.trim(), className: draft.className.trim(),
      chosenLevel: draft.chosenLevel, description: draft.description.trim(), updatedAt: now,
    }
  }
  if (kind === "feature") {
    return {
      id, name: name.trim(), className: draft.className.trim(), subclass: draft.subclass.trim(),
      level: draft.level, effectStat: draft.effectStat,
      effectValue: draft.effectStat ? draft.effectValue : 0,
      description: draft.description.trim(), updatedAt: now,
    }
  }
  if (kind === "item") {
    return {
      id, name: name.trim(), category: draft.category.trim() || DEFAULT_ITEM_CATEGORY,
      weight: draft.weight, description: draft.description.trim(), updatedAt: now,
    }
  }
  if (kind === "ability") {
    return {
      id, name: name.trim(), description: draft.description.trim(),
      effectStat: draft.effectStat, effectValue: draft.effectStat ? draft.effectValue : 0,
      updatedAt: now,
    }
  }
  return {
    id, name: name.trim(), level: draft.level, school: draft.school.trim(),
    description: draft.description.trim(), url: draft.url.trim(), updatedAt: now,
  }
}

export default function CatalogAdmin({
  items,
  spells,
  abilities = [],
  races = [],
  classes = [],
  backgrounds = [],
  subclasses = [],
  features = [],
}: {
  items: CatalogItem[]
  spells: CatalogSpell[]
  abilities?: CatalogAbility[]
  races?: CatalogRace[]
  classes?: CatalogClass[]
  backgrounds?: CatalogBackground[]
  subclasses?: CatalogSubclass[]
  features?: CatalogFeature[]
}) {
  const [tab, setTab] = useState<Tab>("items")
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [itemList, setItemList] = useState<CatalogItem[]>(items)
  const [spellList, setSpellList] = useState<CatalogSpell[]>(spells)
  const [abilityList, setAbilityList] = useState<CatalogAbility[]>(abilities)
  const [raceList, setRaceList] = useState<CatalogRace[]>(races)
  const [classList, setClassList] = useState<CatalogClass[]>(classes)
  const [backgroundList, setBackgroundList] = useState<CatalogBackground[]>(backgrounds)
  const [subclassList, setSubclassList] = useState<CatalogSubclass[]>(subclasses)
  const [featureList, setFeatureList] = useState<CatalogFeature[]>(features)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<Toast>(null)

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveRef = useRef<(advance: boolean) => void>(() => {})
  const hasEditorRef = useRef(false)

  const activeList: AnyRecord[] =
    tab === "items" ? itemList
      : tab === "abilities" ? abilityList
        : tab === "races" ? raceList
          : tab === "classes" ? classList
            : tab === "backgrounds" ? backgroundList
              : tab === "subclasses" ? subclassList
                : tab === "features" ? featureList : spellList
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
    setEditor(editorFromRecord(kindForTab(tab), record))
    setError("")
  }

  function applySavedRecord(kind: EditorKind, saved: { id: string; name: string }, draft: Draft): AnyRecord[] {
    const record = recordFromDraft(kind, draft, saved.id, saved.name)
    const replace = <T extends AnyRecord>(list: T[], next: AnyRecord): T[] =>
      draft.id
        ? list.map((existing) => (existing.id === saved.id ? (next as T) : existing))
        : [...list, next as T]

    if (kind === "item") {
      const next = replace(itemList, record) as CatalogItem[]
      setItemList(next)
      return next
    }
    if (kind === "ability") {
      const next = replace(abilityList, record) as CatalogAbility[]
      setAbilityList(next)
      return next
    }
    if (kind === "race") {
      const next = replace(raceList, record) as CatalogRace[]
      setRaceList(next)
      return next
    }
    if (kind === "class") {
      const next = replace(classList, record) as CatalogClass[]
      setClassList(next)
      return next
    }
    if (kind === "background") {
      const next = replace(backgroundList, record) as CatalogBackground[]
      setBackgroundList(next)
      return next
    }
    if (kind === "subclass") {
      const next = replace(subclassList, record) as CatalogSubclass[]
      setSubclassList(next)
      return next
    }
    if (kind === "feature") {
      const next = replace(featureList, record) as CatalogFeature[]
      setFeatureList(next)
      return next
    }
    const next = replace(spellList, record) as CatalogSpell[]
    setSpellList(next)
    return next
  }

  async function handleSave(advance: boolean) {
    if (!editor || saving) return
    const { kind, draft } = editor
    if (!draft.name.trim()) {
      setError("Укажите название")
      return
    }

    setSaving(true)
    setError("")
    try {
      const saved = await saveDraft(kind, formDataForDraft(kind, draft))
      const nextList = applySavedRecord(kind, saved, draft)

      if (advance) {
        const listTab = tabForKind(kind)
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

  async function restoreRecord(kind: EditorKind, record: AnyRecord) {
    try {
      const saved = await saveDraft(kind, formDataForDraft(kind, editorFromRecord(kind, record).draft))
      applySavedRecord(kind, saved, { ...editorFromRecord(kind, record).draft, id: null })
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

    const activeList: AnyRecord[] = tab === "items" ? itemList : tab === "abilities" ? abilityList
      : tab === "races" ? raceList : tab === "classes" ? classList
        : tab === "backgrounds" ? backgroundList : tab === "subclasses" ? subclassList
          : tab === "features" ? featureList : spellList
    const snapshot: AnyRecord | undefined = activeList.find((record) => record.id === recordId)

    setSaving(true)
    setError("")
    void (async () => {
      try {
        await deleteByKind(kind, recordId)
        if (kind === "item") setItemList((prev) => prev.filter((item) => item.id !== recordId))
        else if (kind === "ability") setAbilityList((prev) => prev.filter((a) => a.id !== recordId))
        else if (kind === "race") setRaceList((prev) => prev.filter((r) => r.id !== recordId))
        else if (kind === "class") setClassList((prev) => prev.filter((c) => c.id !== recordId))
        else if (kind === "background") setBackgroundList((prev) => prev.filter((b) => b.id !== recordId))
        else if (kind === "subclass") setSubclassList((prev) => prev.filter((s) => s.id !== recordId))
        else if (kind === "feature") setFeatureList((prev) => prev.filter((f) => f.id !== recordId))
        else setSpellList((prev) => prev.filter((spell) => spell.id !== recordId))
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
            <button type="button" onClick={() => switchTab("races")} className={chipClass(tab === "races")}>
              Расы · {raceList.length}
            </button>
            <button type="button" onClick={() => switchTab("classes")} className={chipClass(tab === "classes")}>
              Классы · {classList.length}
            </button>
            <button type="button" onClick={() => switchTab("items")} className={chipClass(tab === "items")}>
              Вещи · {itemList.length}
            </button>
            <button type="button" onClick={() => switchTab("spells")} className={chipClass(tab === "spells")}>
              Заклинания · {spellList.length}
            </button>
            <button type="button" onClick={() => switchTab("abilities")} className={chipClass(tab === "abilities")}>
              Навыки · {abilityList.length}
            </button>
            <button type="button" onClick={() => switchTab("backgrounds")} className={chipClass(tab === "backgrounds")}>
              Предыстории · {backgroundList.length}
            </button>
            <button type="button" onClick={() => switchTab("subclasses")} className={chipClass(tab === "subclasses")}>
              Подклассы · {subclassList.length}
            </button>
            <button type="button" onClick={() => switchTab("features")} className={chipClass(tab === "features")}>
              Фичи · {featureList.length}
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
                    : tab === "races"
                      ? "Поиск по расам…"
                      : tab === "classes"
                        ? "Поиск по классам…"
                        : tab === "backgrounds"
                          ? "Поиск по историям персонажей…"
                          : tab === "subclasses"
                            ? "Поиск по подклассам…"
                            : tab === "features"
                              ? "Поиск по фичам…"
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
                const item = record as CatalogItem
                const spell = record as CatalogSpell
                const ability = record as CatalogAbility
                const race = record as CatalogRace
                const cls = record as CatalogClass
                const bg = record as CatalogBackground
                const sub = record as CatalogSubclass
                const feature = record as CatalogFeature
                const subtitle =
                  tab === "items"
                    ? `${item.category || DEFAULT_ITEM_CATEGORY} · ${formatWeight(item.weight)}`
                    : tab === "abilities"
                      ? abilityEffectLabel(ability.effectStat, ability.effectValue) || "Навык"
                      : tab === "races"
                        ? raceBonusLabel(race.abilityBonuses) || `${race.speed} фт`
                        : tab === "classes"
                          ? `${cls.hitDie} · ${cls.casterKind}`
                          : tab === "backgrounds"
                            ? bg.skillOptions.map((k) => SKILL_LABELS[k] ?? k).join(", ") || "История"
                            : tab === "subclasses"
                              ? `${sub.className} · ур. ${sub.chosenLevel}`
                              : tab === "features"
                                ? `${feature.className || "Все"} · ур. ${feature.level}`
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
                  {editor.kind === "item" ? "Вещь"
                    : editor.kind === "ability" ? "Навык"
                      : editor.kind === "race" ? "Раса"
                        : editor.kind === "class" ? "Класс"
                          : editor.kind === "background" ? "Предыстория"
                            : editor.kind === "subclass" ? "Подкласс"
                              : editor.kind === "feature" ? "Умение по уровню"
                                : "Заклинание"}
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
            ) : editor.kind === "race" ? (
              <>
                <div>
                  <p className={labelClass}>Бонусы к характеристикам</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {ABILITY_KEYS.map((key) => (
                      <label key={key} className="text-[11px] text-slate-400">
                        {ABILITY_SHORT_LABELS[key]}
                        <NumberField
                          value={editor.draft.abilityBonuses[key] || 0}
                          onValueChange={(value) =>
                            patchDraft({ abilityBonuses: { ...editor.draft.abilityBonuses, [key]: value } })
                          }
                          allowNegative
                          min={-20}
                          max={20}
                          className={`${inputClass} mt-1 px-2 text-center`}
                        />
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={labelClass}>
                    Скорость (фт)
                    <NumberField
                      value={editor.draft.speed}
                      onValueChange={(speed) => patchDraft({ speed })}
                      min={0}
                      max={120}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className={labelClass}>
                    Размер
                    <input
                      value={editor.draft.size}
                      onChange={(event) => patchDraft({ size: event.target.value })}
                      maxLength={40}
                      placeholder="Средний, Маленький…"
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </div>
              </>
            ) : editor.kind === "class" ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className={labelClass}>
                    Кость хитов
                    <select
                      value={editor.draft.hitDie}
                      onChange={(event) => patchDraft({ hitDie: event.target.value })}
                      className={`${inputClass} mt-1`}
                    >
                      {["d6", "d8", "d10", "d12"].map((die) => (
                        <option key={die} value={die}>{die}</option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Магическая характеристика
                    <select
                      value={editor.draft.spellcastingAbility}
                      onChange={(event) => patchDraft({ spellcastingAbility: event.target.value })}
                      className={`${inputClass} mt-1`}
                    >
                      <option value="">Нет</option>
                      {ABILITY_KEYS.map((key) => (
                        <option key={key} value={key}>{ABILITY_SHORT_LABELS[key]}</option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Тип заклинателя
                    <select
                      value={editor.draft.casterKind}
                      onChange={(event) =>
                        patchDraft({ casterKind: event.target.value as CatalogClass["casterKind"] })
                      }
                      className={`${inputClass} mt-1`}
                    >
                      <option value="none">Нет</option>
                      <option value="full">Полный</option>
                      <option value="half">Половина</option>
                      <option value="warlock">Колдун</option>
                    </select>
                  </label>
                </div>
                <div>
                  <p className={labelClass}>Спасброски</p>
                  <div className="flex flex-wrap gap-2">
                    {ABILITY_KEYS.map((key) => (
                      <label key={key} className="flex items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={editor.draft.savingThrows.includes(key)}
                          onChange={(event) =>
                            patchDraft({
                              savingThrows: event.target.checked
                                ? [...editor.draft.savingThrows, key]
                                : editor.draft.savingThrows.filter((k) => k !== key),
                            })
                          }
                          className="accent-amber-500"
                        />
                        {ABILITY_SHORT_LABELS[key]}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={labelClass}>Навыки на выбор</p>
                    <label className="flex items-center gap-2 text-xs text-slate-400">
                      Выбрать
                      <NumberField
                        value={editor.draft.skillCount}
                        onValueChange={(skillCount) => patchDraft({ skillCount })}
                        min={0}
                        max={8}
                        className={`${inputClass} w-16 px-2 py-1`}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {SKILL_KEYS.map((key) => (
                      <label key={key} className="flex items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={editor.draft.skillOptions.includes(key)}
                          onChange={(event) =>
                            patchDraft({
                              skillOptions: event.target.checked
                                ? [...editor.draft.skillOptions, key]
                                : editor.draft.skillOptions.filter((k) => k !== key),
                            })
                          }
                          className="accent-amber-500"
                        />
                        {SKILL_LABELS[key] ?? key}
                      </label>
                    ))}
                  </div>
                </div>
                <label className={labelClass}>
                  Стартовый набор (по строке: «Название» или «Название: 2»)
                  <textarea
                    value={editor.draft.equipmentText}
                    onChange={(event) => patchDraft({ equipmentText: event.target.value })}
                    rows={5}
                    className={`${inputClass} mt-1 resize-y font-mono text-xs`}
                  />
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <label className={labelClass}>
                    Золото: кубиков
                    <NumberField
                      value={editor.draft.goldDice}
                      onValueChange={(goldDice) => patchDraft({ goldDice })}
                      min={0}
                      max={20}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className={labelClass}>
                    d
                    <NumberField
                      value={editor.draft.goldSides}
                      onValueChange={(goldSides) => patchDraft({ goldSides })}
                      min={2}
                      max={100}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className={labelClass}>
                    × зм
                    <NumberField
                      value={editor.draft.goldMultiplier}
                      onValueChange={(goldMultiplier) => patchDraft({ goldMultiplier })}
                      min={0}
                      max={1000}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </div>
              </>
            ) : editor.kind === "background" ? (
              <>
                <label className={labelClass}>
                  Черта предыстории
                  <input
                    value={editor.draft.feature}
                    onChange={(event) => patchDraft({ feature: event.target.value })}
                    maxLength={200}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <div>
                  <p className={labelClass}>Навыки предыстории</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {SKILL_KEYS.map((key) => (
                      <label key={key} className="flex items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={editor.draft.skillOptions.includes(key)}
                          onChange={(event) =>
                            patchDraft({
                              skillOptions: event.target.checked
                                ? [...editor.draft.skillOptions, key]
                                : editor.draft.skillOptions.filter((k) => k !== key),
                            })
                          }
                          className="accent-amber-500"
                        />
                        {SKILL_LABELS[key] ?? key}
                      </label>
                    ))}
                  </div>
                </div>
                <label className={labelClass}>
                  Стартовое снаряжение (по строке: «Название» или «Название: 2»)
                  <textarea
                    value={editor.draft.equipmentText}
                    onChange={(event) => patchDraft({ equipmentText: event.target.value })}
                    rows={4}
                    className={`${inputClass} mt-1 resize-y font-mono text-xs`}
                  />
                </label>
              </>
            ) : editor.kind === "subclass" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Класс
                  <input
                    value={editor.draft.className}
                    onChange={(event) => patchDraft({ className: event.target.value })}
                    list="catalog-classes"
                    maxLength={120}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className={labelClass}>
                  Выбирается на уровне
                  <NumberField
                    value={editor.draft.chosenLevel}
                    onValueChange={(chosenLevel) => patchDraft({ chosenLevel })}
                    min={1}
                    max={20}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>
            ) : editor.kind === "feature" ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className={labelClass}>
                    Класс (пусто — для всех)
                    <input
                      value={editor.draft.className}
                      onChange={(event) => patchDraft({ className: event.target.value })}
                      list="catalog-classes"
                      maxLength={120}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className={labelClass}>
                    Подкласс (пусто — классовое)
                    <input
                      value={editor.draft.subclass}
                      onChange={(event) => patchDraft({ subclass: event.target.value })}
                      list="catalog-subclasses"
                      maxLength={120}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className={labelClass}>
                    Уровень
                    <NumberField
                      value={editor.draft.level}
                      onValueChange={(level) => patchDraft({ level })}
                      min={1}
                      max={20}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </div>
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
              </>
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
              + {tab === "items" ? "Новая вещь"
                : tab === "races" ? "Новая раса"
                  : tab === "classes" ? "Новый класс"
                    : tab === "abilities" ? "Новый навык"
                      : tab === "backgrounds" ? "Новая история"
                        : tab === "subclasses" ? "Новый подкласс"
                          : tab === "features" ? "Новое умение"
                            : "Новое заклинание"}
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
      <datalist id="catalog-classes">
        {classList.map((cls) => (
          <option key={cls.id} value={cls.name} />
        ))}
      </datalist>
      <datalist id="catalog-subclasses">
        {subclassList.map((sub) => (
          <option key={sub.id} value={sub.name} />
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
