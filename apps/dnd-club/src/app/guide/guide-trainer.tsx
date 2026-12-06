"use client"

import { useState } from "react"
import { abilityModifier } from "@/lib/character-utils"
import NumberField from "@/components/number-field"

type Mode = "normal" | "adv" | "dis"

type Preset = {
  key: string
  title: string
  hint: string
  abilityKey: string
  abilityLabel: string
  defaultScore: number
  prof: boolean
  targetLabel: string
  target: number
  damageDie?: number
}

const PRESETS: Preset[] = [
  {
    key: "persuade",
    title: "Убедить стражника",
    hint: "Проверка характеристики",
    abilityKey: "cha",
    abilityLabel: "ХАР",
    defaultScore: 14,
    prof: true,
    targetLabel: "КС",
    target: 15,
  },
  {
    key: "attack",
    title: "Ударить мечом",
    hint: "Бросок атаки, затем урон",
    abilityKey: "str",
    abilityLabel: "СИЛ",
    defaultScore: 16,
    prof: true,
    targetLabel: "КД",
    target: 15,
    damageDie: 8,
  },
  {
    key: "dodge",
    title: "Увернуться от огня",
    hint: "Спасбросок",
    abilityKey: "dex",
    abilityLabel: "ЛВК",
    defaultScore: 14,
    prof: false,
    targetLabel: "КС",
    target: 13,
  },
]

type Attempt = {
  rolls: number[]
  used: number
  abilityMod: number
  profBonus: number
  extraMod: number
  total: number
  success: boolean
  damage?: number
}

const ATTEMPTS = 5

function d20() {
  return Math.floor(Math.random() * 20) + 1
}

function die(sides: number) {
  return Math.floor(Math.random() * sides) + 1
}

