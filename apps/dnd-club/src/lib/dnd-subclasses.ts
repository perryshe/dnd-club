import type { CatalogSubclass } from "@/lib/catalog-types"

/** Стандартные подклассы/архетипы D&D 5e (SRD + базовые классы). */
export const STANDARD_SUBCLASSES: Omit<CatalogSubclass, "id">[] = [
  // Варвар
  { className: "Варвар", name: "Путь дикого сердца", chosenLevel: 3, description: "Ярость наделяет вас сверхъестественной стойкостью и силой." },
  { className: "Варвар", name: "Путь каменного духа", chosenLevel: 3, description: "Духи камня дают сопротивление урону и закаляют тело." },
  { className: "Варвар", name: "Путь предка", chosenLevel: 3, description: "Духи предков защищают вас и направляют ваши атаки." },
  // Бард
  { className: "Бард", name: "Коллегия отваги", chosenLevel: 3, description: "Боевой дух и защита союзников в бою." },
  { className: "Бард", name: "Коллегия мастерства", chosenLevel: 3, description: "Совершенство в выбранном ремесле и поддержка союзников." },
  { className: "Бард", name: "Коллегия шепчущего колодца", chosenLevel: 3, description: "Магия и тайны, почерпнутые из потустороннего колодца." },
  // Жрец
  { className: "Жрец", name: "Домен жизни", chosenLevel: 2, description: "Исцеление и защита жизни." },
  { className: "Жрец", name: "Домен света", chosenLevel: 2, description: "Свет, истина и разрушение тьмы." },
  { className: "Жрец", name: "Домен войны", chosenLevel: 2, description: "Благословение оружия и боевая мощь." },
  { className: "Жрец", name: "Домен Знаний", chosenLevel: 2, description: "Мудрость, пророчества и тайное знание." },
  { className: "Жрец", name: "Домен Природы", chosenLevel: 2, description: "Власть над стихиями и живым миром." },
  { className: "Жрец", name: "Домен Обмана", chosenLevel: 2, description: "Иллюзии, хитрость и тени." },
  // Друид
  { className: "Друид", name: "Круг Земли", chosenLevel: 2, description: "Заземленная сила природы и защита леса." },
  { className: "Друид", name: "Круг Луны", chosenLevel: 2, description: "Полное превращение в зверей и свирепость дикой природы." },
  // Воин
  { className: "Воин", name: "Чемпион", chosenLevel: 3, description: "Критические удары и выдающаяся телесная мощь." },
  { className: "Воин", name: "Боевой мастер", chosenLevel: 3, description: "Маневры и кубики превосходства в бою." },
  { className: "Воин", name: "Эльдритч-найт", chosenLevel: 3, description: "Боевое мастерство, сплетённое с магией." },
  // Монах
  { className: "Монах", name: "Путь Неустрашимого", chosenLevel: 3, description: "Стойкость и защита от урона." },
  { className: "Монах", name: "Путь Тени", chosenLevel: 3, description: "Скрытность, тени и внезапные атаки." },
  { className: "Монах", name: "Путь Четырёх Элементов", chosenLevel: 3, description: "Власть над воздухом, землёй, огнём и водой." },
  // Паладин
  { className: "Паладин", name: "Клятва Славы", chosenLevel: 3, description: "Честь, отвага и вдохновение союзников." },
  { className: "Паладин", name: "Клятва Защиты", chosenLevel: 3, description: "Щит, защита и отражение ударов." },
  { className: "Паладин", name: "Клятва Мести", chosenLevel: 3, description: "Неумолимая кара за злодеяния." },
  { className: "Паладин", name: "Клятва Долга", chosenLevel: 3, description: "Порядок, закон и дисциплина." },
  // Следопыт
  { className: "Следопыт", name: "Охотник", chosenLevel: 3, description: "Специализация в охоте и тактике боя." },
  { className: "Следопыт", name: "Разбойник", chosenLevel: 3, description: "Ловушки, скрытность и неожиданные атаки." },
  // Плут
  { className: "Плут", name: "Вор", chosenLevel: 3, description: "Ловкость рук, взлом и идеальная кража." },
  { className: "Плут", name: "Убийца", chosenLevel: 3, description: "Маскировка, яд и точные удары." },
  { className: "Плут", name: "Шпион", chosenLevel: 3, description: "Разведка, подслушивание и проникновение." },
  // Чародей
  { className: "Чародей", name: "Кровная линия Дракона", chosenLevel: 3, description: "Драконья сила, дыхание и устойчивость к магии." },
  { className: "Чародей", name: "Дивный разум", chosenLevel: 3, description: "Врождённая магическая естественность и точность." },
  // Колдун
  { className: "Колдун", name: "Пакт Неба", chosenLevel: 3, description: "Покровитель из эфирных высей и полёт." },
  { className: "Колдун", name: "Пакт Фей", chosenLevel: 3, description: "Хитрость фей, иллюзии и обман." },
  { className: "Колдун", name: "Пакт Владыки", chosenLevel: 3, description: "Мрачная сила и устойчивость к урону." },
  // Волшебник
  { className: "Волшебник", name: "Школа Призывания", chosenLevel: 2, description: "Призыв существ и владение их волей." },
  { className: "Волшебник", name: "Школа Ограждения", chosenLevel: 2, description: "Защита, щиты и сопротивление заклинаниям." },
  { className: "Волшебник", name: "Школа Иллюзии", chosenLevel: 2, description: "Обман чувств и иллюзорные миры." },
  { className: "Волшебник", name: "Школа Некромантии", chosenLevel: 2, description: "Жизненная сила, мора и нежить." },
  { className: "Волшебник", name: "Школа Воплощения", chosenLevel: 2, description: "Стихийная мощь и разрушительные заклинания." },
  // Изобретатель
  { className: "Изобретатель", name: "Алхимик", chosenLevel: 3, description: "Эликсиры, лечение и опыты с веществами." },
  { className: "Изобретатель", name: "Кудесник", chosenLevel: 3, description: "Магические изделия и усиление союзников." },
  { className: "Изобретатель", name: "Артиллерист", chosenLevel: 3, description: "Орудия, защита и боевые механизмы." },
]

export function getSubclasses(): CatalogSubclass[] {
  return STANDARD_SUBCLASSES.map((s, i) => ({ id: `default-subclass-${i}`, ...s }))
}
