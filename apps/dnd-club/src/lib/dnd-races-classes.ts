import { SKILL_KEYS } from "@/lib/character-utils"
import type { CatalogClass, CatalogRace } from "@/lib/catalog-types"

/** Статический SRD-набор рас и классов: используется для первичного наполнения БД и как fallback. */
export const STANDARD_RACES: Omit<CatalogRace, "id" | "updatedAt">[] = [
  { name: "Человек", abilityBonuses: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, speed: 30, size: "Средний", description: "+1 ко всем характеристикам. Владение одним навыком на выбор и дополнительный язык." },
  { name: "Эльф", abilityBonuses: { dex: 2 }, speed: 30, size: "Средний", description: "+2 к Ловкости. Тёмное зрение, владение мечом, луком и длинным луком, сопротивление очарованию." },
  { name: "Дварф", abilityBonuses: { con: 2 }, speed: 25, size: "Средний", description: "+2 к Телосложению. Тёмное зрение, сопротивление яду, владение топором, молотом и щитом." },
  { name: "Полурослик", abilityBonuses: { dex: 2 }, speed: 25, size: "Маленький", description: "+2 к Ловкости. Удача (переброс 1 на d20), храбрость, владение коротким луком." },
  { name: "Гном", abilityBonuses: { int: 2 }, speed: 25, size: "Маленький", description: "+2 к Интеллекту. Тёмное зрение, преимущество на спасброски Интеллекта от магии." },
  { name: "Полуэльф", abilityBonuses: { cha: 2, dex: 1, con: 1 }, speed: 30, size: "Средний", description: "+2 к Харизме, +1 к Ловкости и Телосложению. Тёмное зрение, два навыка на выбор." },
  { name: "Полуорк", abilityBonuses: { str: 2, con: 1 }, speed: 30, size: "Средний", description: "+2 к Силе, +1 к Телосложению. Тёмное зрение, свирепая атака при падении до 0 хитов." },
  { name: "Тифлинг", abilityBonuses: { cha: 2, int: 1 }, speed: 30, size: "Средний", description: "+2 к Харизме, +1 к Интеллекту. Сопротивление огню, владение лёгким арбалетом и кинжалом." },
  { name: "Драконорожденный", abilityBonuses: { str: 2, cha: 1 }, speed: 30, size: "Средний", description: "+2 к Силе, +1 к Харизме. Дыхание дракона и сопротивление выбранному типу урона." },
  { name: "Орк", abilityBonuses: { str: 2, con: 1 }, speed: 30, size: "Средний", description: "+2 к Силе, +1 к Телосложению. Тёмное зрение, свирепая атака, владение секирой и топориком." },
  { name: "Аасимар", abilityBonuses: { cha: 2, wis: 1 }, speed: 30, size: "Средний", description: "+2 к Харизме, +1 к Мудрости. Врождённое колдовство: заговор и заклинание «Свет»." },
  { name: "Голиаф", abilityBonuses: { str: 2, con: 1 }, speed: 30, size: "Средний", description: "+2 к Силе, +1 к Телосложению. Гигантская сила (переносимый вес ×2) и броски камней." },
]

type KitEntry = { name: string; qty: number }

type StaticClass = Omit<CatalogClass, "id" | "updatedAt">

const kit = (...entries: [string, number?][]): KitEntry[] =>
  entries.map(([name, qty]) => ({ name, qty: qty ?? 1 }))

const gold = (dice: number, sides = 4, multiplier = 10) => ({ dice, sides, multiplier })

