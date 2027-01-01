import { prisma } from "@/lib/prisma"
import { STANDARD_ITEMS } from "@/lib/dnd-items"
import { STANDARD_SPELLS } from "@/lib/dnd-spells"
import { STANDARD_RACES, STANDARD_CLASSES } from "@/lib/dnd-races-classes"
import { STANDARD_BACKGROUNDS } from "@/lib/dnd-backgrounds"
import { STANDARD_SUBCLASSES } from "@/lib/dnd-subclasses"
import { STANDARD_FEATURES } from "@/lib/dnd-features"
import {
  DEFAULT_ITEM_CATEGORY,
  type CatalogItem,
  type CatalogSpell,
  type CatalogAbility,
  type CatalogRace,
  type CatalogClass,
  type CatalogBackground,
  type CatalogSubclass,
  type CatalogFeature,
} from "@/lib/catalog-types"

/**
 * Каталоги вещей и заклинаний живут в базе, чтобы суперадмин мог их править.
 * При первом обращении пустые таблицы наполняются статическими SRD-каталогами.
 */

function staticItems(): CatalogItem[] {
  return STANDARD_ITEMS.map((item, index) => ({
    id: `default-item-${index}`,
    name: item.name,
    category: item.category,
    weight: item.weight,
    description: item.description,
    updatedAt: "",
  }))
}

function staticSpells(): CatalogSpell[] {
  return STANDARD_SPELLS.map((spell, index) => ({
    id: `default-spell-${index}`,
    name: spell.name,
    level: spell.level,
    school: spell.school,
    description: spell.description,
    url: "",
    updatedAt: "",
  }))
}

async function seedItemsIfEmpty() {
  const count = await prisma.catalogItem.count()
  if (count > 0) return
  await prisma.catalogItem.createMany({
    data: STANDARD_ITEMS.map((item) => ({
      name: item.name,
      category: item.category || DEFAULT_ITEM_CATEGORY,
      weight: item.weight,
      description: item.description,
    })),
    skipDuplicates: true,
  })
}

/**
 * Дозаполняет описания у предметов, засеянных до появления SRD-описаний.
 * Пустые описания остаются пустыми, если предмета нет в стандартном каталоге.
 */
async function backfillItemDescriptions() {
  const rows = await prisma.catalogItem.findMany({
    where: { description: "" },
    select: { id: true, name: true },
  })
  if (rows.length === 0) return

  const descriptions = new Map<string, string>(
    STANDARD_ITEMS.map((item) => [item.name, item.description]),
  )
  const updates = rows
    .map((row) => ({ id: row.id, description: descriptions.get(row.name) }))
    .filter((row): row is { id: string; description: string } => !!row.description)

  if (updates.length === 0) return
  await Promise.all(
    updates.map((row) =>
      prisma.catalogItem.update({
        where: { id: row.id },
        data: { description: row.description },
      }),
    ),
  )
}

async function seedSpellsIfEmpty() {
  const count = await prisma.catalogSpell.count()
  if (count > 0) return
  await prisma.catalogSpell.createMany({
    data: STANDARD_SPELLS.map((spell) => ({
      name: spell.name,
      level: spell.level,
      school: spell.school,
      description: spell.description,
      url: "",
    })),
    skipDuplicates: true,
  })
}

/** Все предметы каталога. При недоступной БД отдаёт статический список. */
export async function getCatalogItems(): Promise<CatalogItem[]> {
  try {
    await seedItemsIfEmpty()
    await backfillItemDescriptions()
    const rows = await prisma.catalogItem.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      weight: row.weight,
      description: row.description,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог предметов, использую статический", error)
    return staticItems()
  }
}

