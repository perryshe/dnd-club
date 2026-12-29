"use client"

import { useState, type ReactNode } from "react"
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Dices, Swords } from "lucide-react"
import { DICE_PRESETS } from "@/lib/table-dice"
import { useDesktopOpen } from "@/components/use-desktop-open"
import type { TableData, TokenData } from "@/lib/table-types"

const DICE_LABELS = ["", "Инициатива", "Атака", "Урон", "Проверка", "Спасбросок"]

/** Сворачиваемая карточка подменю: заголовок-кнопка + содержимое без внутренней прокрутки. */
export function CollapsiblePanel({
  title,
  icon,
  badge,
  defaultOpen = false,
  autoOpenDesktop = false,
  children,
}: {
  title: string
  icon?: ReactNode
  badge?: ReactNode
  defaultOpen?: boolean
  /** На десктопе открыта по умолчанию, на телефоне свёрнута. */
  autoOpenDesktop?: boolean
  children: ReactNode
}) {
  const [manualOpen, setManualOpen] = useState(defaultOpen)
  const [desktopOpen, setDesktopOpen] = useDesktopOpen()
  const open = autoOpenDesktop ? desktopOpen : manualOpen
  const setOpen = autoOpenDesktop ? setDesktopOpen : setManualOpen
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold text-slate-200 transition hover:text-white"
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {badge && <span className="max-w-[45%] shrink-0 truncate text-[10px] font-normal text-slate-500">{badge}</span>}
        {open ? <ChevronUp size={15} className="shrink-0 text-slate-500" /> : <ChevronDown size={15} className="shrink-0 text-slate-500" />}
      </button>
      {open && <div className="border-t border-slate-800 p-3">{children}</div>}
    </section>
  )
}

/** Список по страницам: не создаёт внутреннюю полосу прокрутки даже для длинных списков. */
export function PagedList<T>({
  items,
  pageSize = 8,
  renderItem,
  empty,
}: {
  items: T[]
  pageSize?: number
  renderItem: (item: T, index: number) => ReactNode
  empty: ReactNode
}) {
  const [page, setPage] = useState(0)
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const safePage = Math.min(page, totalPages - 1)
  const visible = items.slice(safePage * pageSize, (safePage + 1) * pageSize)

  if (items.length === 0) return <>{empty}</>

  return (
    <div className="space-y-1.5">
      {visible.map((item, index) => (
        <div key={safePage * pageSize + index}>{renderItem(item, safePage * pageSize + index)}</div>
      ))}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-slate-400">
          <button
            type="button"
            disabled={safePage <= 0}
            onClick={() => setPage(safePage - 1)}
            className="rounded border border-slate-700 px-1.5 py-0.5 enabled:hover:border-cyan-600 disabled:opacity-30"
          >
            <ChevronLeft size={12} />
          </button>
          <span className="font-mono">
            {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage + 1 >= totalPages}
            onClick={() => setPage(safePage + 1)}
            className="rounded border border-slate-700 px-1.5 py-0.5 enabled:hover:border-cyan-600 disabled:opacity-30"
          >
            <ChevronRight size={12} />
          </button>
        </div>
      )}
    </div>
  )
}

