"use client"

/** Окошки использований: по одному кружку на каждое использование, как в спасбросках при потере сознания. */
export default function UsageBoxes({
  max,
  used,
  onChange,
  disabled = false,
  color = "amber",
  label = "Использования",
}: {
  max: number
  used: number
  onChange?: (used: number) => void
  disabled?: boolean
  color?: "amber" | "cyan" | "emerald"
  label?: string
}) {
  if (max <= 0) return null
  const safeUsed = Math.max(0, Math.min(max, used))
  const active =
    color === "cyan"
      ? "bg-cyan-500 border-cyan-400"
      : color === "emerald"
        ? "bg-emerald-500 border-emerald-400"
        : "bg-amber-500 border-amber-400"

  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-slate-500 shrink-0">{label}:</span>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: max }, (_, i) => (
          <button
            key={i}
            type="button"
            disabled={disabled || !onChange}
            aria-label={`${label} ${i + 1} из ${max}`}
            onClick={() => {
              const next = safeUsed > i ? i : i + 1
              onChange?.(next)
            }}
            className={
              "h-5 w-5 rounded-full border-2 transition " +
              (i < safeUsed
                ? active
                : "border-slate-600 bg-slate-800 hover:border-amber-400/70") +
              (disabled || !onChange ? " cursor-default" : "")
            }
          />
        ))}
      </div>
      <span className="font-mono text-[11px] text-slate-400">{safeUsed}/{max}</span>
    </div>
  )
}
