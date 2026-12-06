/**
 * Две звезды героя:
 * 1) участие в крайней сессии кампании;
 * 2) активность — характеристики героя менялись.
 */
export default function HeroStars({
  participated,
  active,
}: {
  participated: boolean
  active: boolean
}) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label="Звёзды героя">
      <span
        title={participated ? "Участие в последней сессии" : "Нет участия в последней сессии"}
        className={participated ? "text-amber-400" : "text-slate-600"}
      >
        ★
      </span>
      <span
        title={active ? "Активность: характеристики менялись" : "Характеристики пока не менялись"}
        className={active ? "text-amber-400" : "text-slate-600"}
      >
        ★
      </span>
    </span>
  )
}