/** Все заклинания каталога. При недоступной БД отдаёт статический список. */
export async function getCatalogSpells(): Promise<CatalogSpell[]> {
  try {
    await seedSpellsIfEmpty()
    const rows = await prisma.catalogSpell.findMany({
      orderBy: [{ level: "asc" }, { name: "asc" }],
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      level: row.level,
      school: row.school,
      description: row.description,
      url: row.url,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог заклинаний, использую статический", error)
    return staticSpells()
  }
}

const STANDARD_ABILITIES: Omit<CatalogAbility, "id" | "updatedAt">[] = [
  // Базовые и увеличение характеристик
  { name: "Увеличение характеристик", description: "+2 к одной характеристике или +1 к двум (максимум 20). Выберите характеристику и укажите нужный эффект в карточке умения.", effectStat: "", effectValue: 0 },
  { name: "Устойчивый", description: "+1 к выбранной характеристике (максимум 20) и владение одним спасброском по этой характеристике. Эффект укажите вручную.", effectStat: "", effectValue: 0 },
  { name: "Второе дыхание", description: "Бонусным действием восстанавливаете 1d10 + уровень хитов (1 раз за короткий или долгий отдых).", effectStat: "", effectValue: 0 },
  { name: "Бдительность", description: "+5 к инициативе; вас нельзя застигнуть врасплох, пока вы в сознании.", effectStat: "initiative", effectValue: 5 },
  { name: "Крепкий", description: "Максимум хитов увеличивается на ваш уровень и на +1 за каждый следующий уровень.", effectStat: "maxHp", effectValue: 1 },
  { name: "Живучий", description: "Ваш максимум хитов увеличивается на +2 за каждый уровень персонажа.", effectStat: "maxHp", effectValue: 2 },
  { name: "Мобильный", description: "Скорость увеличивается на 10 футов; ближняя атака не провоцирует атаки ответа, если вы не атаковали в этот ход.", effectStat: "speed", effectValue: 10 },
  { name: "Мастер доспехов (лёгкий)", description: "+1 к КД при ношении лёгкого доспеха.", effectStat: "ac", effectValue: 1 },
  { name: "Мастер доспехов (средний)", description: "+1 к КД при ношении среднего доспеха; не накладывает штраф на проверки Скрытности.", effectStat: "ac", effectValue: 1 },
  { name: "Мастер доспехов (тяжёлый)", description: "При получении урона от ближней атаки снижайте урон на 3.", effectStat: "", effectValue: 0 },

  // Умения, повышающие характеристики
  { name: "Атлет", description: "+1 к Силе или Ловкости (максимум 20, выберите сами). Вставание из лёжа тратит лишь 5 футов движения; лучше карабкаетесь и прыгаете.", effectStat: "", effectValue: 0 },
  { name: "Акробат", description: "+1 к Ловкости (максимум 20). Умеете балансировать на узких опорах и смягчать падение.", effectStat: "dex", effectValue: 1 },
  { name: "Заряжающийся", description: "+1 к Силе (максимум 20). После рывка по прямой не более 30 футов можете бонусным действием атаковать оружием или таранить.", effectStat: "str", effectValue: 1 },
  { name: "Повар", description: "+1 к Телосложению (максимум 20). Во время короткого отдыха готовите еду, восстанавливающую хиты союзникам.", effectStat: "con", effectValue: 1 },
  { name: "Закалённый", description: "+1 к Телосложению (максимум 20). При броске кубика хитов считаете результат не ниже среднего; быстрее восстанавливаетесь при отдыхе.", effectStat: "con", effectValue: 1 },
  { name: "Грозный захватчик", description: "+1 к Силе (максимум 20). Броски атаки против схваченной цели имеют преимущество; по лежащей цели можно атаковать с преимуществом.", effectStat: "str", effectValue: 1 },
  { name: "Твёрдый ум", description: "+1 к Интеллекту (максимум 20). Помните всё, что видели и слышали за последний месяц, и точно знаете время.", effectStat: "int", effectValue: 1 },
  { name: "Наблюдательный", description: "+1 к Мудрости или Интеллекту (максимум 20, выберите сами). +5 к пассивной Внимательности и Проницательности, читаете по губам.", effectStat: "wis", effectValue: 1 },
  { name: "Лёгкая броня", description: "+1 к Силе или Ловкости (максимум 20, выберите сами). Получаете владение лёгкими доспехами и щитом.", effectStat: "", effectValue: 0 },
  { name: "Средняя броня", description: "+1 к Силе или Ловкости (максимум 20, выберите сами). Получаете владение средними доспехами и щитом.", effectStat: "", effectValue: 0 },
  { name: "Тяжёлая броня", description: "+1 к Силе (максимум 20). Получаете владение тяжёлыми доспехами.", effectStat: "str", effectValue: 1 },
  { name: "Мастер оружия", description: "+1 к Силе или Ловкости (максимум 20, выберите сами). Получаете владение любым простым и воинским оружием.", effectStat: "", effectValue: 0 },
  { name: "Тавернский боец", description: "+1 к Телосложению (максимум 20). Владение проницательным оружием; при попадании кулаком или импровизом можете попытаться схватить цель.", effectStat: "con", effectValue: 1 },
  { name: "Двойная точность", description: "+1 к Интеллекту, Мудрости или Харизме (максимум 20, выберите сами). При броске атаки с преимуществом бросайте третью d20.", effectStat: "", effectValue: 0 },
  { name: "Сокрушитель", description: "+1 к Телосложению (максимум 20). Дробящий урон оглушает при крите; при попадании отталкиваете цель на 5 футов.", effectStat: "con", effectValue: 1 },
  { name: "Пронзатель", description: "+1 к Ловкости (максимум 20). При крите колющим оружием удваиваете кубики урона; при промахе можете нанести минимальный урон.", effectStat: "dex", effectValue: 1 },
  { name: "Разрубатель", description: "+1 к Силе или Телосложению (максимум 20, выберите сами). При крите режущим оружием пугаете цель; при попадании снижаете её скорость на 10 футов.", effectStat: "", effectValue: 0 },
  { name: "Бесстрашный", description: "+1 к Мудрости (максимум 20). Преимущество на спасброски от эффектов страха; союзники в 30 футах получают преимущество против испуга.", effectStat: "wis", effectValue: 1 },
  { name: "Дьявольская выносливость", description: "+1 к Телосложению (максимум 20). Сопротивление урону огнём и ядом; преимущество на спасброски против яда и болезней.", effectStat: "con", effectValue: 1 },

  // Боевые умения
  { name: "Арбалетчик", description: "Игнорируете ближний штраф при стрельбе из дальнобойного оружия; не провоцируете атаки ответа при стрельбе вблизи; бонусная атака после перезарядки.", effectStat: "", effectValue: 0 },
  { name: "Мастер фехтования", description: "Реакцией добавляете бонус мастерства к КД против одной ближней атаки, если держите рапиру, саблю или кинжал.", effectStat: "", effectValue: 0 },
  { name: "Сражающийся двумя оружиями", description: "+1 к КД при владении двумя оружиями; вытаскивать и убирать оба оружия можно одним действием.", effectStat: "ac", effectValue: 1 },
  { name: "Двуручный боец", description: "При промахе тяжёлым или двуручным оружием можете бонусным действием атаковать снова; при крите или убийстве — дополнительная атака.", effectStat: "", effectValue: 0 },
  { name: "Стихийный мастер", description: "Выбираете один тип урона: игнорируете сопротивление к нему и перебрасываете 1 на кубиках урона этого типа.", effectStat: "", effectValue: 0 },
  { name: "Лекарь", description: "Набором лекаря восстанавливаете хиты бонусным действием; при коротком отдыхе лечите дополнительно 5 + уровень хитов.", effectStat: "", effectValue: 0 },
  { name: "Боевая подготовка", description: "Два маневра боевого мастера и один кубик превосходства (d6), восстанавливаемый после короткого или долгого отдыха.", effectStat: "", effectValue: 0 },
  { name: "Мастер копья", description: "Бонусным действием бьёте древком после атаки копьём, трезубцем или клещей; атаки ответа провоцируются на 10 футов.", effectStat: "", effectValue: 0 },
  { name: "Жестокий атакующий", description: "При броске урона оружием перебрасываете один кубик и используете лучший результат.", effectStat: "", effectValue: 0 },
  { name: "Страж", description: "Атаки ответа провоцируются на 5 футов; при попадании атакой ответа замедляете цель до конца её хода.", effectStat: "", effectValue: 0 },
  { name: "Меткий стрелок", description: "Игнорируете помеху при стрельбе; можете принять −5 к броску атаки ради +10 к урону; дальность оружия не уменьшается.", effectStat: "", effectValue: 0 },
  { name: "Мастер щита", description: "Бонусным действием толкаете щитом; реакцией добавляете бонус мастерства к спасброску Ловкости при уроне, если держите щит.", effectStat: "", effectValue: 0 },
  { name: "Скрытник", description: "Не выдают тусклый свет и укрытие; при промахе по вам из дальнобойного оружия без помехи вы остаётесь скрытым.", effectStat: "", effectValue: 0 },
  { name: "Убийца магов", description: "Преимущество на спасброски от заклинаний в 30 футах; при успешном спасброске реакцией атакуете заклинателя.", effectStat: "", effectValue: 0 },
  { name: "Всадник", description: "Верхом вы не даёте атаковать скакуна, перебрасываете спасброски от эффектов, наносящих урон скакуну, и имеете преимущество на атаки по меньшим целям.", effectStat: "", effectValue: 0 },
  { name: "Вдохновляющий лидер", description: "После короткого или долгого отдыха даёте союзникам в 30 футах временные хиты: 5 + ваш уровень + модификатор Харизмы.", effectStat: "", effectValue: 0 },
  { name: "Актёр", description: "+1 к Харизме (максимум 20). Владение инструментами имитации и набором грима; легко выдаёте себя за другое лицо.", effectStat: "cha", effectValue: 1 },

  // Магия и прочее
  { name: "Магическое обучение", description: "Изучаете один заговор и одно заклинание 1-го уровня из списка выбранного класса; раз в долгий отдых накладываете последнее бесплатно.", effectStat: "", effectValue: 0 },
  { name: "Ритуальный маг", description: "Изучаете два ритуальных заклинания и можете накладывать любые ритуалы из списка своего класса.", effectStat: "", effectValue: 0 },
  { name: "Мастер заклинаний", description: "Преимущество на спасброски концентрации; заклинания требуют только соматические компоненты; реакцией мешаете заклинанию в 30 футах.", effectStat: "", effectValue: 0 },
  { name: "Снайпер заклинаний", description: "Дальность заклинаний удваивается; игнорируете половину укрытия при атаках заклинаниями; ближний бой не мешает таким атакам.", effectStat: "", effectValue: 0 },
  { name: "Удача", description: "Три раза в день перебрасываете d20 при броске атаки, проверке или спасброске и используете лучший результат.", effectStat: "", effectValue: 0 },

  // Классовые умения D&D 5e (не вошедшие в список черт)
  { name: "Всплеск действий", description: "Воин: один раз за свой ход можете совершить дополнительное действие (кроме действия «Ускорение»). Восстанавливается после короткого или долгого отдыха.", effectStat: "", effectValue: 0 },
  { name: "Дополнительная атака", description: "Когда вы совершаете действие «Атака» в свой ход, можете атаковать дважды (на более высоких уровнях — три или четыре раза).", effectStat: "", effectValue: 0 },
  { name: "Скрытая атака", description: "Плут: при попадании по цели, к которой у вас есть преимущество или рядом с которой союзник, добавляете 1d6 (растёт с уровнем) урона. Раз за ход.", effectStat: "", effectValue: 0 },
  { name: "Тёмное зрение", description: "В темноте видите на 60 футов как при тусклом свете, а при тусклом свете — как при ярком.", effectStat: "", effectValue: 0 },
  { name: "Врождённое колдовство", description: "Чародей: можете использовать очки сорфонов для создания ячеек заклинаний и восстанавливать их при коротком отдыхе.", effectStat: "", effectValue: 0 },
  { name: "Метаморфозия", description: "Чародей: меняете проявление заклинаний (например, расширяете дальность или добавляете цель), тратя очки сорфонов.", effectStat: "", effectValue: 0 },
  { name: "Боевой прыжок", description: "Варвар: бонусным действием совершаете прыжок, длина которого определяется вашей скоростью.", effectStat: "", effectValue: 0 },
  { name: "Ярость", description: "Варвар: бонусным действием впадаете в ярость — преимущество на проверки Силы и спасброски Силы, +2 к урону ближней атакой, сопротивление дробящему, колющему и режущему урону.", effectStat: "", effectValue: 0 },
  { name: "Божественная ярость", description: "Паладин: действием накладываете на себя божественную ярость, добавляя 2d8 урона к Weapon-атакам и получая преимущество на спасброски.", effectStat: "", effectValue: 0 },
  { name: "Божественный удар", description: "Паладин: при попадании оружием тратите ячейку заклинания, чтобы нанести дополнительный урон 2d8 за уровень ячейки (макс. 5d8).", effectStat: "", effectValue: 0 },
  { name: "Клятва", description: "Паладин: получаете клятву, открывающую особые заклинания и умения; нарушение клятвы меняет вашу тактику и доступные эффекты.", effectStat: "", effectValue: 0 },
  { name: "Естественная форма", description: "Друид: действием принимаете форму зверя, чьи характеристики, хиты и атаки подменяют ваши на время эффекта.", effectStat: "", effectValue: 0 },
  { name: "Боевая фигура", description: "Боевой мастер: используете маневры (выпад, отсечение, подсечка и др.), тратя кубик превосходства.", effectStat: "", effectValue: 0 },
  { name: "Вдохновение барда", description: "Бард: даёте союзнику кубик вдохновения (d6), который тот добавляет к проверке, атаке или спасброску после броска.", effectStat: "", effectValue: 0 },
  { name: "Охотничий маркер", description: "Следопыт: помечаете цель, получая преимущество на атаки по ней и +1d6 урона от магии охоты.", effectStat: "", effectValue: 0 },
  { name: "Магический восстановитель", description: "Чародей на 2-м уровне: при коротком отдыхе восстанавливаете потраченные очки сорфонов.", effectStat: "", effectValue: 0 },
  { name: "Обнаружение магии", description: "Действием ощущаете магию в пределах 30 футов и узнаёте её школу, если она есть.", effectStat: "", effectValue: 0 },
  { name: "Ритуал", description: "Наложение ритуальных заклинаний занимает на 10 минут дольше, но не тратит ячейку заклинания.", effectStat: "", effectValue: 0 },
  { name: "Владение оружием и доспехами", description: "Добавьте в описание конкретные типы оружия и доспехов: владение даёт право добавлять бонус мастерства к броскам атаки и спасброскам.", effectStat: "", effectValue: 0 },
]

function staticAbilities(): CatalogAbility[] {
  return STANDARD_ABILITIES.map((a, index) => ({
    id: `default-ability-${index}`,
    ...a,
    updatedAt: "",
  }))
}

/** Дозаполняет каталог умений новыми стандартными, не перезаписывая правки суперадмина. */
async function ensureStandardAbilities() {
  const existing = await prisma.catalogAbility.findMany({ select: { name: true } })
  const known = new Set(existing.map((row) => row.name))
  const missing = STANDARD_ABILITIES.filter((a) => !known.has(a.name))
  if (missing.length === 0) return
  await prisma.catalogAbility.createMany({
    data: missing.map((a) => ({
      name: a.name,
      description: a.description,
      effectStat: a.effectStat,
      effectValue: a.effectValue,
    })),
    skipDuplicates: true,
  })
}

/** Каталог умений. При недоступности БД отдаёт базовый список. */
export async function getCatalogAbilities(): Promise<CatalogAbility[]> {
  try {
    await ensureStandardAbilities()
    const rows = await prisma.catalogAbility.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      effectStat: row.effectStat,
      effectValue: row.effectValue,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог умений, использую базовый", error)
    return staticAbilities()
  }
}

function staticRaces(): CatalogRace[] {
  return STANDARD_RACES.map((race, index) => ({ id: `default-race-${index}`, ...race, updatedAt: "" }))
}

function staticClasses(): CatalogClass[] {
  return STANDARD_CLASSES.map((cls, index) => ({
    id: `default-class-${index}`,
    ...cls,
    casterKind: cls.casterKind as CatalogClass["casterKind"],
    updatedAt: "",
  }))
}

/** Дозаполняет стандартные расы/классы, не перезаписывая правки суперадмина. */
async function ensureStandardRacesAndClasses() {
  const [raceNames, classNames] = await Promise.all([
    prisma.catalogRace.findMany({ select: { name: true } }),
    prisma.catalogClass.findMany({ select: { name: true } }),
  ])
  const knownRaces = new Set(raceNames.map((row) => row.name))
  const missingRaces = STANDARD_RACES.filter((race) => !knownRaces.has(race.name))
  if (missingRaces.length > 0) {
    await prisma.catalogRace.createMany({ data: missingRaces, skipDuplicates: true })
  }
  const knownClasses = new Set(classNames.map((row) => row.name))
  const missingClasses = STANDARD_CLASSES.filter((cls) => !knownClasses.has(cls.name))
  if (missingClasses.length > 0) {
    await prisma.catalogClass.createMany({ data: missingClasses, skipDuplicates: true })
  }
}

function normalizeJsonRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .map(([key, raw]) => [key, Number(raw)])
      .filter(([, num]) => Number.isFinite(num) && num !== 0),
  )
}

function normalizeStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []
}

function normalizeKit(value: unknown): { name: string; qty: number }[] {
  if (!Array.isArray(value)) return []
  return value
    .map((entry: unknown) => {
      const row = (entry ?? {}) as Record<string, unknown>
      return {
        name: typeof row.name === "string" ? row.name : "",
        qty: Math.max(1, Math.min(999, Math.floor(Number(row.qty) || 1))),
      }
    })
    .filter((entry) => entry.name)
}

function normalizeStartingGold(value: unknown): CatalogClass["startingGold"] {
  const row = (value ?? {}) as Record<string, unknown>
  return {
    dice: Math.max(0, Math.min(20, Math.floor(Number(row.dice) || 0))),
    sides: Math.max(2, Math.min(100, Math.floor(Number(row.sides) || 4))),
    multiplier: Math.max(0, Math.min(1000, Math.floor(Number(row.multiplier) || 0))),
  }
}

/** Каталог рас. При недоступности БД отдаёт стандартный список. */
export async function getCatalogRaces(): Promise<CatalogRace[]> {
  try {
    await ensureStandardRacesAndClasses()
    const rows = await prisma.catalogRace.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      abilityBonuses: normalizeJsonRecord(row.abilityBonuses),
      speed: Number(row.speed) || 30,
      size: row.size,
      description: row.description,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог рас, использую стандартный", error)
    return staticRaces()
  }
}