export const STANDARD_CLASSES: StaticClass[] = [
  {
    name: "Варвар", hitDie: "d12", savingThrows: ["str", "con"], skillOptions: ["animal_handling", "athletics", "intimidation", "nature", "perception", "survival"],
    skillCount: 2, spellcastingAbility: "", casterKind: "none",
    startingEquipment: kit(["Секира"], ["Топорик", 2], ["Набор исследователя"], ["Метательное копьё", 4]),
    startingGold: gold(2),
    description: "Ярость, Небронированная защита (10 + ЛВК + ВЫН), Второе дыхание. Владение простым и воинским оружием, щитами.",
  },
  {
    name: "Бард", hitDie: "d8", savingThrows: ["dex", "cha"], skillOptions: SKILL_KEYS as string[],
    skillCount: 3, spellcastingAbility: "cha", casterKind: "full",
    startingEquipment: kit(["Рапира"], ["Кожаный доспех"], ["Кинжал"], ["Набор дипломата"], ["Музыкальный инструмент"]),
    startingGold: gold(5),
    description: "Вдохновение барда, Песнь отдыха. Владение лёгкими доспехами, простым оружием и музыкальными инструментами.",
  },
  {
    name: "Воин", hitDie: "d10", savingThrows: ["str", "con"], skillOptions: ["acrobatics", "animal_handling", "athletics", "history", "insight", "intimidation", "perception", "survival"],
    skillCount: 2, spellcastingAbility: "", casterKind: "none",
    startingEquipment: kit(["Кольчуга"], ["Длинный меч"], ["Щит"], ["Набор исследователя"], ["Топорик", 2]),
    startingGold: gold(5),
    description: "Всплеск действий, Второе дыхание. Владение всеми доспехами, щитами, простым и воинским оружием.",
  },
  {
    name: "Друид", hitDie: "d8", savingThrows: ["int", "wis"], skillOptions: ["arcana", "animal_handling", "insight", "medicine", "nature", "perception", "religion", "survival"],
    skillCount: 2, spellcastingAbility: "wis", casterKind: "full",
    startingEquipment: kit(["Ятаган"], ["Кожаный доспех"], ["Щит"], ["Компонентный мешочек"], ["Набор исследователя"]),
    startingGold: gold(2),
    description: "Естественная форма, Природный защитник. Владение лёгкими и средними доспехами, щитами, туным оружием.",
  },
  {
    name: "Жрец", hitDie: "d8", savingThrows: ["wis", "cha"], skillOptions: ["history", "insight", "medicine", "persuasion", "religion"],
    skillCount: 2, spellcastingAbility: "wis", casterKind: "full",
    startingEquipment: kit(["Булава"], ["Чешуйчатый доспех"], ["Щит"], ["Священный символ"], ["Набор священника"]),
    startingGold: gold(5),
    description: "Божественный домен, Канал божественности. Владение всеми доспехами, щитами, простым оружием.",
  },
  {
    name: "Монах", hitDie: "d8", savingThrows: ["str", "dex"], skillOptions: ["acrobatics", "athletics", "history", "insight", "religion", "stealth"],
    skillCount: 2, spellcastingAbility: "", casterKind: "none",
    startingEquipment: kit(["Короткий меч"], ["Дротик", 10], ["Набор исследователя"]),
    startingGold: gold(5, 4, 1),
    description: "Небронированная защита (10 + ЛВК + МДР), Быстрое движение, Безоружная атака. Владение коротким мечом и простыми оружиями.",
  },
  {
    name: "Паладин", hitDie: "d10", savingThrows: ["wis", "cha"], skillOptions: ["athletics", "insight", "intimidation", "medicine", "persuasion", "religion"],
    skillCount: 2, spellcastingAbility: "cha", casterKind: "half",
    startingEquipment: kit(["Кольчуга"], ["Длинный меч"], ["Щит"], ["Метательное копьё", 5], ["Священный символ"], ["Набор священника"]),
    startingGold: gold(5),
    description: "Божественная ярость, Божественный удар, Клятва. Владение всеми доспехами, щитами, простым и воинским оружием.",
  },
  {
    name: "Следопыт", hitDie: "d10", savingThrows: ["str", "dex"], skillOptions: ["animal_handling", "athletics", "insight", "investigation", "nature", "perception", "stealth", "survival"],
    skillCount: 3, spellcastingAbility: "wis", casterKind: "half",
    startingEquipment: kit(["Чешуйчатый доспех"], ["Короткий меч", 2], ["Длинный лук"], ["Стрелы (20)"], ["Набор исследователя"]),
    startingGold: gold(5),
    description: "Охотничий маркер, Естественный следопыт. Владение лёгкими и средними доспехами, щитами, простым и воинским оружием.",
  },
  {
    name: "Плут", hitDie: "d8", savingThrows: ["dex", "int"], skillOptions: ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "performance", "persuasion", "sleight_of_hand", "stealth"],
    skillCount: 4, spellcastingAbility: "", casterKind: "none",
    startingEquipment: kit(["Кожаный доспех"], ["Кинжал", 2], ["Короткий меч"], ["Короткий лук"], ["Стрелы (20)"], ["Воровские инструменты"], ["Набор взломщика"]),
    startingGold: gold(4),
    description: "Скрытая атака (1d6), Ловкость рук, Скрытность. Владение лёгкими доспехами, проницательным оружием и воровскими инструментами.",
  },
  {
    name: "Чародей", hitDie: "d6", savingThrows: ["con", "cha"], skillOptions: ["arcana", "deception", "insight", "intimidation", "persuasion", "religion"],
    skillCount: 2, spellcastingAbility: "cha", casterKind: "full",
    startingEquipment: kit(["Кинжал", 2], ["Компонентный мешочек"], ["Набор подземелья"]),
    startingGold: gold(3),
    description: "Врождённое колдовство, Метаморфозия. Владение кинжалом, дротиком, посохом и компонентным мешочком.",
  },
  {
    name: "Волшебник", hitDie: "d6", savingThrows: ["int", "wis"], skillOptions: ["arcana", "history", "insight", "investigation", "medicine", "religion"],
    skillCount: 2, spellcastingAbility: "int", casterKind: "full",
    startingEquipment: kit(["Боевой посох"], ["Кинжал"], ["Компонентный мешочек"], ["Набор учёного"], ["Книга"]),
    startingGold: gold(4),
    description: "Магическое восстановление, Запись заклинаний в книгу. Владение кинжалом, дротиком, посохом и компонентным мешочком.",
  },
  {
    name: "Колдун", hitDie: "d8", savingThrows: ["wis", "cha"], skillOptions: ["arcana", "deception", "history", "intimidation", "investigation", "nature", "religion"],
    skillCount: 2, spellcastingAbility: "cha", casterKind: "warlock",
    startingEquipment: kit(["Кожаный доспех"], ["Кинжал", 2], ["Лёгкий арбалет"], ["Болты (20)"], ["Компонентный мешочек"], ["Набор учёного"]),
    startingGold: gold(4),
    description: "Договор, Врождённое колдовство, Магическое восстановление при коротком отдыхе. Владение лёгкими доспехами и простым оружием.",
  },
  {
    name: "Изобретатель", hitDie: "d8", savingThrows: ["con", "int"], skillOptions: ["arcana", "history", "investigation", "medicine", "nature", "perception", "sleight_of_hand"],
    skillCount: 2, spellcastingAbility: "int", casterKind: "half",
    startingEquipment: kit(["Чешуйчатый доспех"], ["Щит"], ["Кинжал", 2], ["Воровские инструменты"], ["Набор подземелья"]),
    startingGold: gold(5),
    description: "Магические изделия, Инфузия предметов. Владение лёгкими и средними доспехами, щитами, простым оружием и инструментами.",
  },
]
