import type { CatalogBackground } from "@/lib/catalog-types"

export const STANDARD_BACKGROUNDS: Omit<CatalogBackground, "id">[] = [
  { name: "Послушник", skillOptions: ["insight", "religion"], startingEquipment: [{ name: "Священный символ", qty: 1 }, { name: "Книга молитв", qty: 1 }, { name: "Благовония", qty: 5 }], feature: "Приют верующих", description: "Служитель храма; помощь со стороны единоверцев." },
  { name: "Преступник", skillOptions: ["deception", "stealth"], startingEquipment: [{ name: "Ломик", qty: 1 }, { name: "Тёмная одежда с капюшоном", qty: 1 }], feature: "Криминальные связи", description: "Опыт подполья и связи в криминальной среде." },
  { name: "Народный герой", skillOptions: ["animal_handling", "survival"], startingEquipment: [{ name: "Инструменты ремесленника", qty: 1 }, { name: "Лопата", qty: 1 }], feature: "Деревенское гостеприимство", description: "Защитник простого народа." },
  { name: "Мудрец", skillOptions: ["arcana", "history"], startingEquipment: [{ name: "Книга", qty: 1 }, { name: "Чернила", qty: 1 }, { name: "Перо", qty: 1 }], feature: "Исследователь", description: "Учёный, знающий где искать знания." },
  { name: "Солдат", skillOptions: ["athletics", "intimidation"], startingEquipment: [{ name: "Знак ранга", qty: 1 }, { name: "Трофей с поля боя", qty: 1 }], feature: "Воинское звание", description: "Ветеран военной службы." },
  { name: "Благородный", skillOptions: ["history", "persuasion"], startingEquipment: [{ name: "Дорогая одежда", qty: 1 }, { name: "Кольцо-печатка", qty: 1 }], feature: "Привилегированность", description: "Знатное происхождение и влияние." },
  { name: "Чужеземец", skillOptions: ["athletics", "survival"], startingEquipment: [{ name: "Посох", qty: 1 }, { name: "Охотничий трофей", qty: 1 }], feature: "Странник", description: "Пришедший из дальних земель." },
  { name: "Шарлатан", skillOptions: ["deception", "sleight_of_hand"], startingEquipment: [{ name: "Дорогая одежда", qty: 1 }, { name: "Набор для грима", qty: 1 }], feature: "Поддельная личность", description: "Мастер обмана и маскировки." },
  { name: "Артист", skillOptions: ["acrobatics", "performance"], startingEquipment: [{ name: "Музыкальный инструмент", qty: 1 }, { name: "Костюм", qty: 1 }], feature: "По многочисленным просьбам", description: "Исполнитель, находящий сцену везде." },
  { name: "Ремесленник", skillOptions: ["insight", "persuasion"], startingEquipment: [{ name: "Инструменты ремесленника", qty: 1 }, { name: "Письмо от гильдии", qty: 1 }], feature: "Член гильдии", description: "Мастер своего дела." },
  { name: "Отшельник", skillOptions: ["medicine", "religion"], startingEquipment: [{ name: "Футляр для свитков", qty: 1 }, { name: "Тёплое одеяло", qty: 1 }], feature: "Откровение", description: "Уединение подарило важное знание." },
  { name: "Моряк", skillOptions: ["athletics", "perception"], startingEquipment: [{ name: "Верёвка (50 фт.)", qty: 1 }, { name: "Талисман удачи", qty: 1 }], feature: "Поездка на корабле", description: "Опыт морских путешествий." },
]

export function getBackgrounds(): CatalogBackground[] {
  return STANDARD_BACKGROUNDS.map((b, i) => ({ id: `bg-${i}`, ...b }))
}
