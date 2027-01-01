/**
 * Разделы страницы кампании, которые владелец может скрыть.
 * Значение хранится в Campaign.hiddenSections как список id через запятую.
 */
export const CAMPAIGN_SECTIONS = [
  { id: "characters", label: "Герои" },
  { id: "rules", label: "Правила" },
  { id: "maps", label: "Карты" },
  { id: "map", label: "Карта кампании" },
  { id: "gallery", label: "Галерея" },
  { id: "statuses", label: "Летопись" },
] as const

export type CampaignSectionId = (typeof CAMPAIGN_SECTIONS)[number]["id"]

export function hiddenSections(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
}

export function isSectionVisible(value: string | null | undefined, id: CampaignSectionId): boolean {
  return !hiddenSections(value).includes(id)
}
