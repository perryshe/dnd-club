"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createCharacter, updateCharacter } from "@/lib/character-actions"
import { abilityModifier } from "@/lib/character-utils"
import { generateBaseCharacter, findCatalogEntry, type GenerationMode } from "@/lib/character-generator"
import { STANDARD_RACES, STANDARD_CLASSES } from "@/lib/dnd-races-classes"
import { getBackgrounds } from "@/lib/dnd-backgrounds"
import { getSubclasses } from "@/lib/dnd-subclasses"
import { getFeatures, mergeAutoFeatures, normalizeClassName } from "@/lib/dnd-features"
import { normalizeRaceBonuses, deriveCharacterSnapshot } from "@/lib/character-derivation"
import { classSelectionPatch, raceSelectionPatch, type CatalogBonusPatch } from "@/lib/catalog-bonuses"
import { proficiencyBonusForLevel, spellSlotsForClassLevel } from "@/lib/dnd-progression"
import {
  raceBonusLabel,
  classBonusLabel,
  type CatalogBackground,
  type CatalogClass,
  type CatalogFeature,
  type CatalogRace,
  type CatalogSubclass,
} from "@/lib/catalog-types"
import CatalogSelect from "@/components/catalog-select"
import BonusApplyConfirm from "@/components/bonus-apply-confirm"
import NumberField from "@/components/number-field"
import InventoryEditor from "@/components/inventory-editor"
import SpellEditor from "@/components/spell-editor"
import AbilityEditor from "@/components/ability-editor"
import { inventoryWeight, normalizeInventory, type InventoryItem } from "@/lib/inventory"
import { carryingCapacity, effectiveSpeed, encumbranceStatus } from "@/lib/encumbrance"
import { applyAbilityEffect, normalizeAbilities, type CharacterAbility } from "@/lib/character-abilities"
import type { CatalogAbility, CatalogItem, CatalogSpell } from "@/lib/catalog-types"
import {
  legacySpellsToEntries,
  normalizeSpellEntries,
  type SpellEntry,
} from "@/lib/dnd-spells"

const ABILITIES = [
  { label: "СИЛ", name: "str" },
  { label: "ЛВК", name: "dex" },
  { label: "ВЫН", name: "con" },
  { label: "ИНТ", name: "int" },
  { label: "МДР", name: "wis" },
  { label: "ХАР", name: "cha" },
]

const SAVING_THROWS = [
  { label: "Сила", name: "str", ability: "str" },
  { label: "Ловкость", name: "dex", ability: "dex" },
  { label: "Выносливость", name: "con", ability: "con" },
  { label: "Интеллект", name: "int", ability: "int" },
  { label: "Мудрость", name: "wis", ability: "wis" },
  { label: "Харизма", name: "cha", ability: "cha" },
]

const SKILLS = [
  { label: "Акробатика", name: "acrobatics", ability: "dex" },
  { label: "Анализ", name: "investigation", ability: "int" },
  { label: "Атлетика", name: "athletics", ability: "str" },
  { label: "Внимательность", name: "perception", ability: "wis" },
  { label: "Выживание", name: "survival", ability: "wis" },
  { label: "Выступление", name: "performance", ability: "cha" },
  { label: "Запугивание", name: "intimidation", ability: "cha" },
  { label: "История", name: "history", ability: "int" },
  { label: "Ловкость рук", name: "sleight_of_hand", ability: "dex" },
  { label: "Магия", name: "arcana", ability: "int" },
  { label: "Медицина", name: "medicine", ability: "wis" },
  { label: "Обман", name: "deception", ability: "cha" },
  { label: "Природа", name: "nature", ability: "int" },
  { label: "Проницательность", name: "insight", ability: "wis" },
  { label: "Религия", name: "religion", ability: "int" },
  { label: "Скрытность", name: "stealth", ability: "dex" },
  { label: "Убеждение", name: "persuasion", ability: "cha" },
  { label: "Уход за животными", name: "animal_handling", ability: "wis" },
]

function parseSheet(sheet: Record<string, any>, field: string, def: any = {}) {
  return sheet?.[field] ?? def
}

const POINT_BUY_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 }
const POINT_BUY_BUDGET = 27
type FormGenMode = GenerationMode | "pointbuy-manual"

function pointBuyTotal(scores: Record<string, number>): number {
  return ABILITIES.reduce((sum, a) => sum + (POINT_BUY_COST[scores[a.name]] ?? 0), 0)
}

function buildBackgroundItems(
  kit: { name: string; qty: number }[],
  catalog: CatalogItem[],
): InventoryItem[] {
  return normalizeInventory(
    kit.map((entry) => {
      const match = catalog.find(
        (item) => item.name.toLowerCase().trim() === entry.name.toLowerCase().trim(),
      )
      return {
        name: entry.name,
        qty: entry.qty,
        note: match?.description ?? "",
        weight: match?.weight ?? 0,
        equipped: false,
      }
    }),
  )
}

type Props = {
  slug: string
  character?: any
  inputClass?: string
  btnClass?: string
  btnHoverClass?: string
  catalogItems?: CatalogItem[]
  catalogSpells?: CatalogSpell[]
  catalogAbilities?: CatalogAbility[]
  catalogRaces?: CatalogRace[]
  catalogClasses?: CatalogClass[]
  catalogBackgrounds?: CatalogBackground[]
  catalogSubclasses?: CatalogSubclass[]
  catalogFeatures?: CatalogFeature[]
}