/** Каталог классов. При недоступности БД отдаёт стандартный список. */
export async function getCatalogClasses(): Promise<CatalogClass[]> {
  try {
    await ensureStandardRacesAndClasses()
    const rows = await prisma.catalogClass.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      hitDie: row.hitDie || "d8",
      savingThrows: normalizeStringArray(row.savingThrows),
      skillOptions: normalizeStringArray(row.skillOptions),
      skillCount: Number(row.skillCount) || 0,
      spellcastingAbility: row.spellcastingAbility,
      casterKind: (["none", "full", "half", "warlock"].includes(row.casterKind)
        ? row.casterKind
        : "none") as CatalogClass["casterKind"],
      startingEquipment: normalizeKit(row.startingEquipment),
      startingGold: normalizeStartingGold(row.startingGold),
      description: row.description,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог классов, использую стандартный", error)
    return staticClasses()
  }
}

function staticBackgrounds(): CatalogBackground[] {
  return STANDARD_BACKGROUNDS.map((bg, index) => ({ id: `default-bg-${index}`, ...bg, updatedAt: "" }))
}

function staticSubclasses(): CatalogSubclass[] {
  return STANDARD_SUBCLASSES.map((s, index) => ({ id: `default-subclass-${index}`, ...s, updatedAt: "" }))
}

