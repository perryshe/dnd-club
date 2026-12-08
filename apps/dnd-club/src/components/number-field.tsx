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
  /** Значение, если поле оставили пустым. По умолчанию — последнее корректное. */
  fallback?: number
  allowNegative?: boolean
  /** Разрешить дробные значения (точка или запятая как разделитель). */
  allowDecimal?: boolean
}

/**
 * Числовое поле со строковым черновиком.
 *
 * Пока пользователь вводит, хранится строка, поэтому поле можно полностью
 * очистить и набрать новое число без «прыжка» курсора. Нормализация и
 * ограничение min/max происходят на blur.
 */
export default function NumberField({
  value,
  onValueChange,
  min,
  max,
  fallback,
  allowNegative = false,
  allowDecimal = false,
  className,
  ...rest
}: Props) {
  const [draft, setDraft] = useState(() => String(value))
  const focusedRef = useRef(false)

  useEffect(() => {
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
      return clamp(fallback ?? value)
    }
    return clamp(parsed)
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    if (allowDecimal) {
      const cleaned = raw
        .replace(",", ".")
        .replace(allowNegative ? /[^\d.-]/g : /[^\d.]/g, "")
        .replace(/(?!^)-/g, "")
      // Оставляем только первую точку.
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
    if (next !== value) onValueChange(next)
  }

  return (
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
      value={draft}
      onChange={handleChange}
      onFocus={() => {
        focusedRef.current = true
      }}
      onBlur={handleBlur}
      className={className}
    />
  )
}
