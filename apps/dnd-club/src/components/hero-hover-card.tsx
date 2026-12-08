"use client"

import { useEffect, useRef, useState } from "react"
import HeroStars from "@/components/hero-stars"
import { ABILITY_KEYS, ABILITY_NAMES, abilityModifier, formatMod } from "@/lib/character-utils"
import type { HeroSessionStar } from "@/lib/hero-stars"

export type HeroHoverData = {
  name: string
  avatarUrl?: string | null
  race?: string
  class?: string
  level?: number
  background?: string | null
  alignment?: string | null
  experiencePoints?: number
  gold?: number
  hp?: number
  maxHp?: number
  tempHp?: number
  ac?: number
  speed?: number
  inspiration?: boolean
  stats?: unknown
  backstory?: string | null
  notes?: string | null
}

/**
 * Всплывающая карточка героя при наведении.
 * Живёт рядом с карточкой героя (у родителя должен быть `relative`).
 * Сторона выбирается по месту на экране: слева/по центру — справа, справа — слева.
 */
export default function HeroHoverPanel({
  hero,
  accent = "amber",
  stars = [],
  starActive = false,
}: {
  hero: HeroHoverData
  accent?: "amber" | "cyan"
  /** Звёзды героя по последним сессиям кампании. */
  stars?: HeroSessionStar[]
  /** Характеристики героя когда-либо менялись. */
  starActive?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<"left" | "right">("right")

  useEffect(() => {
    const host = ref.current?.parentElement
    if (!host) return
    const hostEl: HTMLElement = host

    function enter() {
      const rect = hostEl.getBoundingClientRect()
      const spaceRight = window.innerWidth - rect.right
      // Если справа не хватает места — раскрываем влево.
      setSide(spaceRight < 400 ? "left" : "right")
      setOpen(true)
    }
    function leave() {
      setOpen(false)
    }

    hostEl.addEventListener("mouseenter", enter)
    hostEl.addEventListener("mouseleave", leave)
    return () => {
      hostEl.removeEventListener("mouseenter", enter)
      hostEl.removeEventListener("mouseleave", leave)
    }
  }, [])

  const isCyan = accent === "cyan"
  const stats = (hero.stats || {}) as Record<string, number>
  const description = (hero.backstory || hero.notes || "").trim()
  const hp = hero.hp ?? 0
  const maxHp = hero.maxHp ?? 0
  const hpClass = hp >= maxHp ? "text-green-400" : hp <= maxHp * 0.3 ? "text-red-400" : "text-yellow-400"

  return (
    <div
      ref={ref}
      className={`absolute top-0 z-40 hidden w-[22rem] max-w-[calc(100vw-2rem)] lg:block ${
        side === "right" ? "left-[calc(100%+12px)]" : "right-[calc(100%+12px)]"
      } ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <div
        className={`rounded-xl border bg-slate-950/95 p-4 text-left shadow-2xl shadow-black/60 backdrop-blur transition-opacity duration-150 ${
          isCyan ? "border-cyan-700/60" : "border-amber-700/60"
        }`}
      >
        <div className="flex gap-4">
          <div className="shrink-0">
            {hero.avatarUrl ? (
              <img
                src={hero.avatarUrl}
                alt=""
                className={`h-24 w-24 rounded-lg object-cover ring-2 ${
                  isCyan ? "ring-cyan-800/60" : "ring-amber-800/60"
                }`}
              />
            ) : (
              <div
                className={`flex h-24 w-24 items-center justify-center rounded-lg text-3xl font-black ring-2 ${
                  isCyan
                    ? "bg-cyan-950 text-cyan-300 ring-cyan-800/60"
                    : "bg-amber-950 text-amber-300 ring-amber-800/60"
                }`}
              >
                {hero.name.charAt(0)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className={`truncate text-lg font-bold ${isCyan ? "text-cyan-100" : "text-amber-100"}`}>
              {hero.name}
            </div>
            <div className="text-xs text-slate-400">
              {[hero.race, hero.class, hero.level ? `Уровень ${hero.level}` : null, hero.background, hero.alignment]
                .filter(Boolean)
                .join(" • ")}
            </div>

            {stars.length > 0 && (
              <div className="mt-1.5">
                <HeroStars stars={stars} active={starActive} />
              </div>
            )}

            {description && (
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-300">{description}</p>
            )}

            <div className="mt-3 grid grid-cols-6 gap-1">
              {ABILITY_KEYS.map((key) => {
                const score = stats[key] ?? 10
                return (
                  <div
                    key={key}
                    className="rounded border border-slate-700 bg-slate-900 px-1 py-1 text-center"
                    title={`${ABILITY_NAMES[key]}: ${score}`}
                  >
                    <div className="text-[9px] font-mono uppercase text-slate-500">{ABILITY_NAMES[key]}</div>
                    <div className="text-sm font-bold text-slate-200">{score}</div>
                    <div className="text-[10px] text-slate-400">{formatMod(abilityModifier(score))}</div>
                  </div>
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span className={hpClass}>
                HP: {hp}/{maxHp}
                {hero.tempHp ? ` (+${hero.tempHp})` : ""}
              </span>
              <span className="text-slate-300">КД: {hero.ac ?? 10}</span>
              <span className="text-slate-300">Скорость: {hero.speed ?? 30}</span>
              <span className="text-yellow-300">Опыт: {hero.experiencePoints ?? 0}</span>
              <span className="text-amber-300">Золото: {hero.gold ?? 0}</span>
            </div>

            {hero.inspiration && (
              <div className="mt-2 inline-flex rounded border border-purple-700/50 bg-purple-950/40 px-2 py-0.5 text-[11px] text-purple-300">
                ✦ Вдохновение
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
