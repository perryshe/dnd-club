"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Dices, Plus, Skull, Trash2 } from "lucide-react"
import { addEnemyToken } from "@/lib/table-actions"
import { deleteEnemy, generateEnemies, updateEnemy } from "@/lib/enemy-actions"
import { TABLE_ID, abilityMod } from "@/lib/table-types"

export type EnemyCatalogEntry = {
  id: string
  name: string
  race: string
  className: string
  level: number
  enemyKind: string
  hp: number
  maxHp: number
  ac: number
  initiative: number
  speed: number
  stats: Record<string, number>
  attacks: { name: string; atkBonus: string; damage: string; type: string }[]
  equipment: string
  notes: string
  createdAt: string
}

type TemplateInfo = { index: number; name: string; badge: string; cr: string }

export default function EnemyCatalog({
  enemies,
  templates,
}: {
  enemies: EnemyCatalogEntry[]
  templates: TemplateInfo[]
}) {
  const router = useRouter()
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  async function handleGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    try {
      const created = await generateEnemies(new FormData(form))
      setNotice(`Создано врагов: ${created.map((item) => item.name).join(", ")}`)
      form.reset()
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось сгенерировать врага")
    }
    setBusy(false)
  }

  async function handleAddToTable(id: string) {
    try {
      await addEnemyToken(TABLE_ID, id)
      setNotice("Враг выставлен на стол мастера.")
      router.refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось выставить врага")
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Удалить врага из каталога и со стола?")) return
    await deleteEnemy(id)
    router.refresh()
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const form = event.currentTarget
    await updateEnemy(id, new FormData(form))
    setEditingId(null)
    setNotice("Враг обновлён.")
    router.refresh()
  }

  return (
    <div className="space-y-5">
      {notice && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 px-3 py-2 text-sm text-amber-100">
          {notice}
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-rose-800/50 bg-slate-800/80 p-4"
      >
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-200">
          <Dices size={16} />
          Случайная генерация врага 5e
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-[11px] text-slate-400">
            Архетип
            <select
              name="template"
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-white"
            >
              <option value="">🎲 Любой случайный</option>
              {templates.map((template) => (
                <option key={template.index} value={template.index}>
                  {template.badge} {template.name} (CR {template.cr})
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] text-slate-400">
            Уровень (необязательно)
            <input
              name="level"
              type="number"
              min={1}
              max={20}
              placeholder="по архетипу"
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-white"
            />
          </label>
          <label className="text-[11px] text-slate-400">
            Имя (для одного врага)
            <input
              name="name"
              maxLength={120}
              placeholder="случайное"
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-white"
            />
          </label>
          <label className="text-[11px] text-slate-400">
            Количество
            <input
              name="count"
              type="number"
              min={1}
              max={6}
              defaultValue={1}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-white"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-600 disabled:opacity-50"
        >
          <Dices size={14} />
          Сгенерировать с оружием и характеристиками
        </button>
        <p className="mt-2 text-[11px] text-slate-400">
          Враг создаётся как полноценный персонаж 5e: 6 характеристик (4d6 − худший), хиты, КД,
          инициатива, скорость, атака с оружием, инвентарь, спасброски, навыки и заметки мастера.
          Каталог скрыт от игроков.
        </p>
      </form>

      <div className="grid gap-3 lg:grid-cols-2">
        {enemies.length === 0 ? (
          <p className="text-sm text-slate-400">Каталог пока пуст. Сгенерируйте первого врага выше.</p>
        ) : (
          enemies.map((enemy) => (
            <div key={enemy.id} className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
              {editingId === enemy.id ? (
                <form onSubmit={(event) => handleUpdate(event, enemy.id)} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-400">
                      Имя
                      <input
                        name="name"
                        defaultValue={enemy.name}
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Тип / угроза
                      <input
                        name="enemyKind"
                        defaultValue={enemy.enemyKind}
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Текущие HP
                      <input
                        name="hp"
                        type="number"
                        defaultValue={enemy.hp}
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Макс. HP
                      <input
                        name="maxHp"
                        type="number"
                        defaultValue={enemy.maxHp}
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      КД
                      <input
                        name="ac"
                        type="number"
                        defaultValue={enemy.ac}
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Скорость
                      <input
                        name="speed"
                        type="number"
                        defaultValue={enemy.speed}
                        className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </label>
                  </div>
                  <label className="block text-[11px] text-slate-400">
                    Заметки мастера
                    <textarea
                      name="notes"
                      defaultValue={enemy.notes}
                      rows={3}
                      className="mt-1 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded bg-emerald-700 px-3 py-1 text-xs text-white hover:bg-emerald-600"
                    >
                      Сохранить
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded border border-slate-600 px-3 py-1 text-xs text-slate-300"
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-rose-200">
                        <Skull size={14} />
                        {enemy.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">{enemy.enemyKind}</p>
                    </div>
                    <span className="shrink-0 rounded border border-rose-800/60 bg-rose-950/40 px-2 py-0.5 font-mono text-[11px] text-rose-200">
                      {enemy.hp}/{enemy.maxHp} HP · КД {enemy.ac}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-300">
                    {enemy.race} · {enemy.className} {enemy.level} · скорость {enemy.speed} фт · инициатива{" "}
                    {enemy.initiative >= 0 ? "+" : ""}
                    {enemy.initiative}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {Object.entries(enemy.stats).map(([key, value]) => (
                      <span
                        key={key}
                        className="rounded border border-slate-700 bg-slate-950/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        {key.toUpperCase()} {value} ({abilityMod(value)})
                      </span>
                    ))}
                  </div>
                  {enemy.attacks.length > 0 && (
                    <div className="mt-2 rounded-lg border border-slate-700 bg-slate-950/50 px-2 py-1.5 text-[11px] text-slate-300">
                      <span className="text-rose-300">Оружие и атаки:</span>{" "}
                      {enemy.attacks
                        .map((attack) => `${attack.name} ${attack.atkBonus} (${attack.damage})`)
                        .join("; ")}
                    </div>
                  )}
                  {enemy.notes && <p className="mt-2 whitespace-pre-wrap text-[11px] text-slate-400">{enemy.notes}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddToTable(enemy.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] text-white transition hover:bg-rose-600"
                    >
                      <Plus size={12} />
                      На стол мастера
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(enemy.id)}
                      className="rounded-lg border border-slate-600 px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-500"
                    >
                      Править
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(enemy.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-red-400 hover:text-red-300"
                    >
                      <Trash2 size={12} />
                      Удалить
                    </button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
