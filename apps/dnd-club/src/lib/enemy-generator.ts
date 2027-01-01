import { generateBaseCharacter, type GeneratedAttack } from "@/lib/character-generator"
import { abilityModifier } from "@/lib/character-utils"
import type { InventoryItem } from "@/lib/inventory"
import { Prisma } from "@prisma/client"

type EnemyTemplate = {
  /** Название существа и его «классовая» роль для генератора 5e. */
  name: string
  race: string
  className: string
  cr: string
  level: number
  /** Множитель хитов поверх формулы персонажа. */
  hpMult: number
  acBonus: number
  speed: number
  weapon: string
  damage?: string
  tactic: string
  loot: string
  badge: string
}

const ENEMY_TEMPLATES: EnemyTemplate[] = [
  {
    name: "Гоблин-разведчик",
    race: "Гоблин",
    className: "Плут",
    cr: "1/4",
    level: 1,
    hpMult: 0.7,
    acBonus: 0,
    speed: 30,
    weapon: "Ржавый кинжал",
    tactic: "Налетает из тени и сразу отступает за укрытие.",
    loot: "Монеты и обрывки карты",
    badge: "🏹",
  },
  {
    name: "Кобольд-подрывник",
    race: "Кобольд",
    className: "Изобретатель",
    cr: "1/4",
    level: 1,
    hpMult: 0.65,
    acBonus: 0,
    speed: 30,
    weapon: "Короткий арбалет",
    tactic: "Ставит ловушки и стреляет из-за угла.",
    loot: "Порох, детали ловушки",
    badge: "💣",
  },
  {
    name: "Орк-берсерк",
    race: "Орк",
    className: "Варвар",
    cr: "1/2",
    level: 2,
    hpMult: 1.2,
    acBonus: 0,
    speed: 30,
    weapon: "Ржавая секира",
    damage: "1d12",
    tactic: "Рвётся в ближний бой, игнорирует боль.",
    loot: "Трофеи с прошлых боёв",
    badge: "🪓",
  },
  {
    name: "Скелет-страж",
    race: "Нежить",
    className: "Воин",
    cr: "1/4",
    level: 1,
    hpMult: 0.85,
    acBonus: 1,
    speed: 30,
    weapon: "Короткий меч и щит",
    tactic: "Держит проход, не отступает ни на шаг.",
    loot: "Старый щит, костяные игральные кости",
    badge: "💀",
  },
  {
    name: "Зомби-слуга",
    race: "Нежить",
    className: "Воин",
    cr: "1/4",
    level: 1,
    hpMult: 1.3,
    acBonus: -2,
    speed: 20,
    weapon: "Кулаки",
    damage: "1d6",
    tactic: "Медленно, но неумолимо идёт на ближайшую цель.",
    loot: "Оборванная одежда",
    badge: "🧟",
  },
  {
    name: "Культист Тёмного Котла",
    race: "Человек",
    className: "Колдун",
    cr: "1/2",
    level: 2,
    hpMult: 0.9,
    acBonus: 0,
    speed: 30,
    weapon: "Ритуальный кинжал",
    tactic: "Призывает тень и держит дистанцию.",
    loot: "Свиток ритуала, чёрная свеча",
    badge: "🕯️",
  },
  {
    name: "Разбойник с крыши",
    race: "Полурослик",
    className: "Плут",
    cr: "1/2",
    level: 3,
    hpMult: 0.85,
    acBonus: 1,
    speed: 30,
    weapon: "Короткий лук",
    tactic: "Стреляет сверху, меняет позицию каждый ход.",
    loot: "Кошелёк городского стража",
    badge: "🏹",
  },
  {
    name: "Капитан стражи",
    race: "Человек",
    className: "Паладин",
    cr: "2",
    level: 4,
    hpMult: 1.15,
    acBonus: 1,
    speed: 30,
    weapon: "Длинный меч капитана",
    tactic: "Прикрывает союзников щитом, бьёт точно и честно.",
    loot: "Значок стражи, ключ от караулки",
    badge: "🛡️",
  },
  {
    name: "Некромант подземелья",
    race: "Человек",
    className: "Волшебник",
    cr: "3",
    level: 5,
    hpMult: 0.85,
    acBonus: 0,
    speed: 30,
    weapon: "Посох костей",
    tactic: "Поднимает павших и ослабляет героев заклинаниями.",
    loot: "Книга запретных заклинаний",
    badge: "📖",
  },
  {
    name: "Огр-громила",
    race: "Огр",
    className: "Варвар",
    cr: "2",
    level: 4,
    hpMult: 1.5,
    acBonus: 0,
    speed: 40,
    weapon: "Бревно",
    damage: "2d6",
    tactic: "Сокрушает барьеры и бьёт самых крупных героев.",
    loot: "Огромный мешок добычи",
    badge: "🪨",
  },
  {
    name: "Тролль болотный",
    race: "Тролль",
    className: "Варвар",
    cr: "5",
    level: 6,
    hpMult: 1.8,
    acBonus: 1,
    speed: 30,
    weapon: "Когти и клыки",
    damage: "1d8",
    tactic: "Регенерирует между атаками, не любит огонь.",
    loot: "Болотный самоцвет",
    badge: "🐊",
  },
  {
    name: "Каменный голем",
    race: "Конструкт",
    className: "Воин",
    cr: "5",
    level: 6,
    hpMult: 1.9,
    acBonus: 4,
    speed: 20,
    weapon: "Каменные кулаки",
    damage: "2d6",
    tactic: "Неутомимо идёт вперёд, почти невосприимчив к магии.",
    loot: "Осколок рунического сердца",
    badge: "🗿",
  },
  {
    name: "Дракончик пепла",
    race: "Дракон",
    className: "Чародей",
    cr: "4",
    level: 5,
    hpMult: 1.4,
    acBonus: 2,
    speed: 40,
    weapon: "Огненное дыхание",
    damage: "2d6",
    tactic: "Парит над полем боя и выжигает целый ряд клеток.",
    loot: "Чешуя и драгоценный клад",
    badge: "🐉",
  },
]