function staticFeatures(): CatalogFeature[] {
  return STANDARD_FEATURES.map((f, index) => ({ id: `default-feature-${index}`, ...f, updatedAt: "" }))
}

/** Дозаполняет стандартные предыстории, подклассы и фичи, не перезаписывая правки суперадмина. */
let ensureExtrasPromise: Promise<void> | null = null

async function ensureStandardExtras(): Promise<void> {
  if (!ensureExtrasPromise) {
    ensureExtrasPromise = (async () => {
      const [bgNames, subRows, featureRows] = await Promise.all([
        prisma.catalogBackground.findMany({ select: { name: true } }),
        prisma.catalogSubclass.findMany({ select: { className: true, name: true } }),
        prisma.catalogFeature.findMany({ select: { className: true, subclass: true, name: true } }),
      ])
      const knownBg = new Set(bgNames.map((r) => r.name))
      const missingBg = STANDARD_BACKGROUNDS.filter((bg) => !knownBg.has(bg.name))
      if (missingBg.length > 0) {
        await prisma.catalogBackground.createMany({ data: missingBg, skipDuplicates: true })
      }
      const knownSub = new Set(subRows.map((r) => `${r.className}::${r.name}`))
      const missingSub = STANDARD_SUBCLASSES.filter((s) => !knownSub.has(`${s.className}::${s.name}`))
      if (missingSub.length > 0) {
        await prisma.catalogSubclass.createMany({ data: missingSub, skipDuplicates: true })
      }
      const knownFeature = new Set(featureRows.map((r) => `${r.className}::${r.subclass}::${r.name}`))
      const missingFeatures = STANDARD_FEATURES.filter((f) => !knownFeature.has(`${f.className}::${f.subclass}::${f.name}`))
      if (missingFeatures.length > 0) {
        await prisma.catalogFeature.createMany({ data: missingFeatures, skipDuplicates: true })
      }
    })().catch((error) => {
      ensureExtrasPromise = null
      throw error
    })
  }
  return ensureExtrasPromise
}

