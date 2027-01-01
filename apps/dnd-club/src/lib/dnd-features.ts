import type { CatalogFeature } from "@/lib/catalog-types"
import type { CharacterAbility } from "@/lib/character-abilities"

/** Классовые и подклассовые умения D&D 5e по уровням. */
export const STANDARD_FEATURES: Omit<CatalogFeature, "id">[] = [
  // Варвар
  { className: "Варвар", subclass: "", name: "Ярость", level: 1, description: "Бонусным действием: преимущество на проверки и спасброски Силы, +2 к урону ближней атакой, сопротивление дробящему, колющему и режущему урону.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Неустрашимость", level: 2, description: "Преимущество на спасброски от эффектов страха; страх прерывается, если вы впадаете в ярость.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Опасный предлог", level: 3, description: "Когда вы в ярости, враги, которых вы можете видеть, имеют помеху на атаки по вам, если рядом есть другой доступный источник.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Быстрый бегун", level: 5, description: "Ваша скорость увеличивается на 10 футов, пока вы не в тяжёлой броне.", effectStat: "speed", effectValue: 10 },
  { className: "Варвар", subclass: "", name: "Дополнительная атака", level: 5, description: "При действии «Атака» можно атаковать дважды.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта на выбор.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Улучшение характеристик (8)", level: 8, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Улучшение характеристик (12)", level: 12, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Улучшение характеристик (16)", level: 16, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "", name: "Улучшение характеристик (20)", level: 20, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "Путь дикого сердца", name: "Сердце дикого зверя", level: 3, description: "В ярости вы получаете преимущество на спасброски Телосложения и восстанавливаете хиты, когда падаете до 0.", effectStat: "", effectValue: 0 },
  { className: "Варвар", subclass: "Путь каменного духа", name: "Сопротивление камня", level: 3, description: "В ярости получаете сопротивление всем типам урона, кроме психического.", effectStat: "", effectValue: 0 },

  // Бард
  { className: "Бард", subclass: "", name: "Вдохновение барда", level: 1, description: "Даёте союзнику кубик d6 вдохновения для проверки, атаки или спасброска.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Песнь отдыха", level: 2, description: "Во время короткого отдыха восстанавливаете союзникам хиты: кубик вдохновения + модификатор Харизмы.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Контрпеснь", level: 3, description: "Реакцией мешаете заклинанию или эффекту, накладываемому в пределах 30 футов.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Улучшение характеристик (8)", level: 8, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Улучшение характеристик (12)", level: 12, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Улучшение характеристик (16)", level: 16, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "", name: "Улучшение характеристик (20)", level: 20, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Бард", subclass: "Коллегия отваги", name: "Облик отваги", level: 3, description: "Бонусным действием даёте себе и союзникам временные хиты и преимущество на спасброски от страха.", effectStat: "", effectValue: 0 },

  // Жрец
  { className: "Жрец", subclass: "", name: "Божественный домен", level: 1, description: "Получаете домен, список заклинаний и умение 1-го уровня выбранного домена.", effectStat: "", effectValue: 0 },
  { className: "Жрец", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к Мудрости (макс. 20) или черта на выбор.", effectStat: "", effectValue: 0 },
  { className: "Жрец", subclass: "Домен жизни", name: "Благословение жизни", level: 2, description: "Исцеляющие заклинания восстанавливают дополнительные хиты: 2 + круг заклинания.", effectStat: "", effectValue: 0 },
  { className: "Жрец", subclass: "Домен света", name: "Светоч истины", level: 2, description: "Действием изгоняете тьму и нежить, нанося урон сиянием.", effectStat: "", effectValue: 0 },

  // Друид
  { className: "Друид", subclass: "", name: "Естественная форма", level: 2, description: "Действием принимаете форму зверя, чьи хиты и атаки подменяют ваши.", effectStat: "", effectValue: 0 },
  { className: "Друид", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Друид", subclass: "Круг Луны", name: "Форма Луны", level: 2, description: "Можете превращаться в зверей с более высоким CR и восстанавливать хиты при превращении.", effectStat: "", effectValue: 0 },

  // Воин
  { className: "Воин", subclass: "", name: "Боевой стиль", level: 1, description: "Выберите стиль: защита (+1 к КД при ношении доспеха и щита), дуэль (+2 к урону) и др.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Второе дыхание", level: 2, description: "Бонусным действием восстанавливаете 1d10 + уровень хитов; раз за короткий или долгий отдых.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Дополнительная атака", level: 5, description: "При действии «Атака» можно атаковать дважды (трижды на 11-м, четырежды на 20-м уровне).", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (6)", level: 6, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (8)", level: 8, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (12)", level: 12, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (14)", level: 14, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (16)", level: 16, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "", name: "Улучшение характеристик (19)", level: 19, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "Чемпион", name: "Расширенный критический удар", level: 3, description: "Критический удар при выпадении 19 или 20 на d20.", effectStat: "", effectValue: 0 },
  { className: "Воин", subclass: "Чемпион", name: "Непоколебимый", level: 7, description: "+1 к КД, пока вы носите доспех.", effectStat: "ac", effectValue: 1 },
  { className: "Воин", subclass: "Боевой мастер", name: "Боевая фигура", level: 3, description: "Три маневра и три кубика превосходства d6, восстанавливаемых после отдыха.", effectStat: "", effectValue: 0 },

  // Монах
  { className: "Монах", subclass: "", name: "Невооружённая атака", level: 1, description: "Безоружные удары наносят 1d4 + модификатор Силы или Ловкости; бонусная атака кулаком.", effectStat: "", effectValue: 0 },
  { className: "Монах", subclass: "", name: "Незаметный шаг", level: 2, description: "Скорость увеличивается на 10 футов, пока вы не в доспехе и не держите щит.", effectStat: "speed", effectValue: 10 },
  { className: "Монах", subclass: "", name: "Дополнительная атака", level: 5, description: "При действии «Атака» можно совершить две безоружные атаки.", effectStat: "", effectValue: 0 },
  { className: "Монах", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Монах", subclass: "Путь Неустрашимого", name: "Уклоняющийся", level: 3, description: "Бонусным действием добавляете бонус мастерства к КД до начала следующего хода.", effectStat: "", effectValue: 0 },

  // Паладин
  { className: "Паладин", subclass: "", name: "Божественный удар", level: 2, description: "При попадании оружием тратите ячейку заклинания для доп. урона 2d8 за круг.", effectStat: "", effectValue: 0 },
  { className: "Паладин", subclass: "", name: "Божественная ярость", level: 3, description: "Действием: преимущество на спасброски и +2d8 к урону оружием за круг ячейки.", effectStat: "", effectValue: 0 },
  { className: "Паладин", subclass: "", name: "Аура защиты", level: 6, description: "Вы и союзники в 10 футах добавляете модификатор Харизмы к спасброскам.", effectStat: "", effectValue: 0 },
  { className: "Паладин", subclass: "", name: "Дополнительная атака", level: 5, description: "При действии «Атака» можно атаковать дважды.", effectStat: "", effectValue: 0 },
  { className: "Паладин", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Паладин", subclass: "Клятва Славы", name: "Вдохновляющий удар", level: 3, description: "Бонусным действием даёте союзнику вдохновение и временные хиты.", effectStat: "", effectValue: 0 },
  { className: "Паладин", subclass: "Клятва Защиты", name: "Защитный щит", level: 3, description: "Реакцией добавляете бонус мастерства к спасброску, если держите щит.", effectStat: "", effectValue: 0 },

  // Следопыт
  { className: "Следопыт", subclass: "", name: "Охотничий маркер", level: 3, description: "Бонусным действием помечаете цель: преимущество на атаки по ней и +1d6 урона от магии охоты.", effectStat: "", effectValue: 0 },
  { className: "Следопыт", subclass: "", name: "Дополнительная атака", level: 5, description: "При действии «Атака» можно атаковать дважды.", effectStat: "", effectValue: 0 },
  { className: "Следопыт", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },

  // Плут
  { className: "Плут", subclass: "", name: "Скрытая атака", level: 1, description: "Раз за ход при преимуществе или союзнике рядом добавляете 1d6 урона (растёт с уровнем).", effectStat: "", effectValue: 0 },
  { className: "Плут", subclass: "", name: "Ловкие действия", level: 2, description: "Бонусным действием отбегать, дезориентировать или прятаться.", effectStat: "", effectValue: 0 },
  { className: "Плут", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Плут", subclass: "", name: "Улучшение характеристик (8)", level: 8, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Плут", subclass: "Вор", name: "Быстрые руки", level: 3, description: "Бонусным действием обезвреживать ловушку, открывать замок или обворовывать карман.", effectStat: "", effectValue: 0 },

  // Чародей
  { className: "Чародей", subclass: "", name: "Врождённое колдовство", level: 1, description: "Преобразуете очки сорфонов в ячейки заклинаний и восстанавливаете их при коротком отдыхе.", effectStat: "", effectValue: 0 },
  { className: "Чародей", subclass: "", name: "Метаморфозия", level: 3, description: "Меняете проявление заклинаний, тратя очки сорфонов.", effectStat: "", effectValue: 0 },
  { className: "Чародей", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Чародей", subclass: "Кровная линия Дракона", name: "Драконье происхождение", level: 3, description: "Дополнительные хиты (+5 за каждый уровень) и сопротивление выбранному типу урона.", effectStat: "", effectValue: 0 },

  // Колдун
  { className: "Колдун", subclass: "", name: "Пакт", level: 3, description: "Получаете черту пакта и список заклинаний покровителя.", effectStat: "", effectValue: 0 },
  { className: "Колдун", subclass: "", name: "Восстановление очков", level: 2, description: "При коротком отдыхе восстанавливаете все потраченные ячейки заклинаний.", effectStat: "", effectValue: 0 },
  { className: "Колдун", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
  { className: "Колдун", subclass: "Пакт Неба", name: "Левитация", level: 3, description: "Бонусным действием парите над землёй до конца хода.", effectStat: "", effectValue: 0 },

  // Волшебник
  { className: "Волшебник", subclass: "", name: "Восстановление магической энергии", level: 2, description: "При коротком отдыхе восстанавливаете ячейки заклинаний суммарного круга до половины вашего уровня.", effectStat: "", effectValue: 0 },
  { className: "Волшебник", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к Интеллекту (макс. 20) или черта.", effectStat: "", effectValue: 0 },
  { className: "Волшебник", subclass: "Школа Ограждения", name: "Щит мага", level: 2, description: "Реакцией получаете +5 к КД до следующего хода, включая против атаки заклинанием.", effectStat: "", effectValue: 0 },

  // Изобретатель
  { className: "Изобретатель", subclass: "", name: "Магические изделия", level: 2, description: "Создаёте до 4 предметов, насыщенных магией; число растёт с уровнем.", effectStat: "", effectValue: 0 },
  { className: "Изобретатель", subclass: "", name: "Улучшение характеристик (4)", level: 4, description: "+2 к одной характеристике или +1 к двум (макс. 20); либо черта.", effectStat: "", effectValue: 0 },
]

export function getFeatures(): CatalogFeature[] {
  return STANDARD_FEATURES.map((f, i) => ({ id: `default-feature-${i}`, ...f }))
}

export function normalizeClassName(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim()
}

/** Умения класса и выбранного подкласса, доступные на данном уровне. */
export function applicableFeatures(
  className: string,
  subclass: string,
  level: number,
  features: CatalogFeature[],
): CatalogFeature[] {
  const cls = normalizeClassName(className)
  const sub = normalizeClassName(subclass)
  return features
    .filter((f) => {
      const featureClass = normalizeClassName(f.className)
      if (featureClass && featureClass !== cls) return false
      const featureSub = normalizeClassName(f.subclass)
      if (featureSub && featureSub !== sub) return false
      return f.level <= level
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "ru"))
}

/** Блоки новых умений для добавления в «Черты и умения» без дубликатов. */
export function formatFeatureBlock(feature: CatalogFeature): string {
  return `[авто:${feature.id}] ${feature.name} (ур. ${feature.level})\n${feature.description}`.trim()
}

export function collectNewFeatureBlocks(
  className: string,
  subclass: string,
  level: number,
  features: CatalogFeature[],
  featuresAndTraits: string,
): { blocks: string[]; features: CatalogFeature[] } {
  const existingIds = new Set(Array.from(featuresAndTraits.matchAll(/\[авто:([^\]]+)\]/g), (m) => m[1]))
  const fresh = applicableFeatures(className, subclass, level, features).filter((f) => !existingIds.has(f.id))
  return {
    blocks: fresh.map(formatFeatureBlock),
    features: fresh,
  }
}

/**
 * Добавляет доступные на уровне умения в «Черты и умения» без дубликатов,
 * а умения с эффектом на характеристику — в список активных навыков персонажа.
 */
export function mergeAutoFeatures(
  className: string,
  subclass: string,
  level: number,
  features: CatalogFeature[],
  featuresAndTraits: string,
  abilities: CharacterAbility[],
): { text: string; abilities: CharacterAbility[]; added: CatalogFeature[] } {
  const { blocks, features: fresh } = collectNewFeatureBlocks(className, subclass, level, features, featuresAndTraits)
  const text = blocks.length
    ? [featuresAndTraits.trim(), ...blocks].filter(Boolean).join("\n\n")
    : featuresAndTraits
  const nextAbilities = [...abilities]
  const known = new Set(abilities.map((a) => a.name.toLowerCase().trim()))
  for (const feature of fresh) {
    if (!feature.effectStat || !feature.effectValue || known.has(feature.name.toLowerCase().trim())) continue
    known.add(feature.name.toLowerCase().trim())
    nextAbilities.push({
      id: `feat-${feature.id}`,
      name: feature.name,
      description: feature.description,
      effectStat: feature.effectStat,
      effectValue: feature.effectValue,
      equipped: true,
      maxUses: 0,
      used: 0,
    })
  }
  return { text, abilities: nextAbilities, added: fresh }
}