/** Очередь хода по инициативе: раунд, активный участник, передача хода, бросок инициатива всем. */
export function TurnPanel({
  table,
  tokens,
  isMaster,
  canAdvance,
  onNextTurn,
  onPrevTurn,
  onSelectTurn,
  onRollAll,
  onToggleAction,
  onSetInitiative,
}: {
  table: TableData
  tokens: TokenData[]
  isMaster: boolean
  canAdvance: boolean
  onNextTurn: () => Promise<void>
  onPrevTurn?: () => Promise<void>
  onSelectTurn?: (tokenId: string) => Promise<void>
  onRollAll?: () => Promise<void>
  onToggleAction?: (tokenId: string, field: "actionUsed" | "bonusUsed") => Promise<void>
  onSetInitiative?: (tokenId: string, value: number) => Promise<void>
}) {
  const byId = new Map(tokens.map((token) => [token.id, token]))
  const order = table.turnOrder.map((id) => byId.get(id)).filter((t): t is TokenData => !!t)
  const active = table.activeTokenId ? byId.get(table.activeTokenId) ?? null : null
  const showBonus = !!active?.hasBonusAction

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-800/60 bg-cyan-950/25 px-2.5 py-2">
        <div>
          <div className="text-xs font-bold text-cyan-200">
            Раунд {table.round} · Ход {order.length > 0 ? table.turnIndex + 1 : 0}/{order.length}
          </div>
          <div className="text-[11px] text-slate-400">
            Сейчас: <span className="font-semibold text-amber-200">{active ? active.name : "никто"}</span>
            {showBonus && !active?.bonusUsed && <span className="ml-1 text-amber-300">· ⚡ бонус</span>}
          </div>
        </div>
        {active && (
          <div className="flex flex-wrap gap-1">
            {onToggleAction && (
              <>
                <button
                  type="button"
                  title="Действие потрачено"
                  onClick={() => onToggleAction(active.id, "actionUsed")}
                  className={`rounded border px-1.5 py-0.5 text-[10px] ${
                    active.actionUsed
                      ? "border-rose-500 bg-rose-950/60 text-rose-200 line-through"
                      : "border-slate-700 text-slate-400 hover:border-cyan-600"
                  }`}
                >
                  Действие
                </button>
                {showBonus && (
                  <button
                    type="button"
                    title="Бонусное действие потрачено"
                    onClick={() => onToggleAction(active.id, "bonusUsed")}
                    className={`rounded border px-1.5 py-0.5 text-[10px] ${
                      active.bonusUsed
                        ? "border-rose-500 bg-rose-950/60 text-rose-200 line-through"
                        : "border-amber-500 bg-amber-950/50 text-amber-200"
                    }`}
                  >
                    ⚡ Бонус
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(isMaster || canAdvance) && order.length > 0 && (
          <button
            type="button"
            onClick={onNextTurn}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-cyan-700 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-600"
          >
            Следующий ход
            <ChevronRight size={13} />
          </button>
        )}
        {isMaster && order.length > 0 && onPrevTurn && (
          <button
            type="button"
            title="Предыдущий ход"
            onClick={onPrevTurn}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-300 hover:border-cyan-600"
          >
            <ChevronLeft size={14} />
          </button>
        )}
        {isMaster && onRollAll && (
          <button
            type="button"
            onClick={onRollAll}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-700/70 bg-amber-950/40 px-2.5 py-1.5 text-xs text-amber-200 transition hover:border-amber-500"
          >
            <Dices size={13} />
            Инициатива всем
          </button>
        )}
      </div>

      <PagedList
        items={order}
        pageSize={8}
        empty={<p className="text-xs text-slate-500">Выставьте героев и врагов, затем бросьте инициативу.</p>}
        renderItem={(token, index) => {
          const isCurrent = token.id === table.activeTokenId
          return (
            <div
              className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-xs ${
                isCurrent ? "border-cyan-400 bg-cyan-950/40" : "border-slate-800 bg-slate-950/50"
              }`}
            >
              <span className="w-5 shrink-0 text-center font-mono text-[10px] text-slate-500">{index + 1}</span>
              <button
                type="button"
                disabled={!onSelectTurn}
                onClick={() => onSelectTurn?.(token.id)}
                title={onSelectTurn ? "Сделать активным ходом" : undefined}
                className="min-w-0 flex-1 truncate text-left text-slate-200 disabled:cursor-default"
              >
                <span className={token.isEnemy ? "text-rose-300" : "text-cyan-200"}>
                  {token.isEnemy ? "☠" : "🛡"}
                </span>{" "}
                {token.name}
                {isCurrent && <span className="ml-1 text-[10px] text-amber-300">◀ ход</span>}
                {isCurrent && token.hasBonusAction && !token.bonusUsed && (
                  <span className="ml-1 text-[10px] text-amber-300" title="Бонусное действие доступно">
                    ⚡
                  </span>
                )}
              </button>
              {isMaster && onSetInitiative ? (
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onSetInitiative(token.id, token.initiative - 1)}
                    className="rounded border border-slate-700 px-1 text-[10px] text-slate-400 hover:text-white"
                  >
                    −
                  </button>
                  <span className="w-7 text-center font-mono font-bold text-amber-200">{token.initiative}</span>
                  <button
                    type="button"
                    onClick={() => onSetInitiative(token.id, token.initiative + 1)}
                    className="rounded border border-slate-700 px-1 text-[10px] text-slate-400 hover:text-white"
                  >
                    +
                  </button>
                </div>
              ) : (
                <span className="shrink-0 font-mono font-bold text-amber-200">{token.initiative}</span>
              )}
            </div>
          )
        }}
      />
      <p className="text-[10px] text-slate-500">
        Инициатива = d20 + бонус персонажа. При равенстве первыми ходят герои.
      </p>
    </div>
  )
}

/** Подменю броска кубиков: пресеты, произвольная формула и отправка результата в чат. */
export function DicePanel({
  onRoll,
  busy = false,
}: {
  onRoll: (expression: string, label: string) => Promise<void>
  busy?: boolean
}) {
  const [expression, setExpression] = useState("1d20")
  const [label, setLabel] = useState(DICE_LABELS[0])

  async function submit(raw?: string) {
    const value = (raw ?? expression).trim()
    if (!value) return
    await onRoll(value, label)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <Dices size={14} className="text-amber-300" />
        Бросок в чат стола
      </div>
      <div className="grid grid-cols-4 gap-1">
        {DICE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setExpression(preset.expression)
              submit(preset.expression)
            }}
            disabled={busy}
            className="rounded border border-slate-700 bg-slate-950/60 py-1 text-[11px] font-semibold text-amber-200 transition hover:border-amber-500 disabled:opacity-50"
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1.5 rounded-lg border border-slate-800 bg-slate-950/50 p-2">
        <div className="flex gap-1.5">
          <input
            value={expression}
            onChange={(event) => setExpression(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submit()
            }}
            placeholder="2d6+3"
            className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white outline-none focus:border-amber-500"
          />
          <select
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="w-28 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-300"
          >
            {DICE_LABELS.map((item) => (
              <option key={item} value={item}>
                {item || "Бросок"}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => submit()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-600 disabled:opacity-50"
        >
          <Swords size={12} />
          Бросить кубик
        </button>
      </div>
      <p className="text-[10px] text-slate-500">
        Или напишите в чат <code className="text-cyan-300">/roll 2d6+3</code>,{" "}
        <code className="text-cyan-300">бросить d20</code> — результат подставится сразу.
      </p>
    </div>
  )
}