export default function GuideTrainer() {
  const [presetKey, setPresetKey] = useState(PRESETS[0].key)
  const preset = PRESETS.find((p) => p.key === presetKey) ?? PRESETS[0]

  const [score, setScore] = useState(preset.defaultScore)
  const [prof, setProf] = useState(preset.prof)
  const [extraMod, setExtraMod] = useState(0)
  const [mode, setMode] = useState<Mode>("normal")
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)

  function reset() {
    setAttempts(null)
  }

  function choosePreset(next: Preset) {
    setPresetKey(next.key)
    setScore(next.defaultScore)
    setProf(next.prof)
    setExtraMod(0)
    setMode("normal")
    reset()
  }

  function rollFive() {
    const abilityMod = abilityModifier(score)
    const profBonus = prof ? 2 : 0

    const results: Attempt[] = Array.from({ length: ATTEMPTS }, () => {
      const rolls = mode === "normal" ? [d20()] : [d20(), d20()]
      const used =
        mode === "adv" ? Math.max(...rolls) : mode === "dis" ? Math.min(...rolls) : rolls[0]
      const total = used + abilityMod + profBonus + extraMod
      const success = total >= preset.target
      const damageDie = preset.damageDie
      const damage =
        success && damageDie
          ? Math.max(0, die(damageDie) + abilityMod)
          : undefined

      return { rolls, used, abilityMod, profBonus, extraMod, total, success, damage }
    })

    setAttempts(results)
  }

  const modText = (n: number) => (n >= 0 ? `+${n}` : `${n}`)
  const successCount = attempts?.filter((a) => a.success).length ?? 0

  return (
    <div className="space-y-4">
      {/* Ситуация */}
      <div className="grid gap-2 sm:grid-cols-3">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => choosePreset(p)}
            className={
              "rounded-lg border p-3 text-left transition " +
              (p.key === presetKey
                ? "border-amber-500 bg-amber-950/40"
                : "border-slate-700 bg-slate-900 hover:border-slate-500")
            }
          >
            <div className="text-sm font-bold text-slate-100">{p.title}</div>
            <div className="text-xs text-slate-400 mt-0.5">{p.hint}</div>
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-3 text-sm">
        <span className="text-slate-400">Цель: </span>
        <span className="font-bold text-slate-200">
          {preset.targetLabel} {preset.target}
        </span>
        <span className="text-slate-500"> · кидаем {ATTEMPTS} попыток подряд</span>
      </div>

      {/* Ввод */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            Характеристика ({preset.abilityLabel})
          </label>
          <NumberField
            min={1}
            max={30}
            value={score}
            onValueChange={(v) => {
              setScore(v)
              reset()
            }}
            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-lg font-bold focus:border-amber-400 outline-none"
          />
          <div className="mt-1 text-xs text-slate-500">
            Модификатор: <span className="text-slate-300 font-mono">{modText(abilityModifier(score))}</span>
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-400 block mb-1">
            Бонус атаки / магии / убеждения
          </label>
          <NumberField
            min={0}
            max={10}
            value={extraMod}
            onValueChange={(v) => {
              setExtraMod(v)
              reset()
            }}
            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-lg font-bold focus:border-amber-400 outline-none"
          />
          <div className="mt-1 text-xs text-slate-500">
            Любое значение 0–10. Прибавляется к каждому броску.
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-400 block mb-1">Владение навыком / оружием</label>
          <button
            type="button"
            onClick={() => {
              setProf(!prof)
              reset()
            }}
            className={
              "w-full px-3 py-2 rounded-lg border text-sm font-semibold transition " +
              (prof
                ? "bg-amber-600 border-amber-500 text-white"
                : "bg-slate-800 border-slate-700 text-slate-400")
            }
          >
            {prof ? "Есть: +2" : "Нет: +0"}
          </button>
        </div>
      </div>

      {/* Режим броска */}
      <div>
        <span className="text-xs text-slate-400 block mb-1">Бросок d20</span>
        <div className="grid grid-cols-3 gap-2">
          {([
            ["normal", "Обычный"],
            ["adv", "Преимущество"],
            ["dis", "Помеха"],
          ] as [Mode, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value)
                reset()
              }}
              className={
                "rounded-lg border px-2 py-2 text-xs font-semibold transition " +
                (mode === value
                  ? "bg-slate-700 border-slate-500 text-white"
                  : "bg-slate-900 border-slate-700 text-slate-400")
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={rollFive}
        className="w-full rounded-lg bg-amber-600 hover:bg-amber-700 px-4 py-3 text-sm font-bold text-white transition"
      >
        Бросить {ATTEMPTS} раз
      </button>

      {/* Результаты */}
      {attempts && (
        <div className="space-y-3">
          <div
            className={
              "rounded-lg border p-3 flex items-center justify-between " +
              (successCount >= 4
                ? "border-green-700 bg-green-950/40"
                : successCount >= 2
                  ? "border-amber-700 bg-amber-950/30"
                  : "border-red-800 bg-red-950/40")
            }
          >
            <span className="text-sm text-slate-300">Успехов</span>
            <span className="text-2xl font-black text-white">
              {successCount} / {ATTEMPTS}
            </span>
          </div>

          <div className="space-y-2">
            {attempts.map((a, i) => (
              <div
                key={i}
                className={
                  "rounded-lg border px-3 py-2 text-sm font-mono " +
                  (a.success
                    ? "border-green-800 bg-green-950/20"
                    : "border-red-900 bg-red-950/20")
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">#{i + 1}</span>
                  <span className={a.success ? "text-green-400 font-bold" : "text-red-400 font-bold"}>
                    {a.success ? "успех" : "мимо"}
                  </span>
                </div>
                <div className="text-slate-300 mt-1 break-words">
                  {a.rolls.length > 1 && (
                    <span className="text-slate-500">
                      d20: {a.rolls.join(" / ")} → {a.used} ·{" "}
                    </span>
                  )}
                  {a.rolls.length === 1 && <>d20: {a.used} · </>}
                  {a.used} {modText(a.abilityMod)}
                  {a.profBonus > 0 && <> {modText(a.profBonus)}</>}
                  {a.extraMod > 0 && <> {modText(a.extraMod)}</>}
                  {" = "}
                  <span className="font-bold text-white">{a.total}</span>{" "}
                  {a.success ? "≥" : "<"} {preset.targetLabel} {preset.target}
                </div>
                {a.damage !== undefined && (
                  <div className="text-amber-300 text-xs mt-0.5">Урон: {a.damage}</div>
                )}
              </div>
            ))}
          </div>

          <div className="text-xs text-slate-500">
            Сравни: поменяй характеристику или бонус и брось снова. Успехов должно стать
            заметно больше, если значение выше.
          </div>
        </div>
      )}
    </div>
  )
}
