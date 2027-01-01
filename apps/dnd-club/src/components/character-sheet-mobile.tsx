"use client";

import { createContext, useContext, useMemo, useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  updateCharacter,
  deleteCharacter,
} from "@/lib/character-actions";
import {
  abilityModifier,
  formatMod,
  SKILL_ABILITY,
  ABILITY_NAMES,
  ABILITY_FULL_NAMES,
  SKILL_LABELS,
  SKILL_KEYS,
  ABILITY_KEYS,
} from "@/lib/character-utils";
import NumberField from "@/components/number-field";
import InventoryEditor from "@/components/inventory-editor";
import UsageBoxes from "@/components/usage-boxes";
import SpellEditor from "@/components/spell-editor";
import AbilityEditor from "@/components/ability-editor";
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle";
import HeroStars from "@/components/hero-stars";
import type { HeroStarInfo } from "@/lib/hero-stars";
import {
  normalizeInventory,
  formatWeight,
  isShieldItem,
  sortInventoryForCombat,
  weaponAttackForItem,
  type InventoryItem,
} from "@/lib/inventory";
import { deriveCharacterSnapshot, normalizeRaceBonuses } from "@/lib/character-derivation";
import { findCatalogEntry } from "@/lib/character-generator";
import { classSelectionPatch, raceSelectionPatch, type CatalogBonusPatch } from "@/lib/catalog-bonuses";
import { STANDARD_RACES, STANDARD_CLASSES } from "@/lib/dnd-races-classes";
import { getBackgrounds } from "@/lib/dnd-backgrounds";
import { getSubclasses } from "@/lib/dnd-subclasses";
import { getFeatures, applicableFeatures, mergeAutoFeatures, normalizeClassName } from "@/lib/dnd-features";
import {
  raceBonusLabel,
  classBonusLabel,
  type CatalogBackground,
  type CatalogClass,
  type CatalogFeature,
  type CatalogRace,
  type CatalogSubclass,
} from "@/lib/catalog-types";
import CatalogSelect from "@/components/catalog-select";
import BonusApplyConfirm from "@/components/bonus-apply-confirm";
import {
  proficiencyBonusForLevel,
  hitDieForClass,
  spellSlotsForClassLevel,
  spellsKnownForClassLevel,
  asiLevelsUpTo,
  nextAsiLevel,
  casterKindForClass,
} from "@/lib/dnd-progression";
import { rollD20, rollDice, formatRoll, type DiceResult } from "@/lib/dice-roller";
import {
  legacySpellsToEntries,
  normalizeSpellEntries,
  groupSpellsByLevel,
  spellLevelLabel,
  type SpellEntry,
} from "@/lib/dnd-spells"
import { carryingCapacity, encumbranceStatus } from "@/lib/encumbrance";
import {
  abilityEffectLabel,
  applyAbilityEffect,
  normalizeAbilities,
  type CharacterAbility,
} from "@/lib/character-abilities";
import type { CatalogAbility, CatalogItem, CatalogSpell } from "@/lib/catalog-types";

type Tab = "stats" | "combat" | "abilities" | "spells" | "details";

const TAB_ICONS: Record<Tab, string> = {
  stats: "S",
  combat: "C",
  abilities: "N",
  spells: "M",
  details: "D",
};

const TAB_LABELS: Record<Tab, string> = {
  stats: "Характеристики",
  combat: "Бой",
  abilities: "Навыки",
  spells: "Магия",
  details: "Детали",
};

type Props = {
  character: any;
  currentUserId: string | undefined;
  isOwner: boolean;
  isAdmin: boolean;
  accentColor: string;
  accentBorder: string;
  heroStars?: HeroStarInfo;
  catalogItems?: CatalogItem[];
  catalogSpells?: CatalogSpell[];
  catalogAbilities?: CatalogAbility[];
  catalogRaces?: CatalogRace[];
  catalogClasses?: CatalogClass[];
  catalogBackgrounds?: CatalogBackground[];
  catalogSubclasses?: CatalogSubclass[];
  catalogFeatures?: CatalogFeature[];
  /** "desktop" — встраиваемый редактор с вкладками без мобильного низа. */
  variant?: "mobile" | "desktop";
};

function parseSheet(sheet: Record<string, any>, field: string, def: any = {}) {
  return sheet?.[field] ?? def;
}

const HeroAccentContext = createContext("border-amber-500/30");

