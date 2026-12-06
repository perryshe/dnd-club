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

type Result = {
  rolls: number[]
  used: number
  abilityMod: number
  profBonus: number
  total: number
  success: boolean
  damage?: number
  mode: Mode
}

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
  const [mode, setMode] = useState<Mode>("normal")
  const [result, setResult] = useState<Result | null>(null)

  function choosePreset(next: Preset) {
    setPresetKey(next.key)
    setScore(next.defaultScore)
    setProf(next.prof)
    setMode("normal")
    setResult(null)
  }

  function roll() {
    const rolls = mode === "normal" ? [d20()] : [d20(), d20()]
    const used =
      mode === "adv" ? Math.max(...rolls) : mode === "dis" ? Math.min(...rolls) : rolls[0]

    const abilityMod = abilityModifier(score)
    const profBonus = prof ? 2 : 0
    const total = used + abilityMod + profBonus
    const success = total >= preset.target

    let damage: number | undefined
    if (success && preset.damageDie) {
      damage = Math.max(0, die(preset.damageDie) + abilityMod)
    }

    setResult({ rolls, used, abilityMod, profBonus, total, success, damage, mode })
  }

  const modText = (n: number) => (n >= 0 ? `+${n}` : `${n}`)

  return (
    <div className="space-y-4">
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
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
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
              setResult(null)
            }}
            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-center text-lg font-bold focus:border-amber-400 outline-none"
          />
          <div className="mt-1 text-xs text-slate-500">
            Модификатор: <span className="text-slate-300 font-mono">{modText(abilityModifier(score))}</span>
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-400 block mb-1">Владение навыком / оружием</label>
          <button
            type="button"
            onClick={() => {
              setProf(!prof)
              setResult(null)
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
                setResult(null)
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
        onClick={roll}
        className="w-full rounded-lg bg-amber-600 hover:bg-amber-700 px-4 py-3 text-sm font-bold text-white transition"
      >
        Бросить d20
      </button>

      {result && (
        <div
          className={
            "rounded-lg border p-4 " +
            (result.success
              ? "border-green-700 bg-green-950/40"
              : "border-red-800 bg-red-950/40")
          }
        >
          <div className={"text-lg font-bold " + (result.success ? "text-green-400" : "text-red-400")}>
            {result.success ? "Успех" : "Не получилось"}
          </div>

          <div className="mt-2 text-sm text-slate-300 font-mono break-words">
            {result.rolls.length > 1 && (
              <span className="text-slate-500">
                d20: {result.rolls.join(" / ")} → берём {result.used}
                <br />
              </span>
            )}
            {result.rolls.length === 1 && <>d20: {result.used} <br /></>}
            {result.used} {modText(result.abilityMod)} ({preset.abilityLabel}){" "}
            {result.profBonus > 0 && <>+ {result.profBonus} (мастерство) </>}
            = <span className="font-bold text-white">{result.total}</span>{" "}
            {result.success ? "≥" : "<"} {preset.targetLabel} {preset.target}
          </div>

          {preset.damageDie && result.success && result.damage !== undefined && (
            <div className="mt-2 text-sm text-amber-300 font-mono">
              Урон: 1d{preset.damageDie} {modText(result.abilityMod)} = {result.damage}
            </div>
          )}

          <div className="mt-2 text-xs text-slate-500">
            {result.mode === "adv" && "Преимущество: кинули 2d20 и взяли лучший."}
            {result.mode === "dis" && "Помеха: кинули 2d20 и взяли худший."}
          </div>
        </div>
      )}
    </div>
  )
}
