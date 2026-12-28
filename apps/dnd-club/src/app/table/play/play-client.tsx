"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Crosshair, MapPin, RefreshCw, Skull } from "lucide-react"
import {
  addMapMark,
  getPlayTableState,
  listMessages,
  moveOwnToken,
  removeMapMark,
  sendMessage,
  toggleDash,
} from "@/lib/table-actions"
import TableBoard, { type BrushTool } from "@/components/table-board"
import TableChat from "@/components/table-chat"
import {
  remainingFeet,
  tokenColors,
  type MarkData,
  type MessageData,
  type TableData,
  type TokenData,
} from "@/lib/table-types"

const MARK_ICONS = ["📍", "❗", "💎", "🚪", "🔥", "🗝️", "👣", "⚔️"]

export default function PlayClient({
  table: initialTable,
  tokens: initialTokens,
  marks: initialMarks,
  messages: initialMessages,
  ownCharacterIds,
  userId,
}: {
  table: TableData
  tokens: TokenData[]
  marks: MarkData[]
  messages: MessageData[]
  ownCharacterIds: string[]
  userId: string
}) {
  const router = useRouter()
  const [tableState, setTableState] = useState(initialTable)
  const [tokens, setTokens] = useState(initialTokens)
  const [marks, setMarks] = useState(initialMarks)
  const [messages, setMessages] = useState(initialMessages)
  const [brush, setBrush] = useState<BrushTool>(null)
  const [markIcon, setMarkIcon] = useState(MARK_ICONS[0])
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const first = initialTokens.find(
      (token) => !token.isEnemy && token.characterId && ownCharacterIds.includes(token.characterId),
    )
    return first?.id ?? null
  })
  const [notice, setNotice] = useState("")

  const ownTokens = tokens.filter(
    (token) => !token.isEnemy && token.characterId && ownCharacterIds.includes(token.characterId),
  )
  const enemyTokens = tokens.filter((token) => token.isEnemy)
  const ownTokenIds = ownTokens.map((token) => token.id)
  const selectedOwn = ownTokens.find((token) => token.id === selectedId) ?? ownTokens[0] ?? null

  const refresh = useCallback(async () => {
    try {
      const state = await getPlayTableState(initialTable.id)
      setTableState(state.table)
      setTokens(state.tokens)
      setMarks(state.marks)
      setMessages(state.messages)
    } catch {
      router.refresh()
    }
  }, [initialTable.id, router])

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const state = await getPlayTableState(initialTable.id)
        setTableState(state.table)
        setTokens(state.tokens)
        setMarks(state.marks)
        setMessages(state.messages)
      } catch {
        /* тихо */
      }
    }, 5000)
    return () => clearInterval(timer)
  }, [initialTable.id])

  async function handleCellClick(x: number, y: number) {
    if (brush === "mark") {
      const formData = new FormData()
      formData.set("x", String(x))
      formData.set("y", String(y))
      formData.set("icon", markIcon)
      await addMapMark(tableState.id, formData)
      await refresh()
      return
    }
    if (!selectedOwn) {
      setNotice("Ваш герой пока не выставлен на стол — попросите мастера.")
      return
    }
    const result = await moveOwnToken(selectedOwn.id, x, y)
    setNotice(result.message)
    if (result.ok) await refresh()
  }

  async function handleSend(formData: FormData) {
    await sendMessage(tableState.id, formData)
    setMessages(await listMessages(tableState.id))
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-[1900px] px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/"
              className="mb-2 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
            >
              <ArrowLeft size={16} />
              На главную
            </Link>
            <h1 className="text-2xl font-black text-amber-100">Стол героя</h1>
            <p className="text-xs text-slate-500">
              Вы двигаете только своего героя, пишете в чат и оставляете отметки на карте. Масштаб и размер стола
              фиксирует мастер.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 transition hover:text-white"
            >
              <RefreshCw size={13} />
              Обновить стол
            </button>
          </div>
        </div>

        {notice && (
          <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-amber-800/50 bg-amber-950/30 px-3 py-2 text-sm text-amber-100">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} className="text-amber-400 hover:text-amber-200">
              ×
            </button>
          </div>
        )}

        <div className="flex flex-row items-start gap-3">
          {/* Чат всегда отдельной колонкой слева */}
          <aside className="w-[220px] shrink-0 self-start sm:w-[260px] xl:sticky xl:top-4 xl:w-[300px]">
            <TableChat messages={messages} onSend={handleSend} />
          </aside>

          <div className="min-w-0 flex-1 space-y-3">
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-200">
                  <MapPin size={15} className="text-amber-400" />
                  Поле боя
                  {selectedOwn && (
                    <span className="rounded-full border border-amber-700/60 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
                      Ваш герой: {selectedOwn.name}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">
                  Сетка {tableState.cols}×{tableState.rows} · {tableState.mapScale.toFixed(2)}× · 1 клетка = 5 фт
                </span>
              </div>

              <div className="mb-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setBrush(null)}
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    brush === null
                      ? "border-amber-400 bg-amber-700/30 text-amber-100"
                      : "border-slate-700 bg-slate-950/60 text-slate-400"
                  }`}
                >
                  Ходить
                </button>
                <button
                  type="button"
                  onClick={() => setBrush("mark")}
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    brush === "mark"
                      ? "border-amber-400 bg-amber-700/30 text-amber-100"
                      : "border-slate-700 bg-slate-950/60 text-slate-400"
                  }`}
                >
                  📍 Отметка
                </button>
                {brush === "mark" && (
                  <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/60 px-1.5 py-0.5">
                    {MARK_ICONS.map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setMarkIcon(icon)}
                        className={`rounded px-1 text-sm ${markIcon === icon ? "bg-amber-700/40" : "hover:bg-slate-800"}`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <TableBoard
                table={tableState}
                tokens={tokens}
                marks={marks}
                mode="play"
                selectedId={selectedOwn?.id ?? null}
                brush={brush}
                markIcon={markIcon}
                ownerTokenIds={ownTokenIds}
                ownerUserId={userId}
                onCellClick={handleCellClick}
                onSelectToken={(token) => {
                  if (ownTokenIds.includes(token.id)) setSelectedId(token.id)
                }}
                onMarkCell={handleCellClick}
                onRemoveMark={async (markId) => {
                  await removeMapMark(markId)
                  await refresh()
                }}
                onToggleDash={async (tokenId) => {
                  const result = await toggleDash(tokenId)
                  setNotice(result.message)
                  if (result.ok) await refresh()
                }}
              />

              <p className="mt-2 text-[11px] text-slate-500">
                {brush === "mark"
                  ? "Кликните клетку, чтобы оставить отметку. Свою отметку можно убрать повторным кликом."
                  : "Выберите своего героя и кликните клетку: бусинки покажут дорожку движения. Враги открываются мастером по порогам 5/20/50/70/95%."}
              </p>
            </section>

            <div className="flex gap-3 overflow-x-auto pb-2">
              <section className="w-72 shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-cyan-200">
                  <Crosshair size={15} className="text-cyan-400" />
                  Ваши герои ({ownTokens.length})
                </div>
                {ownTokens.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Ваш персонаж ещё не выставлен на стол. Мастер добавит его в начале сессии.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {ownTokens.map((token) => (
                      <div
                        key={token.id}
                        className={`rounded-lg border p-2 ${
                          selectedOwn?.id === token.id
                            ? "border-amber-500/70 bg-amber-950/20"
                            : "border-slate-700 bg-slate-950/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(token.id)}
                          className="flex w-full items-center gap-2 text-left"
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${
                              tokenColors[token.color] ?? tokenColors.amber
                            }`}
                          >
                            {token.avatarUrl ? (
                              <img src={token.avatarUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-xs font-black">{token.name.charAt(0)}</span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-slate-100">{token.name}</span>
                            <span className="block text-[10px] text-slate-400">
                              кл. {token.x + 1}:{token.y + 1} · осталось {remainingFeet(token)} фт
                            </span>
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="w-72 shrink-0 rounded-xl border border-rose-900/50 bg-slate-900/70 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-rose-200">
                  <Skull size={15} className="text-rose-400" />
                  Существа на карте ({enemyTokens.length})
                </div>
                {enemyTokens.length === 0 ? (
                  <p className="text-xs text-slate-500">Мастер пока не выставил врагов.</p>
                ) : (
                  <ul className="max-h-[380px] space-y-1 overflow-y-auto pr-1">
                    {enemyTokens.map((token) => (
                      <li
                        key={token.id}
                        className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/50 px-2 py-1 text-xs"
                      >
                        <span className="truncate text-slate-200">
                          {token.revealLevel >= 5 ? token.name : "Неизвестное существо"}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-rose-300">
                          {token.revealLevel >= 20 && token.enemy
                            ? `${token.enemy.hp}/${token.enemy.maxHp} HP`
                            : `${token.revealLevel}%`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
