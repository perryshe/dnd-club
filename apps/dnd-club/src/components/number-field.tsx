"use client"

import { useEffect, useRef, useState } from "react"

type Props = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type" | "min" | "max"
> & {
  value: number
  onValueChange: (value: number) => void
  min?: number
  max?: number
  /** Значение, если поле оставили пустым. По умолчанию - последнее валидное. */
  fallback?: number
  allowNegative?: boolean
  /** Разрешить дробные значения (точка или запятая как разделитель). */
  allowDecimal?: boolean
  /** Шаг стрелочек (по умолчанию 1). */
  step?: number
}

/**
 * Числовое поле с удобным вводом.
 *
 * Пока пользователь печатает, хранится черновик, поэтому можно спокойно
 * стереть и ввести новое число или «-»/пусто. Нормализация к
 * сохранённому min/max происходит на blur и через стрелочки.
 */
export default function NumberField({
  value,
  onValueChange,
  min,
  max,
  fallback,
  allowNegative = false,
  allowDecimal = false,
  step = 1,
  disabled = false,
  className,
  ...rest
}: Props) {
  const [draft, setDraft] = useState(() => String(value))
  const focusedRef = useRef(false)
  const repeatRef = useRef<number | null>(null)
  const delayRef = useRef<number | null>(null)
  const valueRef = useRef(value)

  useEffect(() => {
    valueRef.current = value
    if (!focusedRef.current) setDraft(String(value))
  }, [value])

  function clamp(n: number) {
    if (min !== undefined) n = Math.max(min, n)
    if (max !== undefined) n = Math.min(max, n)
    return allowDecimal ? Math.round(n * 100) / 100 : n
  }

  function normalize(raw: string): number {
    const trimmed = raw.trim().replace(",", ".")
    const parsed = Number(trimmed)
    if (trimmed === "" || !Number.isFinite(parsed)) {
      return clamp(fallback ?? valueRef.current)
    }
    return clamp(parsed)
  }

  function commit(next: number) {
    const clamped = clamp(next)
    setDraft(String(clamped))
    if (clamped !== valueRef.current) {
      valueRef.current = clamped
      onValueChange(clamped)
    }
  }

  function nudge(dir: 1 | -1) {
    const base = focusedRef.current ? normalize(draft) : valueRef.current
    commit(base + dir * step)
  }

  function stopRepeat() {
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current)
      delayRef.current = null
    }
    if (repeatRef.current !== null) {
      window.clearInterval(repeatRef.current)
      repeatRef.current = null
    }
  }

  function startRepeat(dir: 1 | -1) {
    nudge(dir)
    stopRepeat()
    delayRef.current = window.setTimeout(() => {
      repeatRef.current = window.setInterval(() => nudge(dir), 250)
    }, 350)
  }

  useEffect(() => stopRepeat, [])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    if (allowDecimal) {
      const cleaned = raw
        .replace(",", ".")
        .replace(allowNegative ? /[^\d.-]/g : /[^\d.]/g, "")
        .replace(/(?!^)-/g, "")
      // Оставляем только одну точку.
      const parts = cleaned.split(".")
      const next = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned
      setDraft(next)
      return
    }
    const cleaned = allowNegative
      ? raw.replace(/[^\d-]/g, "").replace(/(?!^)-/g, "")
      : raw.replace(/\D/g, "")
    setDraft(cleaned)
  }

  function handleBlur() {
    focusedRef.current = false
    const next = normalize(draft)
    setDraft(String(next))
    if (next !== valueRef.current) {
      valueRef.current = next
      onValueChange(next)
    }
  }

  const btn =
    "flex h-1/2 w-full items-center justify-center text-[10px] leading-none text-slate-400 hover:bg-slate-700 hover:text-white active:bg-slate-600 select-none"

  return (
    <div className="relative">
      <input
        {...rest}
        type="text"
        inputMode={allowDecimal ? "decimal" : allowNegative ? "text" : "numeric"}
        pattern={
          allowDecimal
            ? allowNegative
              ? "-?[0-9]*[.,]?[0-9]*"
              : "[0-9]*[.,]?[0-9]*"
            : allowNegative
              ? "-?[0-9]*"
              : "[0-9]*"
        }
        autoComplete="off"
        disabled={disabled}
        value={draft}
        onChange={handleChange}
        onFocus={() => {
          focusedRef.current = true
        }}
        onBlur={handleBlur}
        className={(className || "") + " pr-7"}
      />
      <div className="absolute right-1 top-1 bottom-1 flex w-5 flex-col overflow-hidden rounded border border-slate-700/80 bg-slate-900/80">
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Увеличить"
          className={btn + " border-b border-slate-700/80 disabled:opacity-40"}
          onPointerDown={(e) => {
            e.preventDefault()
            startRepeat(1)
          }}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
        >
          ▲
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Уменьшить"
          className={btn + " disabled:opacity-40"}
          onPointerDown={(e) => {
            e.preventDefault()
            startRepeat(-1)
          }}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
        >
          ▼
        </button>
      </div>
    </div>
  )
}
