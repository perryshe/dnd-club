"use client"

type Props = {
  title: string
  changes: string[]
  onApply: () => void
  onNameOnly: () => void
  onCancel: () => void
}

/** Запрос подтверждения перед перезаписью существующих/ручных полей бонусами каталога. */
export default function BonusApplyConfirm({
  title,
  changes,
  onApply,
  onNameOnly,
  onCancel,
}: Props) {
  return (
    <div className="rounded-xl border border-amber-600/60 bg-amber-950/40 p-4 text-sm">
      <p className="font-semibold text-amber-200">{title}</p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-slate-300">
        {changes.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onApply}
          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-500"
        >
          Применить бонусы
        </button>
        <button
          type="button"
          onClick={onNameOnly}
          className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300 transition hover:border-amber-500 hover:text-white"
        >
          Только название
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-xs text-slate-400 transition hover:text-white"
        >
          Отмена
        </button>
      </div>
    </div>
  )
}