export type GeneratedEnemy = {
  name: string
  race: string
  className: string
  level: number
  enemyKind: string
  hp: number
  maxHp: number
  ac: number
  initiative: number
  speed: number
  proficiencyBonus: number
  hitDice: string
  hitDiceTotal: number
  stats: Record<string, number>
  sheet: Prisma.InputJsonValue
  equipment: string
  gold: number
  inventory: InventoryItem[]
  notes: string
  alignment: string
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

/** Случайный враг 5e: характеристики 4d6-худший, оружие, атаки, хиты, КД и добыча. */
export function generateEnemyCharacter(options?: {
  templateIndex?: number
  level?: number
  name?: string
}): GeneratedEnemy {
  const template =
    options?.templateIndex !== undefined && ENEMY_TEMPLATES[options.templateIndex]
      ? ENEMY_TEMPLATES[options.templateIndex]
      : pick(ENEMY_TEMPLATES)

  const level = Math.max(1, Math.min(20, Math.floor(options?.level ?? template.level) || template.level))
  const base = generateBaseCharacter(template.className, template.race, level)

  const maxHp = Math.max(3, Math.round(base.maxHp * template.hpMult))
  const ac = Math.max(8, base.ac + template.acBonus)
  const attacks: GeneratedAttack[] = base.attacks.map((attack, index) => {
    if (index !== 0) return attack
    const damageMod = abilityModifier(base.stats[template.className === "Плут" || template.className === "Следопыт" ? "dex" : "str"])
    const dice = template.damage ?? attack.damage.split(" ")[0]
    return {
      ...attack,
      name: template.weapon,
      damage: `${dice}${damageMod >= 0 ? "+" : ""}${damageMod} ${attack.type}`,
    }
  })

  const sheet: Prisma.InputJsonValue = {
    savingThrows: base.savingThrows,
    skills: base.skills,
    attacks,
    spellEntries: [],
    characterAbilities: [],
    raceBonuses: base.raceBonuses,
    featuresAndTraits: `Тактика: ${template.tactic}\nДобыча: ${template.loot}`,
    spellcastingAbility: base.spellcastingAbility,
    spellSaveDc: base.spellSaveDc,
    spellAttackBonus: base.spellAttackBonus === "" ? 0 : Number(base.spellAttackBonus),
    passivePerception: 10 + abilityModifier(base.stats.wis),
  } as unknown as Prisma.InputJsonValue

  return {
    name: (options?.name || "").trim() || template.name,
    race: template.race,
    className: template.className,
    level,
    enemyKind: `Уровень угрозы ${template.cr} · ${template.badge}`,
    hp: maxHp,
    maxHp,
    ac,
    initiative: base.initiative,
    speed: template.speed,
    proficiencyBonus: base.proficiencyBonus,
    hitDice: base.hitDice,
    hitDiceTotal: base.hitDiceTotal,
    stats: base.stats as Record<string, number>,
    sheet,
    equipment: attacks.map((attack) => attack.name).join(", "),
    gold: base.gold,
    inventory: base.inventory,
    notes: `${template.tactic} Добыча: ${template.loot}.`,
    alignment: "Нейтрально-злой",
  }
}

export function enemyTemplateNames(): { name: string; badge: string; cr: string }[] {
  return ENEMY_TEMPLATES.map((template) => ({
    name: template.name,
    badge: template.badge,
    cr: template.cr,
  }))
}
