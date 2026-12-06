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
    return n
  }

  function normalize(raw: string): number {
    const trimmed = raw.trim()
    const parsed = Number(trimmed)
    if (trimmed === "" || !Number.isFinite(parsed)) {
      return clamp(fallback ?? value)
    }
    return clamp(parsed)
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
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
      inputMode={allowNegative ? "text" : "numeric"}
      pattern={allowNegative ? "-?[0-9]*" : "[0-9]*"}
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
