"use client"

import { useEffect, useRef, useState } from "react"

export type CatalogSelectOption = {
  name: string
  summary: string
  description?: string
}

type Props = {
  label: string
  options: CatalogSelectOption[]
  value: string
  onSelect: (name: string) => void
  disabled?: boolean
  inputClass?: string
  labelClass?: string
  placeholder?: string
  /** Позволяет сохранить существующее значение, отсутствующее в каталоге (старые герои). */
  allowCustom?: boolean
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/ё/g, "е").trim()
}

/** Выбор расы/класса из каталога с поиском вместо свободного ввода. */
export default function CatalogSelect({
  label,
  options,
  value,
  onSelect,
  disabled = false,
  inputClass = "w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-amber-400 outline-none text-sm",
  labelClass = "text-xs text-slate-400 block mb-1",
  placeholder = "Начните вводить…",
  allowCustom = false,
}: Props) {
  const [query, setQuery] = useState(value)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setQuery(value)
  }, [value])

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false)
        setQuery(value)
      }
    }
    document.addEventListener("mousedown", onClickOutside)
    return () => document.removeEventListener("mousedown", onClickOutside)
  }, [value])

  const needle = normalize(open ? query : "")
  const visible = options
    .filter((option) => {
      if (!needle) return true
      return normalize(`${option.name} ${option.summary} ${option.description ?? ""}`).includes(needle)
    })
    .slice(0, 15)
  const selected = options.find((option) => normalize(option.name) === normalize(value))

  function choose(name: string) {
    setQuery(name)
    setOpen(false)
    if (name !== value) onSelect(name)
  }

  function handleBlur() {
    // Клик по пункту списка обрабатывается раньше blur благодаря mousedown.
    const trimmed = query.trim()
    if (allowCustom && trimmed && !options.some((o) => normalize(o.name) === normalize(trimmed))) {
      if (trimmed !== value) onSelect(trimmed)
    } else {
      setQuery(value)
    }
    setOpen(false)
  }

  return (
    <div ref={wrapRef} className="relative">
      <label className={labelClass}>{label}</label>
      <input
        value={query}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false)
            setQuery(value)
          } else if (event.key === "Enter" && open && visible.length > 0) {
            event.preventDefault()
            choose(visible[0].name)
          }
        }}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        className={inputClass}
      />
      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-lg border border-amber-700/60 bg-slate-900 shadow-2xl shadow-black/70">
          {visible.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-500">В каталоге не найдено</p>
          ) : (
            visible.map((option) => (
              <button
                key={option.name}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option.name)}
                className={
                  "block w-full px-3 py-2 text-left transition " +
                  (normalize(option.name) === normalize(value)
                    ? "bg-amber-600/20"
                    : "hover:bg-slate-800")
                }
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-amber-100">{option.name}</span>
                  <span className="text-[10px] text-emerald-300">{option.summary}</span>
                </div>
                {option.description && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{option.description}</p>
                )}
              </button>
            ))
          )}
        </div>
      )}
      <p className="mt-1 text-[11px] text-slate-500">
        {selected ? (
          <>
            <span className="text-emerald-300">{selected.summary}</span>
            {selected.description ? ` · ${selected.description}` : ""}
          </>
        ) : value ? (
          <span className="text-amber-400/80">Своё значение (не из каталога)</span>
        ) : (
          "Выберите из каталога"
        )}
      </p>
    </div>
  )
}
