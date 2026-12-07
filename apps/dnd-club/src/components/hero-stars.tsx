import type { HeroSessionStar } from "@/lib/hero-stars"

/**
 * Пять звёзд героя: участие в последних пяти сессиях кампании (+0,5 за отчёт).
 * Яркая звезда — характеристики героя менялись после этой сессии (по летописи).
 */
export default function HeroStars({
  stars = [],
  active = false,
}: {
  stars?: HeroSessionStar[]
  active?: boolean
}) {
  const slots = Array.from({ length: 5 }, (_, i) => stars[i] ?? null)
  const attended = slots.filter((slot) => slot?.participated).length
  const reported = slots.filter((slot) => slot?.reported).length
  const glory = Math.min(5, attended + reported * 0.5)

  return (
    <span
      className="inline-flex shrink-0 items-center gap-0.5 text-[17px] leading-none"
      aria-label={`Звёзды: ${glory.toLocaleString("ru-RU")} из 5`}
    >
      {slots.map((slot, i) => {
        const participated = !!slot?.participated
        const lit = active && participated && !!slot?.active
        const title = slot
          ? `${new Date(slot.date).toLocaleDateString("ru-RU")}: ${
              participated ? "участие" : "не участвовал"
            }${slot.reported ? " • отчёт (+0,5 звезды)" : ""}${lit ? " • характеристики менялись" : ""}`
          : "Нет данных о сессии"
        return (
          <span
            key={i}
            title={title}
            className={
              participated
                ? lit
                  ? "text-amber-300 drop-shadow-[0_0_4px_rgba(251,191,36,0.9)]"
                  : "text-amber-500/80"
                : "text-slate-600"
            }
          >
            ★
          </span>
        )
      })}
      {reported > 0 && (
        <span
          className="text-xs text-amber-500/80"
          title={`${reported} отчёт(ов) × 0,5 звезды`}
        >
          +0,5★×{reported}
        </span>
      )}
    </span>
  )
}
