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
 * На ПК — справа напротив заголовка, мелким шрифтом и без отдельной строки;
 * на телефоне — привычный переносимый список под шапкой.
 */
export default function SectionTabs({
  hidden,
  accent = "amber",
  variant = "inline",
}: {
  hidden: string[]
  accent?: "amber" | "cyan"
  variant?: "inline" | "mobile"
}) {
  const tabs = CAMPAIGN_SECTIONS.filter((tab) =>
    isSectionVisible(hidden.join(","), tab.id),
  )
  if (tabs.length === 0) return null

  const isCyan = accent === "cyan"
  const idle = isCyan ? "text-cyan-700/70" : "text-amber-700/70"
  const border = isCyan ? "border-cyan-900/70" : "border-amber-900/70"
  const hover = isCyan ? "hover:border-cyan-700 hover:text-cyan-300" : "hover:border-amber-700 hover:text-amber-300"

  if (variant === "mobile") {
    return (
      <nav className="container mx-auto mb-10 px-4 md:hidden">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              className={`flex items-center gap-1 rounded-lg border bg-slate-900 px-2 py-1 text-xs text-slate-400 transition hover:bg-slate-800 ${border} ${hover}`}
            >
              {LABELS[tab.id]}
            </a>
          ))}
        </div>
      </nav>
    )
  }

  return (
    <nav
      aria-label="Разделы кампании"
      className={`hidden self-start md:flex md:w-56 md:flex-wrap md:justify-end md:gap-1 lg:w-72 ${idle}`}
    >
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={`#${tab.id}`}
          className={`rounded border border-transparent px-1.5 py-0.5 text-[11px] leading-tight transition hover:bg-slate-800/70 ${border} ${hover} ${idle}`}
        >
          {LABELS[tab.id]}
        </a>
      ))}
    </nav>
  )
}
