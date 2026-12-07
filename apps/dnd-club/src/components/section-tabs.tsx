import { CAMPAIGN_SECTIONS, isSectionVisible, type CampaignSectionId } from "@/lib/campaign-sections"

const LABELS: Record<CampaignSectionId, string> = {
  characters: "Персонажи",
  rules: "Правила",
  maps: "Карты",
  gallery: "Галерея",
  statuses: "Летопись",
  reports: "Отчёты",
}

/**
 * Навигация по разделам кампании.
 * Всегда справа напротив заголовка — мелким шрифтом, компактно, без отдельной
 * строки под шапкой. На узких экранах ссылки переносятся внутри своей колонки.
 */
export default function SectionTabs({
  hidden,
  accent = "amber",
}: {
  hidden: string[]
  accent?: "amber" | "cyan"
}) {
  const tabs = CAMPAIGN_SECTIONS.filter((tab) =>
    isSectionVisible(hidden.join(","), tab.id),
  )
  if (tabs.length === 0) return null

  const isCyan = accent === "cyan"
  const idle = isCyan ? "text-cyan-700/70" : "text-amber-700/70"
  const border = isCyan ? "border-cyan-900/70" : "border-amber-900/70"
  const hover = isCyan ? "hover:border-cyan-700 hover:text-cyan-300" : "hover:border-amber-700 hover:text-amber-300"

  return (
    <nav
      aria-label="Разделы кампании"
      className={`flex shrink-0 flex-col items-end gap-0.5 self-start md:w-56 md:flex-row md:flex-wrap md:justify-end md:gap-1 lg:w-72 ${idle}`}
    >
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={`#${tab.id}`}
          className={`inline-flex items-center gap-1 rounded border border-transparent px-1 py-0.5 text-[10px] leading-tight transition hover:bg-slate-800/70 md:px-1.5 md:text-[11px] ${border} ${hover} ${idle}`}
        >
          {tab.id === "reports" && (
            <span className={`text-[13px] leading-none ${isCyan ? "text-cyan-400/80" : "text-amber-400/90"}`}>★</span>
          )}
          {LABELS[tab.id]}
        </a>
      ))}
    </nav>
  )
}