export default function CharacterForm({
  slug,
  character,
  inputClass = "w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none",
  btnClass = "bg-amber-600",
  btnHoverClass = "hover:bg-amber-700",
  catalogItems = [],
  catalogSpells = [],
  catalogAbilities = [],
  catalogRaces = [],
  catalogClasses = [],
  catalogBackgrounds = [],
  catalogSubclasses = [],
  catalogFeatures = [],
}: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const isEdit = !!character
  const stats = (character?.stats as Record<string, number>) || {}
  const sheet = (character?.sheet as Record<string, any>) || {}

  const races = catalogRaces.length ? catalogRaces : STANDARD_RACES.map((r, i) => ({ id: `static-race-${i}`, ...r }))
  const classes = catalogClasses.length ? catalogClasses : STANDARD_CLASSES.map((c, i) => ({ id: `static-class-${i}`, ...c }))
  const backgrounds = catalogBackgrounds.length ? catalogBackgrounds : getBackgrounds()
  const subclasses = catalogSubclasses.length ? catalogSubclasses : getSubclasses()
  const features = catalogFeatures.length ? catalogFeatures : getFeatures()
  const raceOptions = races.map((r) => ({
    name: r.name,
    summary: raceBonusLabel(r.abilityBonuses) || `${r.speed} фт`,
    description: `${r.size} · скорость ${r.speed} фт${r.description ? ` · ${r.description}` : ""}`,
  }))
  const classOptions = classes.map((c) => ({
    name: c.name,
    summary: classBonusLabel(c),
    description: c.description,
  }))
  const backgroundOptions = backgrounds.map((b) => ({
    name: b.name,
    summary: b.skillOptions.map((k) => k).join(", ") || "Предыстория",
    description: `${b.feature}${b.description ? ` · ${b.description}` : ""}`,
  }))

  const [abilityScores, setAbilityScores] = useState<Record<string, number>>({
    str: stats.str ?? 10,
    dex: stats.dex ?? 10,
    con: stats.con ?? 10,
    int: stats.int ?? 10,
    wis: stats.wis ?? 10,
    cha: stats.cha ?? 10,
  })

  const [savingThrows, setSavingThrows] = useState<Record<string, boolean>>(
    Object.fromEntries(SAVING_THROWS.map((st) => [st.name, !!parseSheet(sheet, "savingThrows")[st.name]]))
  )
  const [skillProfs, setSkillProfs] = useState<Record<string, boolean>>(
    Object.fromEntries(SKILLS.map((sk) => [sk.name, !!parseSheet(sheet, "skills")[sk.name]]))
  )
  const [attacks, setAttacks] = useState<{ name: string; atkBonus: string; damage: string; type: string }[]>(
    parseSheet(sheet, "attacks", [])
  )
  const [proficiencyBonus, setProficiencyBonus] = useState<number>(character?.proficiencyBonus ?? 2)
  const [level, setLevel] = useState(character?.level ?? 1)
  const [hp, setHp] = useState<number>(character?.hp ?? 10)
  const [maxHp, setMaxHp] = useState<number>(character?.maxHp ?? 10)
  const [tempHp, setTempHp] = useState(character?.tempHp ?? 0)
  const [ac, setAc] = useState<number>(character?.ac ?? 10)
  const [initiative, setInitiative] = useState<number>(
    character?.initiative || abilityModifier(stats.dex ?? 10)
  )
  const [speed, setSpeed] = useState<number>(character?.speed ?? 30)
  const [hitDice, setHitDice] = useState(character?.hitDice ?? "d10")
  const [hitDiceTotal, setHitDiceTotal] = useState(character?.hitDiceTotal ?? 1)
  const [spellcastingAbility, setSpellcastingAbility] = useState(
    parseSheet(sheet, "spellcastingAbility", "")
  )
  const [spellSaveDc, setSpellSaveDc] = useState(parseSheet(sheet, "spellSaveDc", 0))
  const [spellAttackBonus, setSpellAttackBonus] = useState(
    parseSheet(sheet, "spellAttackBonus", "")
  )
  const [passivePerception, setPassivePerception] = useState(
    parseSheet(sheet, "passivePerception", 10 + abilityModifier(abilityScores.wis))
  )
  const [gold, setGold] = useState(character?.gold ?? 0)
  const [xp, setXp] = useState(character?.experiencePoints ?? 0)
  const [notice, setNotice] = useState("")
  const formRef = useRef<HTMLFormElement>(null)
  const [inventory, setInventory] = useState<InventoryItem[]>(() => normalizeInventory(character?.inventory))
  const [spellEntries, setSpellEntries] = useState<SpellEntry[]>(() => {
    const stored = normalizeSpellEntries(sheet.spellEntries)
    if (stored.length > 0) return stored
    return legacySpellsToEntries(sheet.spells)
  })
  const [characterAbilities, setCharacterAbilities] = useState<CharacterAbility[]>(() =>
    normalizeAbilities(sheet.characterAbilities),
  )
  const [raceName, setRaceName] = useState(character?.race ?? "")
  const [className, setClassName] = useState(character?.class ?? "")
  const [raceBonuses, setRaceBonuses] = useState<Record<string, number>>(() =>
    normalizeRaceBonuses(sheet.raceBonuses),
  )
  const [manualFields, setManualFields] = useState<Set<string>>(
    () => new Set(isEdit ? ["stats", "speed", "hitDice", "savingThrows", "skills", "inventory", "gold", "hp", "spell"] : []),
  )
  const [pendingConfirm, setPendingConfirm] = useState<{
    kind: "race" | "class"
    name: string
    patch: CatalogBonusPatch
    changes: string[]
  } | null>(null)
  const [selectReset, setSelectReset] = useState(0)
  const [genMode, setGenMode] = useState<FormGenMode>("4d6")
  const [backgroundName, setBackgroundName] = useState(character?.background ?? "")
  const [subclass, setSubclass] = useState((sheet.subclass as string) || "")
  const [featuresAndTraits, setFeaturesAndTraits] = useState<string>(
    () => String(parseSheet(sheet, "featuresAndTraits", "") ?? ""),
  )
  const [levelUpHpMode, setLevelUpHpMode] = useState<"average" | "roll">("average")
  const [pointBuy, setPointBuy] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      ABILITIES.map((a) => [a.name, Math.max(8, Math.min(15, abilityScores[a.name] ?? 8))]),
    ),
  )

  const subclassOptions = subclasses
    .filter((s) => !className || normalizeClassName(s.className) === normalizeClassName(className))
    .map((s) => ({
      name: s.name,
      summary: `${s.className} · ур. ${s.chosenLevel}`,
      description: s.description,
    }))
  const spellSlots = spellSlotsForClassLevel(className, level)
  const pointBuySpent = pointBuyTotal(pointBuy)

  function syncAutoFeatures(
    nextClass: string,
    nextSubclass: string,
    nextLevel: number,
  ): string[] {
    const merged = mergeAutoFeatures(
      nextClass,
      nextSubclass,
      nextLevel,
      features,
      featuresAndTraits,
      characterAbilities,
    )
    if (merged.text !== featuresAndTraits) setFeaturesAndTraits(merged.text)
    if (merged.abilities.length !== characterAbilities.length) setCharacterAbilities(merged.abilities)
    return merged.added.map((f) => f.name)
  }

  function markManual(field: string) {
    setManualFields((prev) => (prev.has(field) ? prev : new Set(prev).add(field)))
  }

  function applyBonusPatch(patch: CatalogBonusPatch) {
    if (patch.raceBonuses) setRaceBonuses(normalizeRaceBonuses(patch.raceBonuses))
    if (patch.speed !== undefined) setSpeed(patch.speed)
    if (patch.hitDice !== undefined) setHitDice(patch.hitDice)
    if (patch.hitDiceTotal !== undefined) setHitDiceTotal(patch.hitDiceTotal)
    if (patch.savingThrows) setSavingThrows(patch.savingThrows)
    if (patch.skills) setSkillProfs(patch.skills)
    if (patch.inventory) setInventory(patch.inventory)
    if (patch.gold !== undefined) setGold(patch.gold)
    if (patch.spellcastingAbility !== undefined) setSpellcastingAbility(patch.spellcastingAbility)
    if (patch.maxHp !== undefined) setMaxHp(patch.maxHp)
    if (patch.hp !== undefined) setHp(patch.hp)
    if (patch.ac !== undefined) setAc(patch.ac)
    if (patch.initiative !== undefined) setInitiative(patch.initiative)
    if (patch.proficiencyBonus !== undefined) setProficiencyBonus(patch.proficiencyBonus)
  }

  function stateForBonuses() {
    return {
      baseStats: abilityScores,
      raceBonuses,
      speed,
      level,
      hitDice,
      hitDiceTotal,
      savingThrows,
      skills: skillProfs,
      inventory,
      gold,
      spellcastingAbility,
      maxHp,
      hp,
      ac,
      initiative,
    }
  }

  function handleRaceSelect(name: string) {
    const race = findCatalogEntry(races, name)
    if (!race) {
      setRaceName(name)
      setNotice("Раса не найдена в каталоге — расовые бонусы не применены.")
      return
    }
    const { patch, changes } = raceSelectionPatch(race, stateForBonuses())
    const hasRaceLayer = Object.values(raceBonuses).some((v) => v !== 0)
    if ((hasRaceLayer && raceBonusLabel(raceBonuses) !== raceBonusLabel(patch.raceBonuses ?? {})) ||
        (manualFields.has("speed") && patch.speed !== undefined)) {
      setPendingConfirm({ kind: "race", name: race.name, patch, changes })
    } else {
      setRaceName(race.name)
      applyBonusPatch(patch)
      setNotice(`Бонусы расы «${race.name}» применены автоматически: ${changes.join("; ")}.`)
    }
  }

  function handleClassSelect(name: string) {
    const cls = findCatalogEntry(classes, name)
    if (!cls) {
      setClassName(name)
      setNotice("Класс не найден в каталоге — классовые бонусы не применены.")
      return
    }
    const { patch, changes } = classSelectionPatch(cls, stateForBonuses())
    const hasExistingData = manualFields.size > 0 || !!className
    if (hasExistingData) {
      setPendingConfirm({ kind: "class", name: cls.name, patch, changes })
    } else {
      setClassName(cls.name)
      applyBonusPatch(patch)
      const added = syncAutoFeatures(cls.name, subclass, level)
      setNotice(
        `Бонусы класса «${cls.name}» применены автоматически: ${changes.join("; ")}.` +
          (added.length ? ` Умения: ${added.join(", ")}.` : ""),
      )
    }
  }

  function handleSubclassSelect(name: string) {
    setSubclass(name)
    const added = mergeAutoFeatures(className, name, level, features, featuresAndTraits, characterAbilities)
    setFeaturesAndTraits(added.text)
    if (added.abilities.length !== characterAbilities.length) setCharacterAbilities(added.abilities)
    if (added.added.length) {
      setNotice(`Подкласс «${name}»: добавлены умения ${added.added.map((f) => f.name).join(", ")}.`)
    }
  }

  function updateAbility(name: string, value: number) {
    markManual("stats")
    setAbilityScores((prev) => ({ ...prev, [name]: value }))
  }

  function updateAbilityEffectField(field: string, updater: (current: number) => number) {
    switch (field) {
      case "str":
      case "dex":
      case "con":
      case "int":
      case "wis":
      case "cha":
        setAbilityScores((prev) => ({ ...prev, [field]: updater(prev[field] ?? 10) }))
        break
      case "hp":
        setHp((v) => updater(v))
        break
      case "maxHp":
        setMaxHp((v) => updater(v))
        break
      case "ac":
        setAc((v) => updater(v))
        break
      case "initiative":
        setInitiative((v) => updater(v))
        break
      case "speed":
        setSpeed((v) => updater(v))
        break
      case "proficiencyBonus":
        setProficiencyBonus((v) => updater(v))
        break
    }
  }

  function handleApplyAbilityEffect(stat: string, value: number) {
    applyAbilityEffect(stat, value, updateAbilityEffectField)
    setNotice("Эффект навыка учтён в характеристиках — проверьте значения перед сохранением.")
  }

  function handleGenerate() {
    const generateMode: GenerationMode = genMode === "pointbuy-manual" ? "pointbuy" : genMode
    const generated = generateBaseCharacter(className, raceName, level, { races, classes, mode: generateMode })

    setRaceBonuses(normalizeRaceBonuses(generated.raceBonuses))
    const generatedStats = generated.stats as Record<string, number>
    setAbilityScores(generatedStats)
    setPointBuy(
      Object.fromEntries(
        ABILITIES.map((a) => [a.name, Math.max(8, Math.min(15, generatedStats[a.name] ?? 8))]),
      ),
    )
    setSavingThrows(generated.savingThrows as Record<string, boolean>)
    setSkillProfs(generated.skills)
    setAttacks(generated.attacks)
    setLevel(generated.level)
    setHp(generated.hp)
    setMaxHp(generated.maxHp)
    setTempHp(0)
    setAc(generated.ac)
    setInitiative(generated.initiative)
    setSpeed(generated.speed)
    setProficiencyBonus(generated.proficiencyBonus)
    setHitDice(generated.hitDice)
    setHitDiceTotal(generated.hitDiceTotal)
    setGold(generated.gold)
    setInventory(generated.inventory)
    setSpellcastingAbility(generated.spellcastingAbility)
    setSpellSaveDc(generated.spellSaveDc)
    setSpellAttackBonus(generated.spellAttackBonus)
    markManual("stats")
    markManual("speed")
    markManual("hitDice")
    markManual("savingThrows")
    markManual("skills")
    markManual("inventory")
    markManual("gold")
    markManual("hp")
    markManual("spell")
    setError("")
    const added = syncAutoFeatures(className, subclass, generated.level)
    const modeLabel = generateMode === "standard" ? "standard array" : generateMode === "pointbuy" ? "point buy" : "4d6"
    setNotice(
      `Сгенерирован базовый герой (${modeLabel}): характеристики под класс, навыки под основные характеристики, стартовый набор и ${generated.gold} зм.` +
        (added.length ? ` Умения: ${added.join(", ")}.` : ""),
    )
  }

  function updatePointBuy(name: string, next: number) {
    const clamped = Math.max(8, Math.min(15, next))
    const current = pointBuy[name] ?? 8
    const delta = (POINT_BUY_COST[clamped] ?? 0) - (POINT_BUY_COST[current] ?? 0)
    if (pointBuySpent + delta > POINT_BUY_BUDGET) return
    setPointBuy((prev) => ({ ...prev, [name]: clamped }))
  }

  function applyPointBuy() {
    if (pointBuySpent > POINT_BUY_BUDGET) {
      setError(`Потрачено ${pointBuySpent} очков из ${POINT_BUY_BUDGET}`)
      return
    }
    setAbilityScores((prev) => ({ ...prev, ...pointBuy }))
    markManual("stats")
    setError("")
    setNotice(`Point buy применён: потрачено ${pointBuySpent} из ${POINT_BUY_BUDGET} очков (расовые бонусы добавляются поверх).`)
  }

  function addAttack() {
    setAttacks([...attacks, { name: "", atkBonus: "", damage: "", type: "" }])
  }

  function updateAttack(i: number, field: string, value: string) {
    const updated = [...attacks]
    updated[i] = { ...updated[i], [field]: value }
    setAttacks(updated)
  }

  function removeAttack(i: number) {
    setAttacks(attacks.filter((_, idx) => idx !== i))
  }

  function handleBackgroundSelect(name: string) {
    setBackgroundName(name)
    const bg = backgrounds.find((b) => b.name.toLowerCase() === name.toLowerCase())
    if (!bg) return
    const changes: string[] = []
    if (bg.skillOptions.length > 0) {
      setSkillProfs((prev) => {
        const next = { ...prev }
        for (const s of bg.skillOptions) next[s] = true
        return next
      })
      markManual("skills")
      changes.push(`навыки: ${bg.skillOptions.join(", ")}`)
    }
    if (bg.startingEquipment.length > 0) {
      setInventory((prev) => {
        const existing = new Set(prev.map((i) => i.name.toLowerCase().trim()))
        const added = buildBackgroundItems(bg.startingEquipment, catalogItems).filter(
          (i) => !existing.has(i.name.toLowerCase().trim()),
        )
        return added.length ? normalizeInventory([...prev, ...added]) : prev
      })
      markManual("inventory")
      changes.push(`снаряжение: ${bg.startingEquipment.map((e) => e.name).join(", ")}`)
    }
    if (bg.feature) {
      const marker = `[предыстория:${bg.id}]`
      setFeaturesAndTraits((prev) => {
        if (prev.includes(marker)) return prev
        const block = `${marker} ${bg.feature}${bg.description ? `\n${bg.description}` : ""}`
        return [prev.trim(), block].filter(Boolean).join("\n\n")
      })
      changes.push(`черта: ${bg.feature}`)
    }
    setNotice(`Предыстория «${bg.name}»: ${changes.join("; ") || "выбрана"}.`)
  }

  function handleLevelUp() {
    if (level >= 20) return
    const nextLevel = level + 1
    const die = Math.max(4, Math.min(20, Number(hitDice.replace(/[^0-9]/g, "")) || 8))
    const conMod = abilityModifier((abilityScores.con || 10) + (Number(raceBonuses.con) || 0))
    const hpRoll = levelUpHpMode === "roll" ? Math.floor(Math.random() * die) + 1 : Math.floor(die / 2) + 1
    const hpGain = Math.max(1, hpRoll + conMod)
    setLevel(nextLevel)
    setHitDiceTotal(nextLevel)
    setMaxHp((prev) => prev + hpGain)
    setHp((prev) => prev + hpGain)
    const nextPb = proficiencyBonusForLevel(nextLevel)
    setProficiencyBonus(nextPb)
    markManual("hp")
    markManual("hitDice")
    const added = syncAutoFeatures(className, subclass, nextLevel)
    const slots = spellSlotsForClassLevel(className, nextLevel)
    const slotText = slots.some((v) => v > 0)
      ? ` Ячейки заклинаний: ${slots.map((n, i) => (n ? `${n}×ур.${i + 1}` : "")).filter(Boolean).join(", ")}.`
      : ""
    setNotice(
      `Уровень ${nextLevel}: +${hpGain} макс. HP (${levelUpHpMode === "roll" ? `d${die}` : "среднее"} + Сл), БМ ${nextPb}.` +
        (added.length ? ` Новые умения: ${added.join(", ")}.` : "") +
        slotText,
    )
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!raceName.trim() || !className.trim()) {
      setError("Выберите расу и класс из каталога")
      return
    }
    setLoading(true)
    setError("")

    const formData = new FormData(e.currentTarget)

    formData.set("savingThrows", JSON.stringify(savingThrows))
    formData.set("skills", JSON.stringify(skillProfs))
    formData.set("attacks", JSON.stringify(attacks))
    formData.set("gold", String(gold))
    formData.set("inventory", JSON.stringify(inventory))
    formData.set("spellEntries", JSON.stringify(spellEntries))
    formData.set("characterAbilities", JSON.stringify(characterAbilities))
    formData.set("raceBonuses", JSON.stringify(raceBonuses))
    formData.set("race", raceName)
    formData.set("class", className)
    formData.set("subclass", subclass)
    if (Array.isArray(sheet.spellSlotUses)) {
      formData.set("spellSlotUses", JSON.stringify(sheet.spellSlotUses))
    }

    // Поддерживаем старый формат sheet.spells для совместимости отображения.
    const spells: Record<string, string[]> = {}
    for (const entry of spellEntries) {
      if (!entry.name.trim()) continue
      const key = `level_${entry.level}`
      ;(spells[key] ??= []).push(entry.name.trim())
    }
    formData.set("spells", JSON.stringify(spells))

    // Авторасчёт бонуса мастерства, КД и параметров магии по единому движку 5e.
    const level = Math.max(1, Math.min(20, Number(formData.get("level")) || 1))
    formData.set("proficiencyBonus", String(proficiencyBonusForLevel(level)))
    const derived = deriveCharacterSnapshot({
      class: String(formData.get("class") ?? ""),
      level,
      ac: Number(formData.get("ac")) || 10,
      proficiencyBonus: proficiencyBonusForLevel(level),
      gold,
      stats: abilityScores,
      inventory,
      sheet: {
        spellcastingAbility: String(formData.get("spellcastingAbility") ?? ""),
        spellSaveDc: Number(formData.get("spellSaveDc")) || 0,
        spellAttackBonus: String(formData.get("spellAttackBonus") ?? ""),
        spellEntries,
        characterAbilities,
        raceBonuses,
        acAuto: formData.get("acAuto") === "on",
        spellAuto: formData.get("spellAuto") === "on",
      },
    })
    if (formData.get("spellAuto") === "on") {
      formData.set("spellcastingAbility", derived.spellcastingAbility)
      formData.set("spellSaveDc", String(derived.spellSaveDc))
      formData.set("spellAttackBonus", derived.spellAttackBonus)
    }
    if (formData.get("acAuto") === "on") {
      formData.set("ac", String(derived.ac))
    }

    try {
      if (isEdit) {
        await updateCharacter(character.id, formData)
        router.push(`/${slug}/characters/${character.id}`)
      } else {
        await createCharacter(slug, formData)
        router.push(`/${slug}`)
      }
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка")
      setLoading(false)
    }
  }

  const labelClass = "text-sm text-slate-400 block mb-1"
  const sectionClass = "bg-slate-800/50 rounded-xl p-6"
  const currentWeight = inventoryWeight(inventory, gold)
  const encumbrance = encumbranceStatus(abilityScores.str, currentWeight)
  const moveSpeed = effectiveSpeed(speed, abilityScores.str, currentWeight)

  return (
      <form ref={formRef} onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-8">
      <div className="rounded-xl border border-amber-700/50 bg-amber-950/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-amber-200">Быстрый старт по правилам D&amp;D 5e</p>
            <p className="mt-1 text-xs text-slate-400">
              Выберите расу, класс, подкласс и предысторию из каталога — бонусы, умения по уровням,
              навыки и стартовое снаряжение применятся автоматически (ручные правки не перетираются
              без подтверждения). Кнопка сгенерирует характеристики, хиты, КД, спасброски, навыки,
              стартовый набор и золото.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={genMode}
              onChange={(e) => setGenMode(e.target.value as FormGenMode)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 text-xs text-slate-200"
              aria-label="Режим генерации характеристик"
            >
              <option value="4d6">4d6 (drop lowest)</option>
              <option value="standard">Standard Array</option>
              <option value="pointbuy">Point Buy (авто)</option>
              <option value="pointbuy-manual">Point Buy (вручную, 27 очков)</option>
            </select>
            <button
              type="button"
              onClick={handleGenerate}
              className="shrink-0 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-500"
            >
              🎲 Сгенерировать
            </button>
          </div>
        </div>
        {notice && <p className="mt-2 text-xs text-green-400">{notice}</p>}
      </div>
      {genMode === "pointbuy-manual" && (
        <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-emerald-200">Point Buy: ручная раскладка (27 очков)</p>
              <p className="text-xs text-slate-400">Базовые показатели 8–15; расовые бонусы добавляются отдельным слоем поверх.</p>
            </div>
            <span className={"text-sm font-bold " + (pointBuySpent <= POINT_BUY_BUDGET ? "text-emerald-300" : "text-red-400")}>
              Очки: {pointBuySpent} / {POINT_BUY_BUDGET}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {ABILITIES.map((a) => {
              const score = pointBuy[a.name] ?? 8
              const cost = POINT_BUY_COST[score] ?? 0
              return (
                <div key={a.name} className="rounded-lg border border-slate-700 bg-slate-900/60 p-2 text-center">
                  <div className="text-xs text-slate-400">{a.label}</div>
                  <div className="flex items-center justify-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => updatePointBuy(a.name, score - 1)}
                      disabled={score <= 8}
                      className="h-6 w-6 rounded bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30"
                    >
                      −
                    </button>
                    <span className="w-6 text-lg font-bold text-white">{score}</span>
                    <button
                      type="button"
                      onClick={() => updatePointBuy(a.name, score + 1)}
                      disabled={score >= 15}
                      className="h-6 w-6 rounded bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                  <div className="text-[11px] text-emerald-300/80">{cost} очк. · итог {score + (Number(raceBonuses[a.name]) || 0)}</div>
                </div>
              )
            })}
          </div>
          <button
            type="button"
            onClick={applyPointBuy}
            className="mt-3 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Применить к характеристикам
          </button>
        </div>
      )}
      {pendingConfirm && (
        <BonusApplyConfirm
          title={`Применить бонусы «${pendingConfirm.name}»?`}
          changes={pendingConfirm.changes}
          onApply={() => {
            if (pendingConfirm.kind === "race") setRaceName(pendingConfirm.name)
            else setClassName(pendingConfirm.name)
            applyBonusPatch(pendingConfirm.patch)
            const added = syncAutoFeatures(
              pendingConfirm.kind === "class" ? pendingConfirm.name : className,
              subclass,
              level,
            )
            setPendingConfirm(null)
            setNotice(
              `Бонусы «${pendingConfirm.name}» применены.` +
                (added.length ? ` Умения: ${added.join(", ")}.` : ""),
            )
          }}
          onNameOnly={() => {
            if (pendingConfirm.kind === "race") setRaceName(pendingConfirm.name)
            else setClassName(pendingConfirm.name)
            setPendingConfirm(null)
            setNotice("Выбрано только название — существующие поля не изменены.")
          }}
          onCancel={() => {
            setPendingConfirm(null)
            setSelectReset((v) => v + 1)
          }}
        />
      )}
      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Основная информация</h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Имя *</label>
            <input name="name" required defaultValue={character?.name ?? ""} className={inputClass} />
          </div>
          <div>
            <CatalogSelect
              key={`race-${selectReset}`}
              label="Раса *"
              options={raceOptions}
              value={raceName}
              onSelect={handleRaceSelect}
              placeholder="Выберите расу из каталога…"
              inputClass={inputClass}
              labelClass={labelClass}
            />
            <input name="race" type="hidden" value={raceName} />
          </div>
          <div>
            <CatalogSelect
              key={`class-${selectReset}`}
              label="Класс *"
              options={classOptions}
              value={className}
              onSelect={handleClassSelect}
              placeholder="Выберите класс из каталога…"
              inputClass={inputClass}
              labelClass={labelClass}
            />
            <input name="class" type="hidden" value={className} />
          </div>
          <div>
            <CatalogSelect
              label="Подкласс / архетип"
              options={subclassOptions}
              value={subclass}
              onSelect={handleSubclassSelect}
              placeholder="Выберите подкласс из каталога…"
              allowCustom
              inputClass={inputClass}
              labelClass={labelClass}
            />
            <input name="subclass" type="hidden" value={subclass} />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className={labelClass}>Уровень</label>
              <div className="flex items-center gap-1">
                <select
                  value={levelUpHpMode}
                  onChange={(e) => setLevelUpHpMode(e.target.value as "average" | "roll")}
                  aria-label="Способ расчёта HP при повышении уровня"
                  className="rounded bg-slate-800 border border-slate-700 px-1 py-0.5 text-[10px] text-slate-300"
                >
                  <option value="average">среднее</option>
                  <option value="roll">бросок</option>
                </select>
                <button type="button" onClick={handleLevelUp} className="text-[11px] text-amber-400 hover:text-amber-200">+ уровень</button>
              </div>
            </div>
            <NumberField name="level" min={1} max={20} value={level} onValueChange={setLevel} className={inputClass} />
          </div>
          <div>
            <CatalogSelect
              label="Предыстория"
              options={backgroundOptions}
              value={backgroundName}
              onSelect={handleBackgroundSelect}
              placeholder="Выберите предысторию из каталога…"
              allowCustom
              inputClass={inputClass}
              labelClass={labelClass}
            />
            <input name="background" type="hidden" value={backgroundName} />
          </div>
          <div>
            <label className={labelClass}>Мировоззрение</label>
            <input name="alignment" defaultValue={character?.alignment ?? ""} className={inputClass} placeholder="Законоправный-Добрый, Хаотичный-Нейтральный..." />
          </div>
          <div>
            <label className={labelClass}>Опыт (XP)</label>
            <NumberField name="experiencePoints" min={0} value={xp} onValueChange={setXp} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Аватар</label>
            <input name="avatar" type="file" accept="image/*" className="w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white file:text-sm file:cursor-pointer hover:file:bg-slate-600" />
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 rounded-lg border border-slate-700/70 bg-slate-900/50 p-3 text-sm">
          <div>
            <span className="text-xs text-slate-400 block">Вес базовый (грузоподъёмность)</span>
            <span className="font-bold text-amber-300">{carryingCapacity(abilityScores.str)} фнт</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Вес текущий (вещи + золото)</span>
            <span className="font-bold text-amber-300">{currentWeight} фнт</span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Передвижение</span>
            <span className="font-bold text-slate-100">{moveSpeed} фт</span>
            <span className="ml-2 text-xs text-slate-400">({encumbrance.label})</span>
          </div>
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Характеристики</h2>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {ABILITIES.map((s) => (
            <div key={s.name} className="text-center">
              <label className="text-xs text-slate-500 block mb-1 font-semibold">{s.label}</label>
              <NumberField
                name={s.name}
                min={1}
                max={30}
                value={abilityScores[s.name]}
                onValueChange={(v) => updateAbility(s.name, v)}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-lg font-bold focus:border-amber-400 outline-none"
              />
              <span className="text-sm text-slate-400">
                {abilityModifier(abilityScores[s.name]) >= 0 ? "+" : ""}
                {abilityModifier(abilityScores[s.name])}
              </span>
            </div>
          ))}
        </div>
        {Object.values(raceBonuses).some((v) => v !== 0) && (
          <p className="mt-2 text-xs text-emerald-300">
            Расовые бонусы (отдельный слой): {raceBonusLabel(raceBonuses)}
          </p>
        )}
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Боевые характеристики</h2>
        <div className="grid md:grid-cols-4 gap-4">
          <div>
            <label className={labelClass}>HP (текущие)</label>
            <NumberField name="hp" min={0} value={hp} onValueChange={(v) => { markManual("hp"); setHp(v) }} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Макс. HP</label>
            <NumberField name="maxHp" min={1} value={maxHp} onValueChange={(v) => { markManual("hp"); setMaxHp(v) }} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Врем. HP</label>
            <NumberField name="tempHp" min={0} value={tempHp} onValueChange={setTempHp} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>КД (Класс брони)</label>
            <NumberField name="ac" min={1} value={ac} onValueChange={(v) => { markManual("ac"); setAc(v) }} className={inputClass} />
            <label className="flex items-center gap-2 mt-1 cursor-pointer">
              <input name="acAuto" type="checkbox" defaultChecked={sheet.acAuto !== false} className="w-4 h-4 accent-emerald-500" />
              <span className="text-xs text-slate-400">Авто: броня + щит + бонусы</span>
            </label>
          </div>
          <div>
            <label className={labelClass}>Инициатива</label>
            <NumberField name="initiative" allowNegative value={initiative} onValueChange={setInitiative} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Скорость (базовая)</label>
            <NumberField name="speed" min={0} value={speed} onValueChange={(v) => { markManual("speed"); setSpeed(v) }} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Бонус мастерства</label>
            <NumberField
              name="proficiencyBonus"
              min={1}
              max={6}
              value={proficiencyBonus}
              onValueChange={setProficiencyBonus}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Вдохновение</label>
            <label className="flex items-center gap-2 mt-2 cursor-pointer">
              <input name="inspiration" type="checkbox" defaultChecked={character?.inspiration ?? false} className="w-5 h-5 accent-amber-500" />
              <span className="text-sm text-slate-300">Есть</span>
            </label>
          </div>
          <div>
            <label className={labelClass}>Бонусное действие</label>
            <input name="hasBonusActionSet" type="hidden" value="1" />
            <label className="flex items-center gap-2 mt-2 cursor-pointer">
              <input name="hasBonusAction" type="checkbox" defaultChecked={character?.hasBonusAction ?? false} className="w-5 h-5 accent-cyan-500" />
              <span className="text-sm text-slate-300">Есть в ходу</span>
            </label>
          </div>
          <div>
            <label className={labelClass}>Кость хитов</label>
            <input name="hitDice" className={inputClass} value={hitDice} onChange={(e) => { markManual("hitDice"); setHitDice(e.target.value) }} placeholder="к8, к10, к12..." />
          </div>
          <div>
            <label className={labelClass}>Кол-во костей хитов</label>
            <NumberField name="hitDiceTotal" min={1} max={20} value={hitDiceTotal} onValueChange={setHitDiceTotal} className={inputClass} />
          </div>
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Спасброски</h2>
        <div className="grid md:grid-cols-2 gap-2">
          {SAVING_THROWS.map((st) => {
            const mod = abilityModifier(abilityScores[st.ability])
            const total = savingThrows[st.name] ? mod + proficiencyBonus : mod
            return (
              <label key={st.name} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!savingThrows[st.name]}
                  onChange={(e) => { markManual("savingThrows"); setSavingThrows({ ...savingThrows, [st.name]: e.target.checked }) }}
                  className="w-4 h-4 accent-amber-500"
                />
                <span className="w-8 text-center font-mono text-sm font-bold text-slate-200">{total >= 0 ? "+" : ""}{total}</span>
                <span className="text-sm text-slate-300">{st.label}</span>
                <span className="text-xs text-slate-500">({st.ability.toUpperCase()})</span>
              </label>
            )
          })}
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Навыки</h2>
        <div className="grid md:grid-cols-2 gap-2">
          {SKILLS.map((sk) => {
            const mod = abilityModifier(abilityScores[sk.ability])
            const total = skillProfs[sk.name] ? mod + proficiencyBonus : mod
            return (
              <label key={sk.name} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!skillProfs[sk.name]}
                  onChange={(e) => { markManual("skills"); setSkillProfs({ ...skillProfs, [sk.name]: e.target.checked }) }}
                  className="w-4 h-4 accent-amber-500"
                />
                <span className="w-8 text-center font-mono text-sm font-bold text-slate-200">{total >= 0 ? "+" : ""}{total}</span>
                <span className="text-sm text-slate-300">{sk.label}</span>
                <span className="text-xs text-slate-500">({sk.ability.toUpperCase()})</span>
              </label>
            )
          })}
        </div>
        <div className="mt-4">
          <label className={labelClass}>Пассивная Внимательность</label>
          <NumberField
            name="passivePerception"
            min={0}
            value={passivePerception}
            onValueChange={setPassivePerception}
            className="w-32 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none"
          />
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Спасброски от смерти</h2>
        <div className="flex gap-8">
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">Успехи:</span>
            {[0, 1, 2].map((i) => (
              <label key={`ds_s_${i}`} className="flex items-center gap-1">
                <input type="radio" name="deathSaveSuccesses" value={i} defaultChecked={(sheet?.deathSaveSuccesses ?? 0) === i} className="w-4 h-4 accent-green-500" />
                <span className="text-xs text-slate-500">{i}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">Провалы:</span>
            {[0, 1, 2].map((i) => (
              <label key={`ds_f_${i}`} className="flex items-center gap-1">
                <input type="radio" name="deathSaveFailures" value={i} defaultChecked={(sheet?.deathSaveFailures ?? 0) === i} className="w-4 h-4 accent-red-500" />
                <span className="text-xs text-slate-500">{i}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Навыки и умения (D&amp;D 5e)</h2>
        <AbilityEditor
          abilities={characterAbilities}
          onChange={setCharacterAbilities}
          onApplyEffect={handleApplyAbilityEffect}
          catalogAbilities={catalogAbilities}
        />
      </div>

      <div className={sectionClass}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-amber-400">Атаки и заклинания</h2>
          <button type="button" onClick={addAttack} className="text-sm bg-amber-600 hover:bg-amber-700 px-3 py-1 rounded-lg transition">
            + Добавить
          </button>
        </div>
        {attacks.length > 0 && (
          <div className="space-y-3">
            {attacks.map((atk, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <label className="text-xs text-slate-500">Название</label>
                  <input value={atk.name} onChange={(e) => updateAttack(i, "name", e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:border-amber-400 outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-slate-500">Бонус</label>
                  <input value={atk.atkBonus} onChange={(e) => updateAttack(i, "atkBonus", e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm text-center focus:border-amber-400 outline-none" />
                </div>
                <div className="col-span-3">
                  <label className="text-xs text-slate-500">Урон</label>
                  <input value={atk.damage} onChange={(e) => updateAttack(i, "damage", e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:border-amber-400 outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-slate-500">Тип</label>
                  <input value={atk.type} onChange={(e) => updateAttack(i, "type", e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:border-amber-400 outline-none" />
                </div>
                <div className="col-span-1">
                  <button type="button" onClick={() => removeAttack(i)} className="text-red-400 hover:text-red-300 text-lg">×</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={sectionClass}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-amber-400">Особенности и черты</h2>
          <span className="text-xs text-slate-500">
            Умения класса и подкласса добавляются автоматически при выборе и повышении уровня (без дубликатов)
          </span>
        </div>
        <textarea
          name="featuresAndTraits"
          rows={6}
          value={featuresAndTraits}
          onChange={(e) => setFeaturesAndTraits(e.target.value)}
          className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-y"
        />
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Характер</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Черты характера</label>
            <textarea name="personalityTraits" rows={3} defaultValue={parseSheet(sheet, "personalityTraits", "")}
              className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
          </div>
          <div>
            <label className={labelClass}>Идеалы</label>
            <textarea name="ideals" rows={3} defaultValue={parseSheet(sheet, "ideals", "")}
              className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
          </div>
          <div>
            <label className={labelClass}>Привязанности</label>
            <textarea name="bonds" rows={3} defaultValue={parseSheet(sheet, "bonds", "")}
              className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
          </div>
          <div>
            <label className={labelClass}>Слабости</label>
            <textarea name="flaws" rows={3} defaultValue={parseSheet(sheet, "flaws", "")}
              className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
          </div>
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Магия</h2>
        {spellSlots.some((v) => v > 0) && (
          <p className="mb-3 text-xs text-violet-300">
            Ячейки заклинаний (ур. {level}): {" "}
            {spellSlots.map((n, i) => (n ? `${n}×ур.${i + 1}` : "")).filter(Boolean).join(", ")}
          </p>
        )}
        <label className="flex items-center gap-2 mb-3 cursor-pointer">
          <input name="spellAuto" type="checkbox" defaultChecked={sheet.spellAuto !== false} className="w-4 h-4 accent-emerald-500" />
          <span className="text-xs text-slate-400">Авто: 8 + PB + мод. х-ки (DC) и мод. х-ки + PB (атака), х-ка по классу</span>
        </label>
        <div className="grid md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className={labelClass}>Заговорная х-ка</label>
            <input name="spellcastingAbility" className={inputClass} value={spellcastingAbility} onChange={(e) => { markManual("spell"); setSpellcastingAbility(e.target.value) }} placeholder="МДР, ИНТ, ХАР..." />
          </div>
          <div>
            <label className={labelClass}>Сл спасброска</label>
            <NumberField name="spellSaveDc" min={0} value={spellSaveDc} onValueChange={setSpellSaveDc} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Бонус атаки</label>
            <input name="spellAttackBonus" type="text" value={spellAttackBonus} onChange={(e) => setSpellAttackBonus(e.target.value)} placeholder="+5" className={inputClass} />
          </div>
        </div>
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm text-slate-400">Заклинания и заговоры</span>
            <span className="text-xs text-slate-500">Всего: {spellEntries.length}</span>
          </div>
          <SpellEditor
            entries={spellEntries}
            onChange={setSpellEntries}
            inputClass={inputClass}
            spells={catalogSpells}
          />
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Инвентарь</h2>
        <InventoryEditor
          items={inventory}
          onItemsChange={(items) => { markManual("inventory"); setInventory(items) }}
          catalogItems={catalogItems}
          gold={gold}
        />
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Снаряжение (текстом)</h2>
        <div className="mb-3 flex items-center gap-3">
          <label className="text-sm text-slate-300">Золото (зм.)</label>
          <NumberField
            min={0}
            max={999999}
            value={gold}
            onValueChange={(v) => { markManual("gold"); setGold(v) }}
            className="w-28 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-yellow-300 font-semibold outline-none focus:border-amber-400"
          />
          <span className="text-xs text-slate-500">50 зм = 1 фнт. в переноске</span>
        </div>
        <textarea name="equipment" rows={4} defaultValue={character?.equipment ?? ""} placeholder="Каждый предмет с новой строки"
          className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Предыстория</h2>
        <textarea name="backstory" rows={5} defaultValue={character?.backstory ?? ""}
          className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
      </div>

      <div className={sectionClass}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">Заметки</h2>
        <textarea name="notes" rows={3} defaultValue={character?.notes ?? ""}
          className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none resize-none" />
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className={`${btnClass} ${btnHoverClass} disabled:opacity-50 px-8 py-3 rounded-lg font-semibold transition text-lg`}
      >
        {loading ? "Сохранение..." : isEdit ? "Сохранить изменения" : "Создать персонажа"}
      </button>
    </form>
  )
}
