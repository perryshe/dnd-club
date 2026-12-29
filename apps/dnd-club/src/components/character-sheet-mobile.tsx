"use client";

import { createContext, useContext, useState, useTransition, useRef, useEffect } from "react";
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
import SpellEditor from "@/components/spell-editor";
import AbilityEditor from "@/components/ability-editor";
import SortToggle, { sortByMode, useSortMode } from "@/components/sort-toggle";
import HeroStars from "@/components/hero-stars";
import type { HeroStarInfo } from "@/lib/hero-stars";
import {
  normalizeInventory,
  inventoryWeight,
  itemWeight,
  formatWeight,
  type InventoryItem,
} from "@/lib/inventory";
import {
  legacySpellsToEntries,
  normalizeSpellEntries,
  groupSpellsByLevel,
  spellLevelLabel,
  type SpellEntry,
} from "@/lib/dnd-spells"
import { carryingCapacity, effectiveSpeed, encumbranceStatus } from "@/lib/encumbrance";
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
  const [level, setLevel] = useState(character.level || 1);
  const [background, setBackground] = useState(character.background || "");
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
  const [featuresAndTraits, setFeaturesAndTraits] = useState(sheet.featuresAndTraits || "");
  const [spellcastingAbility, setSpellcastingAbility] = useState(sheet.spellcastingAbility || "");
  const [spellSaveDc, setSpellSaveDc] = useState(sheet.spellSaveDc ?? 0);
  const [spellAttackBonus, setSpellAttackBonus] = useState(sheet.spellAttackBonus || "");
  const [equipment, setEquipment] = useState(character.equipment || "");
  const [gold, setGold] = useState(character.gold ?? 0);
  const [inventory, setInventory] = useState<InventoryItem[]>(() => normalizeInventory(character.inventory));
  const [backstory, setBackstory] = useState(character.backstory || "");
  const [notes, setNotes] = useState(character.notes || "");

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
    applyAbilityEffect(stat, value, updateAbilityEffectField);
  }

  async function handleSave() {
    const fd = new FormData();
    fd.set("name", name);
    fd.set("race", race);
    fd.set("class", charClass);
    fd.set("level", String(level));
    fd.set("background", background);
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
    fd.set("hp", String(hp));
    fd.set("maxHp", String(maxHp));
    fd.set("tempHp", String(tempHp));
    fd.set("ac", String(ac));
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
    fd.set("spellcastingAbility", spellcastingAbility);
    fd.set("spellSaveDc", String(spellSaveDc));
    fd.set("spellAttackBonus", String(spellAttackBonus));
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

  const currentWeight = inventoryWeight(inventory, gold);
  const encumbrance = encumbranceStatus(stats.str, currentWeight);
  const moveSpeed = effectiveSpeed(speed, stats.str, currentWeight);

  function renderStatsTab() {
    return (
      <div className={isDesktop ? "grid gap-4 xl:grid-cols-2 items-start" : "space-y-4"}>
        <Section title="Основная информация" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className={labelClass}>Раса</label>
              {canEdit ? (
                <input value={race} onChange={(e) => setRace(e.target.value)} className={inputClass} />
              ) : (
                <div className="font-bold">{race}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Класс</label>
              {canEdit ? (
                <input value={charClass} onChange={(e) => setCharClass(e.target.value)} className={inputClass} />
              ) : (
                <div className="font-bold">{charClass}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Уровень</label>
              {canEdit ? (
                <NumberField min={1} value={level} onValueChange={setLevel} className={inputClass} />
              ) : (
                <div className="font-bold">{level}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Предыстория</label>
              {canEdit ? (
                <input value={background} onChange={(e) => setBackground(e.target.value)} className={inputClass} />
              ) : (
                <div className="font-bold">{background}</div>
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
              <span className="font-bold text-amber-300">{carryingCapacity(stats.str)} фнт</span>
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
              const mod = abilityModifier(score);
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
                    <span className="w-14 text-center text-lg font-bold">{score}</span>
                  )}
                  <span className="w-8 text-center">
                    <Modifier val={mod} />
                  </span>
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="Спасброски">
          <div className="space-y-1">
            {ABILITY_KEYS.map((key) => {
              const score = stats[key] ?? 10;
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
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="Навыки">
          <div className="space-y-1">
            {SKILL_KEYS.map((key) => {
              const score = stats[SKILL_ABILITY[key]] ?? 10;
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
                </div>
              );
            })}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-700">
            <span className="text-sm text-slate-400">Пассивная Внимательность: </span>
            <span className="font-bold text-amber-400">{passivePerception}</span>
          </div>
        </Section>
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
              <label className={labelClass}>КД</label>
              {canEdit ? (
                <NumberField min={1} value={ac} onValueChange={setAc} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{ac}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Инициатива</label>
              {canEdit ? (
                <NumberField allowNegative value={initiative} onValueChange={setInitiative} className={inputClass} />
              ) : (
                <div className="text-lg font-bold">{formatMod(initiative)}</div>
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
                <NumberField min={1} max={6} value={pb} onValueChange={setPb} className={inputClass} />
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
        </Section>

        <Section title="Спасброски от смерти">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400 w-16">Успехи:</span>
              {[0, 1, 2].map((i) => (
                <button
                  key={i}
                  disabled={!canEdit}
                  onClick={() => setDeathSaveSuccesses(i + 1 === deathSaveSuccesses ? i : deathSaveSuccesses > i ? i : i + 1)}
                  className={"w-8 h-8 rounded-full transition " + (i < deathSaveSuccesses ? "bg-green-600" : "border-2 border-slate-600")}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400 w-16">Провалы:</span>
              {[0, 1, 2].map((i) => (
                <button
                  key={i}
                  disabled={!canEdit}
                  onClick={() => setDeathSaveFailures(i + 1 === deathSaveFailures ? i : deathSaveFailures > i ? i : i + 1)}
                  className={"w-8 h-8 rounded-full transition " + (i < deathSaveFailures ? "bg-red-600" : "border-2 border-slate-600")}
                />
              ))}
            </div>
          </div>
        </Section>
        <Section title="Атаки">
          <div className="flex items-center justify-end mb-3">
            {canEdit && (
              <button onClick={addAttack} className="text-amber-400 hover:text-amber-300 text-sm font-semibold">
                + Добавить
              </button>
            )}
          </div>
          <div className="space-y-2">
            {attacks.length === 0 && <p className="text-slate-500 text-sm">Нет атак</p>}
            {attacks.map((atk, i) => (
              <div key={i} className="bg-slate-900/50 rounded-lg p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Название</label>
                    <input
                      value={atk.name}
                      onChange={(e) => updateAttack(i, "name", e.target.value)}
                      disabled={!canEdit}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Бонус</label>
                    <input
                      value={atk.atkBonus}
                      onChange={(e) => updateAttack(i, "atkBonus", e.target.value)}
                      disabled={!canEdit}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Урон</label>
                    <input
                      value={atk.damage}
                      onChange={(e) => updateAttack(i, "damage", e.target.value)}
                      disabled={!canEdit}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Тип</label>
                    <input
                      value={atk.type}
                      onChange={(e) => updateAttack(i, "type", e.target.value)}
                      disabled={!canEdit}
                      className={inputClass}
                    />
                  </div>
                </div>
                {canEdit && (
                  <button onClick={() => removeAttack(i)} className="mt-2 text-xs text-red-400 hover:text-red-300">
                    Удалить
                  </button>
                )}
              </div>
            ))}
          </div>
        </Section>
      </div>
    );
  }
  function renderAbilitiesTab() {
    const shown = sortByMode(characterAbilities, sortMode);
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
                  <div key={a.id} className="rounded-lg border border-slate-700 bg-slate-900/50 p-3">
                    <div className="flex flex-wrap items-baseline gap-2">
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
          <div className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <label className={labelClass}>Х-ка</label>
              {canEdit ? (
                <input value={spellcastingAbility} onChange={(e) => setSpellcastingAbility(e.target.value)} className={inputClass} placeholder="ИНТ" />
              ) : (
                <div className="font-bold">{spellcastingAbility}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>DC</label>
              {canEdit ? (
                <NumberField min={0} value={spellSaveDc} onValueChange={setSpellSaveDc} className={inputClass} />
              ) : (
                <div className="font-bold">{spellSaveDc}</div>
              )}
            </div>
            <div>
              <label className={labelClass}>Бонус</label>
              {canEdit ? (
                <input value={spellAttackBonus} onChange={(e) => setSpellAttackBonus(e.target.value)} className={inputClass} />
              ) : (
                <div className="font-bold">{spellAttackBonus}</div>
              )}
            </div>
          </div>
        </Section>

        <Section title="Заклинания и заговоры" extra={canEdit ? undefined : <SortToggle />}>
          {canEdit ? (
            <SpellEditor
              entries={spellEntries}
              onChange={setSpellEntries}
              inputClass={inputClass}
              spells={catalogSpells}
            />
          ) : spellEntries.length === 0 ? (
            <p className="text-sm text-slate-500">Заклинаний нет.</p>
          ) : (
            <div className="space-y-4">
              {groupSpellsByLevel(spellEntries).map((group) => (
                <div key={group.level}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {spellLevelLabel(group.level)}
                  </h3>
                  <div className="space-y-2">
                    {sortByMode(group.spells, sortMode).map((spell) => (
                      <div key={spell.id} className="rounded-lg border border-slate-700 bg-slate-800/40 p-2">
                        <div className="flex flex-wrap items-baseline gap-2">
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
        <Section title="Золото и инвентарь" extra={canEdit ? undefined : <SortToggle />}>
          {canEdit ? (
            <InventoryEditor
              gold={gold}
              onGoldChange={setGold}
              items={inventory}
              onItemsChange={setInventory}
              catalogItems={catalogItems}
            />
          ) : (
            <div className="space-y-3">
              <div>
                <span className="text-xs text-slate-400 block mb-1">Золото</span>
                <div className="text-lg font-bold text-amber-400">{gold} зм</div>
              </div>
              {inventory.length === 0 ? (
                <p className="text-sm text-slate-500">Инвентарь пуст</p>
              ) : (
                <ul className="space-y-1">
                  {sortByMode(inventory, sortMode).map((item) => (
                    <li key={item.id} className="text-sm text-slate-300">
                      <span className="font-semibold">{item.name}</span>
                      {item.qty > 1 && <span className="text-slate-500"> ×{item.qty}</span>}
                      {item.weight > 0 && (
                        <span className="text-slate-500"> · {formatWeight(itemWeight(item))}</span>
                      )}
                      {item.note && <span className="text-slate-500"> — {item.note}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-right text-sm text-slate-300">
                Вес базовый: <span className="font-bold text-amber-300">{carryingCapacity(stats.str)} фнт</span>
                {" · "}текущий:{" "}
                <span className="font-bold text-amber-300">
                  {formatWeight(currentWeight)}
                </span>
              </p>
            </div>
          )}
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
              <span className="text-cyan-400">КД {ac}</span>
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