/** Каталог историй персонажей. */
export async function getCatalogBackgrounds(): Promise<CatalogBackground[]> {
  try {
    await ensureStandardExtras()
    const rows = await prisma.catalogBackground.findMany({ orderBy: { name: "asc" } })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      skillOptions: normalizeStringArray(row.skillOptions),
      startingEquipment: normalizeKit(row.startingEquipment),
      feature: row.feature,
      description: row.description,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог историй, использую стандартный", error)
    return staticBackgrounds()
  }
}

/** Каталог подклассов. При недоступности БД отдаёт стандартный список. */
export async function getCatalogSubclasses(): Promise<CatalogSubclass[]> {
  try {
    await ensureStandardExtras()
    const rows = await prisma.catalogSubclass.findMany({ orderBy: [{ className: "asc" }, { name: "asc" }] })
    return rows.map((row) => ({
      id: row.id,
      className: row.className,
      name: row.name,
      chosenLevel: Number(row.chosenLevel) || 3,
      description: row.description,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог подклассов, использую стандартный", error)
    return staticSubclasses()
  }
}

/** Каталог фич по уровням. При недоступности БД отдаёт стандартный список. */
export async function getCatalogFeatures(): Promise<CatalogFeature[]> {
  try {
    await ensureStandardExtras()
    const rows = await prisma.catalogFeature.findMany({
      orderBy: [{ className: "asc" }, { level: "asc" }, { name: "asc" }],
    })
    return rows.map((row) => ({
      id: row.id,
      className: row.className,
      subclass: row.subclass,
      name: row.name,
      level: Number(row.level) || 1,
      description: row.description,
      effectStat: row.effectStat,
      effectValue: Number(row.effectValue) || 0,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error("Не удалось загрузить каталог фич, использую стандартный", error)
    return staticFeatures()
  }
}

/** Предыстории, подклассы и фичи по уровням одним вызовом для страниц и форм. */
export async function getCatalogExtras(): Promise<{
  backgrounds: CatalogBackground[]
  subclasses: CatalogSubclass[]
  features: CatalogFeature[]
}> {
  const [backgrounds, subclasses, features] = await Promise.all([
    getCatalogBackgrounds(),
    getCatalogSubclasses(),
    getCatalogFeatures(),
  ])
  return { backgrounds, subclasses, features }
}