/** Вынесены из тела компонента: иначе при каждом вводе символа инпуты пересоздавались и теряли текст. */
function Section({
  title,
  defaultOpen = false,
  extra,
  children,
}: {
  title: string
  defaultOpen?: boolean
  extra?: React.ReactNode
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen);
  const accentBorder = useContext(HeroAccentContext);
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) setOpen(true);
  }, []);
  return (
    <div className={"bg-slate-800/50 rounded-xl p-4 border " + accentBorder}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex flex-1 items-center justify-between text-base font-bold text-amber-400 bg-transparent border-none cursor-pointer"
        >
          <span>{title}</span>
          <span className={"ml-2 text-slate-500 transition-transform duration-200 " + (open ? "rotate-180" : "")}>
            &#9660;
          </span>
        </button>
        {extra}
      </div>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

function Modifier({ val }: { val: number }) {
  return (
    <span className={"text-lg font-bold " + (val >= 0 ? "text-green-400" : "text-red-400")}>
      {formatMod(val)}
    </span>
  );
}

export default function MobileCharacterSheet(props: Props) {
  const { character, isOwner, isAdmin, accentColor, accentBorder, heroStars } = props;
  const isDesktop = props.variant === "desktop";
  const catalogItems = props.catalogItems ?? [];
  const catalogSpells = props.catalogSpells ?? [];
  const catalogAbilities = props.catalogAbilities ?? [];
  const races = props.catalogRaces?.length
    ? props.catalogRaces
    : STANDARD_RACES.map((r, i) => ({ id: `static-race-${i}`, ...r }));
  const classes = props.catalogClasses?.length
    ? props.catalogClasses
    : STANDARD_CLASSES.map((c, i) => ({ id: `static-class-${i}`, ...c }));
  const backgrounds = props.catalogBackgrounds?.length ? props.catalogBackgrounds : getBackgrounds();
  const subclasses = props.catalogSubclasses?.length ? props.catalogSubclasses : getSubclasses();
  const features = props.catalogFeatures?.length ? props.catalogFeatures : getFeatures();
  const raceOptions = races.map((r) => ({
    name: r.name,
    summary: raceBonusLabel(r.abilityBonuses) || `${r.speed} фт`,
    description: `${r.size} · скорость ${r.speed} фт${r.description ? ` · ${r.description}` : ""}`,
  }));
  const classOptions = classes.map((c) => ({
    name: c.name,
    summary: classBonusLabel(c),
    description: c.description,
  }));
  const canEdit = isOwner || isAdmin;
  const sortMode = useSortMode();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("stats");
  const headerRef = useRef<HTMLDivElement>(null);

  const initialStats = (character.stats || {}) as Record<string, number>;
  const sheet = (character.sheet || {}) as Record<string, any>;

  const [stats, setStats] = useState<Record<string, number>>({
    str: initialStats.str ?? 10,
    dex: initialStats.dex ?? 10,
    con: initialStats.con ?? 10,
    int: initialStats.int ?? 10,
    wis: initialStats.wis ?? 10,
    cha: initialStats.cha ?? 10,
  });
  const [savingThrows, setSavingThrows] = useState<Record<string, boolean>>(
    Object.fromEntries(ABILITY_KEYS.map((k) => [k, !!parseSheet(sheet, "savingThrows")[k]]))
  );
  const [skills, setSkills] = useState<Record<string, boolean>>(
    Object.fromEntries(SKILL_KEYS.map((k) => [k, !!parseSheet(sheet, "skills")[k]]))
  );
  const [attacks, setAttacks] = useState<{ name: string; atkBonus: string; damage: string; type: string }[]>(
    parseSheet(sheet, "attacks", [])
  );
  const [spellEntries, setSpellEntries] = useState<SpellEntry[]>(() => {
    const stored = normalizeSpellEntries(sheet.spellEntries);
    if (stored.length > 0) return stored;
    return legacySpellsToEntries(sheet.spells);
  });
  const [characterAbilities, setCharacterAbilities] = useState<CharacterAbility[]>(() =>
    normalizeAbilities(sheet.characterAbilities)
  );
  const [name, setName] = useState(character.name || "");
  const [race, setRace] = useState(character.race || "");
  const [charClass, setCharClass] = useState(character.class || "");
  const [raceBonuses, setRaceBonuses] = useState<Record<string, number>>(() =>
    normalizeRaceBonuses(sheet.raceBonuses)
  );
  const [manualFields, setManualFields] = useState<Set<string>>(
    () => new Set(canEdit ? ["stats", "speed", "hitDice", "savingThrows", "skills", "inventory", "gold", "hp", "spell"] : [])
  );
  const [pendingConfirm, setPendingConfirm] = useState<{
    kind: "race" | "class"
    name: string
    patch: CatalogBonusPatch
    changes: string[]
  } | null>(null);
  const [selectReset, setSelectReset] = useState(0);
  const [level, setLevel] = useState(character.level || 1);
  const [background, setBackground] = useState(character.background || "");
  const [subclass, setSubclass] = useState((sheet.subclass as string) || "");
  const [alignment, setAlignment] = useState(character.alignment || "");
  const [xp, setXp] = useState(character.experiencePoints || 0);
  const [hp, setHp] = useState<number>(character.hp || 10);
  const [maxHp, setMaxHp] = useState<number>(character.maxHp || 10);
  const [tempHp, setTempHp] = useState(character.tempHp || 0);
  const [ac, setAc] = useState<number>(character.ac || 10);
  const [initiative, setInitiative] = useState<number>(character.initiative || abilityModifier(initialStats.dex ?? 10));
  const [speed, setSpeed] = useState<number>(character.speed || 30);
  const [pb, setPb] = useState<number>(character.proficiencyBonus || 2);
  const [inspiration, setInspiration] = useState(character.inspiration || false);
  const [hasBonusAction, setHasBonusAction] = useState(character.hasBonusAction || false);
  const [hitDice, setHitDice] = useState(character.hitDice || "d10");
  const [hitDiceTotal, setHitDiceTotal] = useState(character.hitDiceTotal || 1);
  const [deathSaveSuccesses, setDeathSaveSuccesses] = useState(sheet.deathSaveSuccesses ?? 0);
  const [deathSaveFailures, setDeathSaveFailures] = useState(sheet.deathSaveFailures ?? 0);
  const [passivePerception, setPassivePerception] = useState(
    sheet.passivePerception ?? (10 + abilityModifier(initialStats.wis ?? 10))
  );
  const [personalityTraits, setPersonalityTraits] = useState(sheet.personalityTraits || "");
  const [ideals, setIdeals] = useState(sheet.ideals || "");
  const [bonds, setBonds] = useState(sheet.bonds || "");
  const [flaws, setFlaws] = useState(sheet.flaws || "");
  const [featuresAndTraits, setFeaturesAndTraits] = useState<string>(
    (sheet.featuresAndTraits as string) || "",
  );
  const backgroundOptions = backgrounds.map((bg) => ({
    name: bg.name,
    summary: bg.skillOptions.map((k) => k).join(", ") || "Предыстория",
    description: `${bg.feature}${bg.description ? ` · ${bg.description}` : ""}`,
  }));
  const subclassOptions = subclasses
    .filter((s) => !charClass || normalizeClassName(s.className) === normalizeClassName(charClass))
    .map((s) => ({
      name: s.name,
      summary: `${s.className} · ур. ${s.chosenLevel}`,
      description: s.description,
    }));
  const availableFeatures = applicableFeatures(charClass, subclass, level, features);
  const [spellcastingAbility, setSpellcastingAbility] = useState(sheet.spellcastingAbility || "");
  const [spellSaveDc, setSpellSaveDc] = useState(sheet.spellSaveDc ?? 0);
  const [spellAttackBonus, setSpellAttackBonus] = useState(sheet.spellAttackBonus || "");
  const [equipment, setEquipment] = useState(character.equipment || "");
  const [acAuto, setAcAuto] = useState(sheet.acAuto !== false);
  const [spellAuto, setSpellAuto] = useState(sheet.spellAuto !== false);
  const [inventory, setInventory] = useState<InventoryItem[]>(() => normalizeInventory(character.inventory));
  const [gold, setGold] = useState<number>(character.gold || 0);
  const [concentration, setConcentration] = useState(!!sheet.concentration);
  const [spellSlotUses, setSpellSlotUses] = useState<number[]>(
    Array.isArray(sheet.spellSlotUses) ? sheet.spellSlotUses.map((v: unknown) => Math.max(0, Number(v) || 0)) : []
  );
  const [lastRoll, setLastRoll] = useState("");
  const [backstory, setBackstory] = useState(character.backstory || "");
  const [notes, setNotes] = useState(character.notes || "");

  // Единый расчётный движок D&D 5e: бонусы экипировки, КД, магия, атаки, вес и предупреждения.
  const derived = useMemo(
    () =>
      deriveCharacterSnapshot({
        class: charClass,
        level,
        hp,
        maxHp,
        ac,
        speed,
        proficiencyBonus: pb,
        gold,
        stats,
        inventory,
        sheet: {
          ...sheet,
          acAuto,
          spellAuto,
          spellcastingAbility,
          spellSaveDc,
          spellAttackBonus,
          spellEntries,
          characterAbilities,
          raceBonuses,
          concentration,
        },
      }),
    [
      charClass, level, hp, maxHp, ac, speed, pb, gold, stats, inventory, sheet,
      raceBonuses,
      acAuto, spellAuto, spellcastingAbility, spellSaveDc, spellAttackBonus,
      spellEntries, characterAbilities, concentration,
    ]
  );
  const {
    effectiveStats,
    raceBonuses: derivedRaceBonuses,
    equippedBonuses,
    spellcastingAbility: displaySpellcastingAbility,
    spellSaveDc: displaySpellSaveDc,
    spellAttackBonus: displaySpellAttackBonus,
    spellAttackBonusValue,
    weaponAttacks,
    totalWeight: currentWeight,
    speed: moveSpeed,
    warnings,
  } = derived;
  const displayAc = derived.ac;
  const derivedAc = { breakdown: derived.acBreakdown };
  const encumbrance = encumbranceStatus(effectiveStats.str, currentWeight);
  const spellSlots = useMemo(() => spellSlotsForClassLevel(charClass, level), [charClass, level]);
  const spellsKnown = spellsKnownForClassLevel(charClass, level);

  function addAttack() {
    setAttacks([...attacks, { name: "", atkBonus: "", damage: "", type: "" }]);
  }

  function updateAttack(i: number, field: string, value: string) {
    const updated = [...attacks];
    updated[i] = { ...updated[i], [field]: value };
    setAttacks(updated);
  }

  function removeAttack(i: number) {
    setAttacks(attacks.filter((_, idx) => idx !== i));
  }

  function updateAbilityEffectField(field: string, updater: (current: number) => number) {
    switch (field) {
      case "str":
      case "dex":
      case "con":
      case "int":
      case "wis":
      case "cha":
        setStats((s) => ({ ...s, [field]: updater(s[field] ?? 10) }));
        break;
      case "hp":
        setHp((v) => updater(v));
        break;
      case "maxHp":
        setMaxHp((v) => updater(v));
        break;
      case "ac":
        setAc((v) => updater(v));
        break;
      case "initiative":
        setInitiative((v) => updater(v));
        break;
      case "speed":
        setSpeed((v) => updater(v));
        break;
      case "pb":
      case "proficiencyBonus":
        setPb((v) => updater(v));
        break;
    }
  }

  function handleApplyAbilityEffect(stat: string, value: number) {
    // В авто-режиме КД уже складывается из экипировки и эффектов умений.
    if (stat === "ac" && acAuto) return;
    applyAbilityEffect(stat, value, updateAbilityEffectField);
  }

  async function handleSave() {
    const fd = new FormData();
    fd.set("name", name);
    fd.set("race", race);
    fd.set("class", charClass);
    fd.set("level", String(level));
    fd.set("background", background);
    fd.set("subclass", subclass);
    fd.set("alignment", alignment);
    fd.set("experiencePoints", String(xp));
    fd.set("str", String(stats.str));
    fd.set("dex", String(stats.dex));
    fd.set("con", String(stats.con));
    fd.set("int", String(stats.int));
    fd.set("wis", String(stats.wis));
    fd.set("cha", String(stats.cha));
    fd.set("savingThrows", JSON.stringify(savingThrows));
    fd.set("skills", JSON.stringify(skills));
    fd.set("attacks", JSON.stringify(attacks));
    const legacySpells: Record<string, string[]> = {};
    for (const entry of spellEntries) {
      if (!entry.name.trim()) continue;
      const key = `level_${entry.level}`;
      (legacySpells[key] ??= []).push(entry.name.trim());
    }
    fd.set("spells", JSON.stringify(legacySpells));
    fd.set("spellEntries", JSON.stringify(spellEntries));
    fd.set("characterAbilities", JSON.stringify(characterAbilities));
    fd.set("raceBonuses", JSON.stringify(raceBonuses));
    fd.set("hp", String(hp));
    fd.set("maxHp", String(maxHp));
    fd.set("tempHp", String(tempHp));
    fd.set("ac", String(displayAc));
    fd.set("acAuto", acAuto ? "on" : "");
    fd.set("initiative", String(initiative));
    fd.set("speed", String(speed));
    fd.set("proficiencyBonus", String(pb));
    if (inspiration) fd.set("inspiration", "on");
    fd.set("hasBonusAction", hasBonusAction ? "on" : "");
    fd.set("hitDice", hitDice);
    fd.set("hitDiceTotal", String(hitDiceTotal));
    fd.set("deathSaveSuccesses", String(deathSaveSuccesses));
    fd.set("deathSaveFailures", String(deathSaveFailures));
    fd.set("passivePerception", String(passivePerception));
    fd.set("personalityTraits", personalityTraits);
    fd.set("ideals", ideals);
    fd.set("bonds", bonds);
    fd.set("flaws", flaws);
    fd.set("featuresAndTraits", featuresAndTraits);
    fd.set("spellcastingAbility", displaySpellcastingAbility);
    fd.set("spellSaveDc", String(displaySpellSaveDc));
    fd.set("spellAttackBonus", String(displaySpellAttackBonus));
    fd.set("spellAuto", spellAuto ? "on" : "");
    fd.set("concentration", concentration ? "on" : "");
    fd.set("spellSlotUses", JSON.stringify(spellSlotUses));
    fd.set("equipment", equipment);
    fd.set("gold", String(gold));
    fd.set("inventory", JSON.stringify(inventory));
    fd.set("backstory", backstory);
    fd.set("notes", notes);

    setError("");
    setSuccess(false);
    startTransition(async () => {
      try {
        await updateCharacter(character.id, fd);
        setSuccess(true);
        setTimeout(() => setSuccess(false), 2000);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error");
      }
    });
  }

  async function handleDelete() {
    if (!confirm("Delete character?")) return;
    startTransition(async () => {
      try {
        await deleteCharacter(character.id);
        router.push("/" + character.campaign.slug);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error");
      }
    });
  }

  const inputClass =
    "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm";
  const labelClass = "text-xs text-slate-400 block mb-1";

  function pushRoll(label: string, result: DiceResult) {
    setLastRoll(`${label}: ${formatRoll(result)}`);
  }

  function syncAutoFeatures(nextClass: string, nextSubclass: string, nextLevel: number) {
    const merged = mergeAutoFeatures(
      nextClass,
      nextSubclass,
      nextLevel,
      features,
      featuresAndTraits,
      characterAbilities,
    );
    setFeaturesAndTraits(merged.text);
    if (merged.abilities.length !== characterAbilities.length) setCharacterAbilities(merged.abilities);
  }

  function handleLevelChange(next: number) {
    setLevel(next);
    setPb(proficiencyBonusForLevel(next));
    setHitDiceTotal(next);
    syncAutoFeatures(charClass, subclass, next);
  }

  function handleSubclassSelect(next: string) {
    setSubclass(next);
    syncAutoFeatures(charClass, next, level);
  }

  function handleBackgroundSelect(next: string) {
    setBackground(next);
    const bg = backgrounds.find((b) => b.name.toLowerCase() === next.toLowerCase());
    if (!bg) return;
    if (bg.skillOptions.length) {
      setSkills((prev) => {
        const updated = { ...prev };
        for (const s of bg.skillOptions) updated[s] = true;
        return updated;
      });
      markManual("skills");
    }
    if (bg.startingEquipment.length) {
      setInventory((prev) => {
        const existing = new Set(prev.map((i) => i.name.toLowerCase().trim()));
        const added = normalizeInventory(
          bg.startingEquipment
            .filter((e) => !existing.has(e.name.toLowerCase().trim()))
            .map((e) => {
              const match = catalogItems.find(
                (item) => item.name.toLowerCase().trim() === e.name.toLowerCase().trim(),
              );
              return {
                name: e.name,
                qty: e.qty,
                note: match?.description ?? "",
                weight: match?.weight ?? 0,
                equipped: false,
              };
            }),
        );
        return added.length ? normalizeInventory([...prev, ...added]) : prev;
      });
      markManual("inventory");
    }
    if (bg.feature) {
      const marker = `[предыстория:${bg.id}]`;
      setFeaturesAndTraits((prev) =>
        prev.includes(marker)
          ? prev
          : [prev.trim(), `${marker} ${bg.feature}${bg.description ? `\n${bg.description}` : ""}`]
              .filter(Boolean)
              .join("\n\n"),
      );
    }
  }

  function markManual(field: string) {
    setManualFields((prev) => (prev.has(field) ? prev : new Set(prev).add(field)));
  }

  function applyBonusPatch(patch: CatalogBonusPatch) {
    if (patch.raceBonuses) setRaceBonuses(normalizeRaceBonuses(patch.raceBonuses));
    if (patch.speed !== undefined) setSpeed(patch.speed);
    if (patch.hitDice !== undefined) setHitDice(patch.hitDice);
    if (patch.hitDiceTotal !== undefined) setHitDiceTotal(patch.hitDiceTotal);
    if (patch.savingThrows) setSavingThrows(patch.savingThrows);
    if (patch.skills) setSkills(patch.skills);
    if (patch.inventory) setInventory(patch.inventory);
    if (patch.gold !== undefined) setGold(patch.gold);
    if (patch.spellcastingAbility !== undefined) setSpellcastingAbility(patch.spellcastingAbility);
    if (patch.maxHp !== undefined) setMaxHp(patch.maxHp);
    if (patch.hp !== undefined) setHp(patch.hp);
    if (patch.ac !== undefined) setAc(patch.ac);
    if (patch.initiative !== undefined) setInitiative(patch.initiative);
    if (patch.proficiencyBonus !== undefined) setPb(patch.proficiencyBonus);
  }

  function stateForBonuses() {
    return {
      baseStats: stats,
      raceBonuses,
      speed,
      level,
      hitDice,
      hitDiceTotal,
      savingThrows,
      skills,
      inventory,
      gold,
      spellcastingAbility,
      maxHp,
      hp,
      ac,
      initiative,
    };
  }

  function handleRaceSelect(next: string) {
    const found = findCatalogEntry(races, next);
    if (!found) {
      setRace(next);
      setError("Раса не найдена в каталоге — расовые бонусы не применены.");
      return;
    }
    const { patch, changes } = raceSelectionPatch(found, stateForBonuses());
    const hasRaceLayer = Object.values(raceBonuses).some((v) => v !== 0);
    if (hasRaceLayer || manualFields.has("speed")) {
      setPendingConfirm({ kind: "race", name: found.name, patch, changes });
    } else {
      setRace(found.name);
      applyBonusPatch(patch);
    }
  }

  function handleClassSelect(next: string) {
    const found = findCatalogEntry(classes, next);
    if (!found) {
      setCharClass(next);
      setHitDice(hitDieForClass(next));
      setError("Класс не найден в каталоге — классовые бонусы не применены.");
      return;
    }
    const { patch, changes } = classSelectionPatch(found, stateForBonuses());
    setPendingConfirm({ kind: "class", name: found.name, patch, changes });
  }

  function renderStatsTab() {
    return (
      <div className={isDesktop ? "grid gap-4 xl:grid-cols-2 items-start" : "space-y-4"}>
        {canEdit && pendingConfirm && (
          <BonusApplyConfirm
            title={`Применить бонусы «${pendingConfirm.name}»?`}
            changes={pendingConfirm.changes}
            onApply={() => {
              if (pendingConfirm.kind === "race") setRace(pendingConfirm.name);
              else setCharClass(pendingConfirm.name);
              applyBonusPatch(pendingConfirm.patch);
              syncAutoFeatures(
                pendingConfirm.kind === "class" ? pendingConfirm.name : charClass,
                subclass,
                level,
              );
              setPendingConfirm(null);
            }}
            onNameOnly={() => {
              if (pendingConfirm.kind === "race") setRace(pendingConfirm.name);
              else {
                setCharClass(pendingConfirm.name);
                setHitDice(hitDieForClass(pendingConfirm.name));
                syncAutoFeatures(pendingConfirm.name, subclass, level);
              }
              setPendingConfirm(null);
            }}
            onCancel={() => {
              setPendingConfirm(null);
              setSelectReset((v) => v + 1);
            }}
          />
        )}
        <Section title="Основная информация" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              {canEdit ? (
                <CatalogSelect
                  key={`race-${selectReset}`}
                  label="Раса"
                  options={raceOptions}
                  value={race}
                  onSelect={handleRaceSelect}
                  inputClass={inputClass}
                  labelClass={labelClass}
                />
              ) : (
                <>
                  <label className={labelClass}>Раса</label>
                  <div className="font-bold">{race}</div>
                  {raceBonusLabel(derivedRaceBonuses) && (
                    <div className="text-[11px] text-emerald-300">{raceBonusLabel(derivedRaceBonuses)}</div>
                  )}
                </>
              )}
            </div>
            <div>
              {canEdit ? (
                <CatalogSelect
                  key={`class-${selectReset}`}
                  label="Класс"
                  options={classOptions}
                  value={charClass}
                  onSelect={handleClassSelect}
                  inputClass={inputClass}
                  labelClass={labelClass}
                />
              ) : (
                <>
                  <label className={labelClass}>Класс</label>
                  <div className="font-bold">{charClass}</div>
                </>
              )}
            </div>
            <div>
              <label className={labelClass}>Уровень</label>
              {canEdit ? (
                <NumberField min={1} max={20} value={level} onValueChange={handleLevelChange} className={inputClass} />
              ) : (
                <div className="font-bold">{level}</div>
              )}
            </div>
            <div>
              {canEdit ? (
                <CatalogSelect
                  label="Подкласс / архетип"
                  options={subclassOptions}
                  value={subclass}
                  onSelect={handleSubclassSelect}
                  allowCustom
                  placeholder="Выберите подкласс…"
                  inputClass={inputClass}
                  labelClass={labelClass}
                />
              ) : (
                <div>
                  <label className={labelClass}>Подкласс / архетип</label>
                  <div className="font-bold">{subclass || "-"}</div>
                </div>
              )}
            </div>
            <div>
              {canEdit ? (
                <CatalogSelect
                  label="Предыстория"
                  options={backgroundOptions}
                  value={background}
                  onSelect={handleBackgroundSelect}
                  allowCustom
                  placeholder="Выберите предысторию…"
                  inputClass={inputClass}
                  labelClass={labelClass}
                />
              ) : (
                <div>
                  <label className={labelClass}>Предыстория</label>
                  <div className="font-bold">{background || "-"}</div>
                </div>
              )}
            </div>
            <div>
              <label className={labelClass}>Мировоззрение</label>
              {canEdit ? (
                <input value={alignment} onChange={(e) => setAlignment(e.target.value)} className={inputClass} />
              ) : (
                <div className="font-bold">{alignment}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Опыт</label>
              {canEdit ? (
                <NumberField min={0} value={xp} onValueChange={setXp} className={inputClass} />
              ) : (
                <div className="font-bold">{xp}</div>
              )}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-700/70 bg-slate-900/50 p-3 text-sm sm:grid-cols-3">
            <div>
              <span className="text-[11px] text-slate-400 block">Вес базовый</span>
              <span className="font-bold text-amber-300">{carryingCapacity(effectiveStats.str)} фнт</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Вес текущий</span>
              <span className="font-bold text-amber-300">{currentWeight} фнт</span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="text-[11px] text-slate-400 block">Передвижение</span>
              <span className="font-bold text-slate-100">{moveSpeed} фт</span>
              <span className="ml-1.5 text-[11px] text-slate-400">({encumbrance.label})</span>
            </div>
          </div>
        </Section>

        <Section title="Характеристики">
          <div className="grid grid-cols-2 gap-3">
            {ABILITY_KEYS.map((key) => {
              const score = stats[key] ?? 10;
              const effective = effectiveStats[key] ?? score;
              const mod = abilityModifier(effective);
              const bonus = equippedBonuses.statBonus[key] || 0;
              return (
                <div key={key} className="flex items-center gap-2 bg-slate-900/50 rounded-lg p-2">
                  <span className="font-semibold text-slate-300 w-10 text-sm">{ABILITY_NAMES[key]}</span>
                  {canEdit ? (
                    <NumberField
                      min={1}
                      max={30}
                      value={score}
                      onValueChange={(v) => setStats((s) => ({ ...s, [key]: v }))}
                      className="w-14 text-center text-lg font-bold bg-slate-700 border border-slate-600 rounded-lg text-white outline-none py-1"
                    />
                  ) : (
                    <span className="w-14 text-center text-lg font-bold">{effective}</span>
                  )}
                  {bonus !== 0 && (
                    <span className="text-[10px] text-emerald-300" title="Бонус экипированных предметов">{formatMod(bonus)}</span>
                  )}
                  <span className="w-8 text-center">
                    <Modifier val={mod} />
                  </span>
                </div>
              );
            })}
          </div>
          {(raceBonusLabel(derivedRaceBonuses) || equippedBonuses.badges.length > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {raceBonusLabel(derivedRaceBonuses) && (
                <span className="rounded bg-cyan-950/50 px-2 py-0.5 text-cyan-300">
                  Раса: {raceBonusLabel(derivedRaceBonuses)}
                </span>
              )}
              {equippedBonuses.badges.slice(0, 6).map((badge, i) => (
                <span key={i} className="rounded bg-emerald-950/50 px-2 py-0.5 text-emerald-300">
                  {badge}
                </span>
              ))}
            </div>
          )}
        </Section>

        <Section title="Спасброски">
          <div className="space-y-1">
            {ABILITY_KEYS.map((key) => {
              const score = effectiveStats[key] ?? 10;
              const mod = abilityModifier(score);
              const proficient = savingThrows[key];
              const total = proficient ? mod + pb : mod;
              return (
                <div key={key} className="flex items-center gap-3 py-1">
                  {canEdit ? (
                    <button
                      onClick={() => setSavingThrows((s) => ({ ...s, [key]: !s[key] }))}
                      className={"w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition border-2 " + (proficient ? "bg-amber-600 border-amber-500 text-white" : "bg-slate-700 border-slate-600 text-slate-500")}
                    >
                      {proficient ? "B" : "-"}
                    </button>
                  ) : (
                    <span className={"w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold " + (proficient ? "bg-amber-600 text-white" : "bg-slate-700 text-slate-500")}>
                      {proficient ? "B" : "-"}
                    </span>
                  )}
                  <span className={"w-8 text-center font-mono text-sm font-bold " + (total >= 0 ? "text-green-400" : "text-red-400")}>
                    {formatMod(total)}
                  </span>
                  <span className="text-sm text-slate-300">{ABILITY_FULL_NAMES[key]}</span>
                  <button
                    type="button"
                    onClick={() => pushRoll(`Спасбросок ${ABILITY_NAMES[key]}`, rollD20(total))}
                    title={`Бросить спасбросок ${ABILITY_FULL_NAMES[key]}`}
                    className="ml-auto rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300 hover:border-amber-500/60"
                  >
                    d20
                  </button>
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="Навыки">
          <div className="space-y-1">
            {SKILL_KEYS.map((key) => {
              const score = effectiveStats[SKILL_ABILITY[key]] ?? 10;
              const mod = abilityModifier(score);
              const proficient = skills[key];
              const total = proficient ? mod + pb : mod;
              return (
                <div key={key} className="flex items-center gap-3 py-0.5">
                  {canEdit ? (
                    <button
                      onClick={() => setSkills((s) => ({ ...s, [key]: !s[key] }))}
                      className={"w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition border-2 " + (proficient ? "bg-amber-600 border-amber-500 text-white" : "bg-slate-700 border-slate-600 text-slate-500")}
                    >
                      {proficient ? "B" : ""}
                    </button>
                  ) : (
                    <span className={"w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold " + (proficient ? "bg-amber-600 text-white" : "bg-slate-700")}>
                      {proficient ? "B" : ""}
                    </span>
                  )}
                  <span className={"w-8 text-center font-mono text-sm " + (total >= 0 ? "text-green-400" : "text-red-400")}>
                    {formatMod(total)}
                  </span>
                  <span className="text-sm text-slate-300">{SKILL_LABELS[key]}</span>
                  <button
                    type="button"
                    onClick={() => pushRoll(`Проверка ${SKILL_LABELS[key]}`, rollD20(total))}
                    title={`Бросить проверку ${SKILL_LABELS[key]}`}
                    className="ml-auto rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300 hover:border-amber-500/60"
                  >
                    d20
                  </button>
                </div>
              );
            })}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-700">
            <span className="text-sm text-slate-400">Пассивная Внимательность: </span>
            <span className="font-bold text-amber-400">{passivePerception}</span>
          </div>
        </Section>

        <Section title="Прогрессия 5e">
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            <div className="rounded-lg bg-slate-900/50 p-2">
              <span className="text-[10px] text-slate-500 block">Бонус мастерства</span>
              <span className="font-bold text-amber-300">{formatMod(proficiencyBonusForLevel(level))}</span>
              {canEdit && pb !== proficiencyBonusForLevel(level) && (
                <button
                  type="button"
                  onClick={() => setPb(proficiencyBonusForLevel(level))}
                  className="ml-2 text-[10px] text-cyan-300 hover:text-cyan-200"
                >
                  синхр.
                </button>
              )}
            </div>
            <div className="rounded-lg bg-slate-900/50 p-2">
              <span className="text-[10px] text-slate-500 block">Кость хитов</span>
              <span className="font-bold text-slate-200">{hitDieForClass(charClass)} · {level} ур.</span>
            </div>
            <div className="rounded-lg bg-slate-900/50 p-2">
              <span className="text-[10px] text-slate-500 block">Улучшение х-к (ASI)</span>
              <span className="font-bold text-slate-200">
                {asiLevelsUpTo(level).join(", ") || "—"}
                {nextAsiLevel(level) && ` → ${nextAsiLevel(level)}`}
              </span>
            </div>
          </div>
          <div className="mt-3">
            <span className="text-[11px] text-slate-400 block mb-1">
              Ячейки заклинаний{casterKindForClass(charClass) !== "none" ? "" : " (класс не заклинатель)"}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {spellSlots.map((count, i) =>
                count > 0 ? (
                  <span key={i} className="rounded border border-cyan-800/60 bg-cyan-950/30 px-2 py-0.5 text-[11px] text-cyan-300">
                    {i + 1} круг: <b>{count}</b>
                  </span>
                ) : null
              )}
              {spellSlots.every((c) => c === 0) && <span className="text-xs text-slate-500">Нет</span>}
              {spellsKnown !== null && (
                <span className="rounded border border-slate-700 bg-slate-900/50 px-2 py-0.5 text-[11px] text-slate-300">
                  Known: <b>{spellsKnown}</b>
                </span>
              )}
            </div>
          </div>
        </Section>

        {warnings.length > 0 && (
          <Section title={`Проверка правил 5e (${warnings.length})`}>
            <ul className="space-y-1 text-xs text-amber-300 list-disc pl-4">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </Section>
        )}
      </div>
    );
  }
  function renderCombatTab() {
    return (
      <div className={isDesktop ? "grid gap-4 xl:grid-cols-2 items-start" : "space-y-4"}>
        <Section title="Хиты и защита">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Текущие HP</label>
              {canEdit ? (
                <NumberField min={0} value={hp} onValueChange={setHp} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{hp}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Макс. HP</label>
              {canEdit ? (
                <NumberField min={1} value={maxHp} onValueChange={setMaxHp} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{maxHp}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Врем. HP</label>
              {canEdit ? (
                <NumberField min={0} value={tempHp} onValueChange={setTempHp} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{tempHp}</div>
              )}
            </div>
            <div>
              <div className="flex items-center justify-between gap-1">
                <label className={labelClass}>КД</label>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setAcAuto(!acAuto)}
                    title="Авто: экипированная броня + щит + бонусы предметов и навыков"
                    className={"mb-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition " + (acAuto ? "bg-emerald-900/50 text-emerald-300" : "bg-slate-700 text-slate-400")}
                  >
                    {acAuto ? "авто" : "вручную"}
                  </button>
                )}
              </div>
              {canEdit && !acAuto ? (
                <NumberField min={1} value={ac} onValueChange={setAc} className={inputClass} />
              ) : (
                <div className={"text-lg font-bold " + (acAuto ? "text-emerald-300" : "")}>{displayAc}</div>
              )}
              {acAuto && (
                <div className="mt-0.5 text-[10px] text-slate-500 truncate" title={derivedAc.breakdown}>{derivedAc.breakdown}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Инициатива</label>
              {canEdit ? (
                <NumberField allowNegative value={initiative} onValueChange={setInitiative} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{formatMod(initiative + equippedBonuses.initiative)}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Скорость (базовая)</label>
              {canEdit ? (
                <NumberField min={0} value={speed} onValueChange={setSpeed} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{moveSpeed} фт</div>
              )}
              {encumbrance.speedPenalty > 0 ? (
                <div className="mt-1 text-[11px] text-amber-400">
                  С нагрузкой: {moveSpeed} фт (−{encumbrance.speedPenalty >= 999 ? speed : encumbrance.speedPenalty}, {encumbrance.label})
                </div>
              ) : (
                <div className="mt-1 text-[11px] text-slate-500">Без штрафа от веса</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Кость хитов</label>
              {canEdit ? (
                <select value={hitDice} onChange={(e) => setHitDice(e.target.value)} className={inputClass}>
                  {["d4", "d6", "d8", "d10", "d12"].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              ) : (
                <div className="text-lg font-bold">{hitDice}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Кол-во HD</label>
              {canEdit ? (
                <NumberField min={1} max={20} value={hitDiceTotal} onValueChange={setHitDiceTotal} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{hitDiceTotal}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Бонус мастерства</label>
              {canEdit ? (
                <div className="flex items-center gap-1">
                  <NumberField min={1} max={6} value={pb} onValueChange={setPb} className={inputClass} />
                  <button
                    type="button"
                    onClick={() => setPb(proficiencyBonusForLevel(level))}
                    title="Пересчитать по уровню"
                    className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 text-[10px] text-cyan-300 hover:border-cyan-500/60"
                  >
                    lvl
                  </button>
                </div>
              ) : (
                <div className="text-lg font-bold">{formatMod(pb)}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Вдохновение</label>
              {canEdit ? (
                <button
                  onClick={() => setInspiration(!inspiration)}
                  className={"w-full py-2 rounded-lg text-sm font-semibold transition " + (inspiration ? "bg-amber-600 text-white" : "bg-slate-700 text-slate-400")}
                >
                  {inspiration ? "Yes" : "No"}
                </button>
              ) : (
                <div className="text-lg font-bold">{inspiration ? "Yes" : "No"}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Бонусное действие</label>
              {canEdit ? (
                <button
                  onClick={() => setHasBonusAction(!hasBonusAction)}
                  className={"w-full py-2 rounded-lg text-sm font-semibold transition " + (hasBonusAction ? "bg-cyan-600 text-white" : "bg-slate-700 text-slate-400")}
                >
                  {hasBonusAction ? "Есть" : "Нет"}
                </button>
              ) : (
                <div className="text-lg font-bold">{hasBonusAction ? "Есть" : "Нет"}</div>
              )}
            </div>
          </div>
          {/* Спасброски от смерти: компактно в полстроки под вдохновением */}
          <div className="mt-2 border-t border-slate-700/70 pt-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-400 shrink-0">СБ У</span>
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <button
                  type="button"
                  key={"ds-s" + i}
                  disabled={!canEdit}
                  aria-label={`Успех ${i + 1}`}
                  onClick={() => setDeathSaveSuccesses(i + 1 === deathSaveSuccesses ? i : deathSaveSuccesses > i ? i : i + 1)}
                  className={"w-4 h-4 rounded-full transition " + (i < deathSaveSuccesses ? "bg-green-600" : "border border-slate-600")}
                />
              ))}
            </div>
            <span className="text-slate-600">/</span>
            <span className="text-slate-400 shrink-0">П</span>
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <button
                  type="button"
                  key={"ds-f" + i}
                  disabled={!canEdit}
                  aria-label={`Провал ${i + 1}`}
                  onClick={() => setDeathSaveFailures(i + 1 === deathSaveFailures ? i : deathSaveFailures > i ? i : i + 1)}
                  className={"w-4 h-4 rounded-full transition " + (i < deathSaveFailures ? "bg-red-600" : "border border-slate-600")}
                />
              ))}
            </div>
          </div>
        </Section>

        <Section title="Инвентарь (в бою)" extra={canEdit ? undefined : <SortToggle />}>
          {canEdit ? (
            <InventoryEditor
              items={inventory}
              onItemsChange={setInventory}
              catalogItems={catalogItems}
              gold={gold}
            />
          ) : inventory.length === 0 ? (
            <p className="text-sm text-slate-500">Инвентарь пуст.</p>
          ) : (
            <div className="space-y-2">
              {sortInventoryForCombat(inventory, sortMode).map((item) => {
                const preview = item.kind === "weapon" ? weaponAttackForItem(item, effectiveStats, pb) : null;
                const shield = isShieldItem(item);
                return (
                  <div key={item.id} className={"flex items-start justify-between gap-3 rounded-lg border px-3 py-2 " + (item.equipped ? "border-emerald-700/60 bg-emerald-950/20" : "border-slate-700 bg-slate-900/50") }>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.equipped && <span className="rounded bg-emerald-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">экипировано</span>}
                        <span className="text-sm font-medium text-slate-200">{item.name || "(без названия)"}</span>
                        {item.kind === "weapon" && <span className="text-[10px] text-amber-400">оружие</span>}
                        {item.kind === "armor" && <span className="text-[10px] text-cyan-400">{shield ? "щит" : "доспех"}</span>}
                        {item.qty > 1 && <span className="text-xs text-amber-400">x{item.qty}</span>}
                        <span className="text-[11px] text-slate-500">{formatWeight(item.weight)} фнт.</span>
                      </div>
                      {item.note && <p className="mt-0.5 text-xs text-slate-400">{item.note}</p>}
                      {preview && (
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Атака: <span className="font-mono text-amber-300">{preview.atkBonus}</span> ({preview.attackBreakdown}) · Урон: <span className="font-mono text-slate-200">{preview.damage}</span> ({preview.damageBreakdown}) · {preview.type}
                        </p>
                      )}
                      {item.kind === "armor" && (
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {shield ? "Щит (+2 к КД поверх доспеха)" : item.ac > 0 ? `КД ${item.ac}${item.dexCap === null ? " + ЛВК" : item.dexCap === 0 ? " без ЛВК" : ` + ЛВК (макс. +${item.dexCap})`}` : "Доспех"}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-3 border-t border-slate-700 pt-3 space-y-1 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Общий вес (с золотом)</span>
              <span className="font-semibold text-amber-300">{formatWeight(currentWeight)} фнт.</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Золото</span>
              <span className="font-semibold text-yellow-300">{gold} зм ({formatWeight(gold / 50)} фнт.)</span>
            </div>
          </div>
        </Section>

        <Section title="Атаки">
          <div className="space-y-2">
            <p className="text-[11px] text-slate-500">Экипированное оружие из инвентаря попадает сюда автоматически: мод. характеристики + мастерство + бонус оружия. Если оружия нет — безоружный удар (1 + мод. СИЛ, дробящий).</p>
            {equippedBonuses.badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {equippedBonuses.badges.map((b, i) => (
                  <span key={i} className="rounded bg-emerald-900/40 border border-emerald-700/40 px-2 py-0.5 text-[11px] text-emerald-300">{b}</span>
                ))}
              </div>
            )}
            {weaponAttacks.map((atk, i) => (
              <div key={"eq-"+i} className="bg-emerald-950/20 border border-emerald-800/40 rounded-lg p-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-[10px] text-slate-500 block">Название</span><span className="font-semibold text-slate-200">{atk.name}</span></div>
                  <div><span className="text-[10px] text-slate-500 block">Бонус атаки</span><span className="font-mono text-amber-300">{atk.atkBonus}</span></div>
                  <div><span className="text-[10px] text-slate-500 block">Урон</span><span className="font-mono text-slate-200">{atk.damage} {atk.type}</span></div>
                  <div><span className="text-[10px] text-slate-500 block">Тип</span><span className="text-slate-300">{atk.type}</span></div>
                </div>
                <div className="mt-1 text-[10px] text-slate-500">{atk.attackBreakdown} · урон: {atk.damageBreakdown}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => pushRoll(`${atk.name} — атака`, rollD20(atk.atkBonusValue))}
                    className="rounded border border-amber-700/60 bg-amber-900/30 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-900/50"
                  >
                    Бросить атаку {atk.atkBonus}
                  </button>
                  <button
                    type="button"
                    onClick={() => pushRoll(`${atk.name} — урон`, rollDice(atk.damageDiceOnly || "1", atk.damageMod))}
                    className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-slate-400"
                  >
                    Бросить урон {atk.damage}
                  </button>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between mt-3">
              <span className="text-xs text-slate-400">Доп. атаки / действия (вручную)</span>
              {canEdit && (
                <button onClick={addAttack} className="text-amber-400 hover:text-amber-300 text-sm font-semibold">
                  + Добавить
                </button>
              )}
            </div>
            {attacks.map((atk, i) => (
              <div key={i} className="bg-slate-900/50 rounded-lg p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Название</label>
                    <input value={atk.name} onChange={(e) => updateAttack(i, "name", e.target.value)} disabled={!canEdit} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Бонус</label>
                    <input value={atk.atkBonus} onChange={(e) => updateAttack(i, "atkBonus", e.target.value)} disabled={!canEdit} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Урон</label>
                    <input value={atk.damage} onChange={(e) => updateAttack(i, "damage", e.target.value)} disabled={!canEdit} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Тип</label>
                    <input value={atk.type} onChange={(e) => updateAttack(i, "type", e.target.value)} disabled={!canEdit} className={inputClass} />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => pushRoll(`${atk.name || "Атака"} — атака`, rollD20(Number(atk.atkBonus?.trim() || 0) || 0))}
                    className="rounded border border-amber-700/60 bg-amber-900/30 px-2 py-0.5 text-[10px] text-amber-200"
                  >
                    d20 атака
                  </button>
                  {atk.damage && (
                    <button
                      type="button"
                      onClick={() => pushRoll(`${atk.name || "Атака"} — урон`, rollDice(atk.damage))}
                      className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200"
                    >
                      урон
                    </button>
                  )}
                  {canEdit && (
                    <button onClick={() => removeAttack(i)} className="ml-auto text-xs text-red-400 hover:text-red-300">
                      Удалить
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Броски">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => pushRoll("Инициатива", rollD20(initiative + equippedBonuses.initiative))}
              className="rounded border border-cyan-700/60 bg-cyan-900/30 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-900/50"
            >
              Инициатива {formatMod(initiative + equippedBonuses.initiative)}
            </button>
            {ABILITY_KEYS.map((key) => {
              const total = abilityModifier(effectiveStats[key] ?? 10) + (savingThrows[key] ? pb : 0);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => pushRoll(`Спасбросок ${ABILITY_NAMES[key]}`, rollD20(total))}
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200 hover:border-amber-600/60"
                >
                  СБ {ABILITY_NAMES[key]} {formatMod(total)}
                </button>
              );
            })}
            {displaySpellAttackBonus && (
              <button
                type="button"
                onClick={() => pushRoll("Атака заклинанием", rollD20(spellAttackBonusValue))}
                className="rounded border border-violet-700/60 bg-violet-900/30 px-2.5 py-1 text-xs text-violet-200 hover:bg-violet-900/50"
              >
                Атака заклинанием {displaySpellAttackBonus}
              </button>
            )}
          </div>
          {lastRoll && (
            <div className="mt-2 rounded-lg border border-amber-700/50 bg-amber-950/30 px-3 py-2 text-xs text-amber-200 font-mono">
              {lastRoll}
            </div>
          )}
        </Section>
      </div>
    );
  }
  function renderAbilitiesTab() {
    const shown = sortByMode(canEdit ? characterAbilities : characterAbilities.filter((a) => a.equipped), sortMode);
    return (
      <div className={isDesktop ? "grid gap-4 xl:grid-cols-2 items-start" : "space-y-4"}>
        <Section
          title="Навыки и умения (D&D 5e)"
          extra={canEdit ? undefined : <SortToggle />}
        >
          {canEdit ? (
            <AbilityEditor
              abilities={characterAbilities}
              onChange={setCharacterAbilities}
              onApplyEffect={handleApplyAbilityEffect}
              catalogAbilities={catalogAbilities}
            />
          ) : shown.length === 0 ? (
            <p className="text-sm text-slate-500">Навыков пока нет.</p>
          ) : (
            <div className="space-y-2">
              {shown.map((a) => {
                const effect = abilityEffectLabel(a.effectStat, a.effectValue);
                return (
                  <div key={a.id} className={"rounded-lg border p-3 " + (a.equipped ? "border-emerald-700/60 bg-emerald-950/20" : "border-slate-700 bg-slate-900/50")}>
                    <div className="flex flex-wrap items-baseline gap-2">
                      {a.equipped && <span className="rounded bg-emerald-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">экипировано</span>}
                      <span className="font-semibold text-slate-200">{a.name}</span>
                      {effect && (
                        <span className="rounded bg-emerald-900/40 border border-emerald-700/40 px-2 py-0.5 text-[11px] text-emerald-300">
                          {effect}
                        </span>
                      )}
                    </div>
                    {a.description && (
                      <p className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{a.description}</p>
                    )}
                    {a.maxUses > 0 && (
                      <div className="mt-2">
                        <UsageBoxes max={a.maxUses} used={a.used} color="emerald" disabled={!canEdit} onChange={(used) => setCharacterAbilities((prev) => prev.map((x) => x.id === a.id ? { ...x, used } : x))} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Section>
      </div>
    );
  }
  function renderSpellsTab() {
    return (
      <div className={isDesktop ? "grid gap-4 xl:grid-cols-2 items-start" : "space-y-4"}>
        <Section title="Параметры магии">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] text-slate-500">
              {spellAuto ? "Авто: 8 + PB + мод. х-ки · мод. х-ки + PB" : "Ручные значения"}
            </span>
            {canEdit && (
              <button
                type="button"
                onClick={() => setSpellAuto(!spellAuto)}
                className={"rounded px-2 py-0.5 text-[10px] font-semibold transition " + (spellAuto ? "bg-emerald-900/50 text-emerald-300" : "bg-slate-700 text-slate-400")}
              >
                {spellAuto ? "авто" : "вручную"}
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <label className={labelClass}>Х-ка</label>
              {canEdit && !spellAuto ? (
                <input value={spellcastingAbility} onChange={(e) => setSpellcastingAbility(e.target.value)} className={inputClass} placeholder="ИНТ" />
              ) : (
                <div className={"font-bold " + (spellAuto ? "text-emerald-300" : "")}>{displaySpellcastingAbility || "—"}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>DC</label>
              {canEdit && !spellAuto ? (
                <NumberField min={0} value={spellSaveDc} onValueChange={setSpellSaveDc} className={inputClass} />
              ) : (
                <div className={"font-bold " + (spellAuto ? "text-emerald-300" : "")}>{displaySpellSaveDc}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Бонус</label>
              {canEdit && !spellAuto ? (
                <input value={spellAttackBonus} onChange={(e) => setSpellAttackBonus(e.target.value)} className={inputClass} />
              ) : (
                <div className={"font-bold " + (spellAuto ? "text-emerald-300" : "")}>{displaySpellAttackBonus || "—"}</div>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700 pt-2">
            <button
              type="button"
              disabled={!displaySpellAttackBonus}
              onClick={() => pushRoll("Атака заклинанием", rollD20(spellAttackBonusValue))}
              className="rounded border border-violet-700/60 bg-violet-900/30 px-2 py-1 text-[11px] text-violet-200 disabled:opacity-40"
            >
              Бросить атаку заклинанием
            </button>
            <button
              type="button"
              onClick={() => setConcentration(!concentration)}
              className={"rounded border px-2 py-1 text-[11px] font-semibold " + (concentration ? "border-violet-500 bg-violet-700/40 text-violet-100" : "border-slate-700 bg-slate-800 text-slate-400")}
            >
              Концентрация: {concentration ? "держится" : "нет"}
            </button>
          </div>
          {spellSlots.some((c) => c > 0) && (
            <div className="mt-3 border-t border-slate-700 pt-2">
              <span className="text-[11px] text-slate-400 block mb-1">Ячейки заклинаний (нажмите, чтобы потратить)</span>
              <div className="space-y-1.5">
                {spellSlots.map((max, circle) =>
                  max > 0 ? (
                    <div key={circle} className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400 w-16 shrink-0">{circle + 1} круг</span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: max }, (_, i) => {
                          const used = Math.min(spellSlotUses[circle] ?? 0, max);
                          const spent = i < used;
                          return (
                            <button
                              key={i}
                              type="button"
                              disabled={!canEdit}
                              onClick={() =>
                                setSpellSlotUses((prev) => {
                                  const next = [...prev];
                                  const current = Math.min(prev[circle] ?? 0, max);
                                  next[circle] = current >= max ? 0 : current + 1;
                                  return next;
                                })
                              }
                              title={spent ? "Восстановить ячейку" : "Потратить ячейку"}
                              className={"h-3.5 w-3.5 rounded-full border transition " + (spent ? "border-violet-500 bg-violet-500" : "border-slate-600 bg-slate-800 hover:border-violet-400")}
                            />
                          );
                        })}
                      </div>
                      <span className="text-[10px] text-slate-500">{max - Math.min(spellSlotUses[circle] ?? 0, max)} / {max}</span>
                    </div>
                  ) : null
                )}
              </div>
            </div>
          )}
        </Section>

        <Section title="Заклинания и заговоры" extra={canEdit ? undefined : <SortToggle />}>
          {canEdit ? (
            <SpellEditor
              entries={spellEntries}
              onChange={setSpellEntries}
              inputClass={inputClass}
              spells={catalogSpells}
            />
          ) : spellEntries.filter((s) => s.equipped).length === 0 ? (
            <p className="text-sm text-slate-500">Подготовленных заклинаний нет.</p>
          ) : (
            <div className="space-y-4">
              {groupSpellsByLevel(spellEntries.filter((s) => s.equipped)).map((group) => (
                <div key={group.level}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {spellLevelLabel(group.level)}
                  </h3>
                  <div className="space-y-2">
                    {sortByMode(group.spells, sortMode).map((spell) => (
                      <div key={spell.id} className={"rounded-lg border p-2 " + (spell.equipped ? "border-cyan-700/60 bg-cyan-950/20" : "border-slate-700 bg-slate-800/40")}>
                        <div className="flex flex-wrap items-baseline gap-2">
                          {spell.equipped && <span className="rounded bg-cyan-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">экипировано</span>}
                          <span className="font-semibold text-slate-200">{spell.name}</span>
                          {spell.school && <span className="text-xs text-slate-500">{spell.school}</span>}
                          {spell.url && (
                            <a
                              href={spell.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-cyan-300 hover:text-cyan-200"
                            >
                              ссылка
                            </a>
                          )}
                        </div>
                        {spell.description && (
                          <p className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{spell.description}</p>
                        )}
                        {spell.maxUses > 0 && (
                          <div className="mt-2">
                            <UsageBoxes max={spell.maxUses} used={spell.used} color="cyan" disabled={!canEdit} onChange={(used) => setSpellEntries((prev) => prev.map((x) => x.id === spell.id ? { ...x, used } : x))} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>
    );
  }
  function renderDetailsTab() {
    // Порядок намеренный: сначала золото и вещи, затем заметки, потом остальное.
    const textFields = [
      { label: "Снаряжение", value: equipment, set: setEquipment },
      { label: "Заметки", value: notes, set: setNotes },
      { label: "Черты характера", value: personalityTraits, set: setPersonalityTraits },
      { label: "Идеалы", value: ideals, set: setIdeals },
      { label: "Привязанности", value: bonds, set: setBonds },
      { label: "Слабости", value: flaws, set: setFlaws },
      { label: "Особенности и черты", value: featuresAndTraits, set: setFeaturesAndTraits },
      { label: "Предыстория", value: backstory, set: setBackstory },
    ];

    return (
      <div className={isDesktop ? "grid gap-4 xl:grid-cols-2 items-start" : "space-y-4"}>
        <Section title="Переноска">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <div>
                <label className={labelClass}>Золото (зм.)</label>
                {canEdit ? (
                  <NumberField min={0} max={999999} value={gold} onValueChange={setGold} className="w-32 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-yellow-300 font-semibold outline-none focus:border-amber-400" />
                ) : (
                  <span className="font-bold text-yellow-300">{gold} зм</span>
                )}
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400 block">Вес золота (50 зм = 1 фнт.)</span>
                <span className="font-semibold text-yellow-300">{formatWeight(gold / 50)} фнт.</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-400">Общий вес инвентаря и золота</span>
              <span className="font-semibold text-amber-300">{formatWeight(currentWeight)} фнт.</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Переноска (D&amp;D 5e): до {formatWeight(effectiveStats.str * 5)} фнт. без штрафа. Больше нормы — скорость -10, свыше x2 — -20, свыше x3 (макс. {formatWeight(effectiveStats.str * 15)}) — скорость падает до 0.
            </p>
            <div className={"rounded-lg border px-3 py-2 text-sm " + (encumbrance.stage === "over" ? "border-red-700/60 bg-red-950/30 text-red-200" : encumbrance.stage === "heavy" ? "border-red-700/50 bg-red-950/20 text-red-300" : encumbrance.stage === "encumbered" ? "border-amber-700/50 bg-amber-950/20 text-amber-200" : "border-emerald-800/50 bg-emerald-950/20 text-emerald-300") }>
              <div className="font-semibold">{encumbrance.label}</div>
              <div className="mt-0.5 text-xs opacity-90">
                Скорость: {moveSpeed} фт.{encumbrance.speedPenalty > 0 ? " (база " + speed + " фт., штраф -" + (encumbrance.speedPenalty >= 999 ? speed : encumbrance.speedPenalty) + " фт.)" : " (без штрафа)"}
              </div>
              {encumbrance.stage === "over" && <div className="mt-1 text-xs">Персонаж перегружен и не может передвигаться, пока вес выше максимума.</div>}
            </div>
            <p className="text-[11px] text-slate-500">Инвентарь и экипировка редактируются во вкладке «Бой».</p>
          </div>
        </Section>

        {textFields.map((f) => (
          <Section key={f.label} title={f.label}>
            {canEdit ? (
              <textarea
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm resize-none"
              />
            ) : (
              <p className="text-sm text-slate-300 whitespace-pre-wrap">{f.value || "-"}</p>
            )}
          </Section>
        ))}

        {availableFeatures.length > 0 && (
          <Section title={`Умения по уровням (${availableFeatures.length})`} defaultOpen={false}>
            <div className="space-y-2">
              {availableFeatures.map((feature) => (
                <div key={feature.id} className="rounded-lg border border-slate-700/70 bg-slate-900/50 p-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-amber-200">{feature.name}</span>
                    <span className="text-[11px] text-slate-500">ур. {feature.level}</span>
                  </div>
                  {feature.description && (
                    <p className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{feature.description}</p>
                  )}
                  {feature.effectStat && (
                    <p className="mt-1 text-[11px] text-emerald-300">
                      Автоэффект: {feature.effectValue >= 0 ? "+" : ""}{feature.effectValue} {feature.effectStat}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        <Link
          href="/guide"
          className="block rounded-xl border border-slate-700 bg-slate-800/40 p-4 text-sm text-cyan-300 hover:border-cyan-500/60 transition"
        >
          Не понимаешь, что кидать? → Гайд для новичков
        </Link>
      </div>
    );
  }
  if (isDesktop) {
    return (
      <HeroAccentContext.Provider value={accentBorder}>
      <div className="text-white">
        <div className="sticky top-0 z-30 -mx-4 mb-5 border-b border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={
                    "rounded-lg border px-3 py-1.5 text-sm font-semibold transition " +
                    (activeTab === tab
                      ? "border-amber-500 bg-amber-600/30 text-amber-100"
                      : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-amber-700/70 hover:text-amber-200")
                  }
                >
                  {TAB_LABELS[tab]}
                </button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {lastRoll && <span className="text-[11px] font-mono text-amber-200">{lastRoll}</span>}
              {error && <span className="text-sm text-red-400">{error}</span>}
              {success && <span className="text-sm text-green-400">Сохранено</span>}
              {canEdit && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isPending}
                  className={
                    "rounded-lg px-5 py-2 text-sm font-semibold text-white transition " +
                    (success ? "bg-green-600 hover:bg-green-500" : "bg-amber-600 hover:bg-amber-500") +
                    (isPending ? " opacity-50" : "")
                  }
                >
                  {isPending ? "Сохранение…" : success ? "Сохранено" : "Сохранить"}
                </button>
              )}
            </div>
          </div>
        </div>

        {activeTab === "stats" && renderStatsTab()}
        {activeTab === "combat" && renderCombatTab()}
        {activeTab === "abilities" && renderAbilitiesTab()}
        {activeTab === "spells" && renderSpellsTab()}
        {activeTab === "details" && renderDetailsTab()}
      </div>
      </HeroAccentContext.Provider>
    );
  }

  return (
    <HeroAccentContext.Provider value={accentBorder}>
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      <div ref={headerRef} className="sticky top-0 z-30 bg-slate-900/95 border-b border-slate-800 px-4 py-3">
        <Link
          href={`/${character.campaign?.slug ?? ""}`}
          className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 hover:text-amber-100 transition"
        >
          <ArrowLeft size={16} />
          К кампании
        </Link>
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold truncate">{character.name}</h1>
              {heroStars && <HeroStars stars={heroStars.stars} active={heroStars.active} />}
            </div>
            <p className="text-xs text-slate-400 truncate">
              {character.race} {character.class} &bull; Lv.{level}
            </p>
            <div className="mt-0.5 flex items-center gap-3 text-xs font-mono">
              <span className={hp >= maxHp ? "text-green-400" : hp <= maxHp * 0.3 ? "text-red-400" : "text-yellow-400"}>
                HP {hp}/{maxHp}
              </span>
              <span className="text-cyan-400">КД {displayAc}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-2">
            {canEdit && (
              <button
                onClick={handleSave}
                disabled={isPending}
                className={
                  "px-4 py-1.5 rounded-lg text-sm font-semibold transition " +
                  (success
                    ? "bg-green-600 text-white"
                    : "bg-amber-600 hover:bg-amber-700 text-white") +
                  (isPending ? " opacity-50" : "")
                }
              >
                {isPending ? "..." : "Save"}
              </button>
            )}
            {canEdit && (
              <button
                onClick={handleDelete}
                disabled={isPending}
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-red-700 hover:bg-red-600 text-white transition disabled:opacity-50"
              >
                X
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 flex border-t border-slate-800 pt-1">
          {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              title={TAB_LABELS[tab]}
              aria-label={TAB_LABELS[tab]}
              className={
                "flex-1 py-1.5 rounded-lg text-center text-xs font-bold transition " +
                (activeTab === tab
                  ? "text-amber-300 bg-amber-600/25 border border-amber-500/60"
                  : "text-slate-500 hover:text-slate-300")
              }
            >
              {TAB_ICONS[tab]}
              <span className="hidden sm:inline ml-1 text-[11px] font-semibold">{TAB_LABELS[tab]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 px-4 py-4">
        {error && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-sm text-red-300">
            {error}
          </div>
        )}
        {lastRoll && (
          <div className="mb-3 rounded-lg border border-amber-700/50 bg-amber-950/30 px-3 py-2 text-xs font-mono text-amber-200">
            {lastRoll}
          </div>
        )}

        {activeTab === "stats" && renderStatsTab()}
        {activeTab === "combat" && renderCombatTab()}
        {activeTab === "abilities" && renderAbilitiesTab()}
        {activeTab === "spells" && renderSpellsTab()}
        {activeTab === "details" && renderDetailsTab()}
      </div>
    </div>
    </HeroAccentContext.Provider>
  );
}
