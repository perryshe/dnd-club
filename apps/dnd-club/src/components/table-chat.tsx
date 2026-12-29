"use client"

import { useState } from "react"
import { ChevronDown, ChevronUp, Send, Trash2 } from "lucide-react"
import { useDesktopOpen } from "@/components/use-desktop-open"
import type { MessageData } from "@/lib/table-types"

/** Чат отдельной колонкой слева: новое сообщение сверху, без внутренней полосы прокрутки. */
export default function TableChat({
  messages,
  onSend,
  onClear,
}: {
  messages: MessageData[]
  onSend: (formData: FormData) => Promise<void>
  onClear?: () => Promise<void>
}) {
  const [open, setOpen] = useDesktopOpen()
  const [visibleCount, setVisibleCount] = useState(6)
  const newestFirst = [...messages].reverse()
  const visible = newestFirst.slice(0, visibleCount)

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
      <div className="flex w-full items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-cyan-200"
        >
          <span className="min-w-0 flex-1 truncate">Чат стола</span>
          {open ? <ChevronUp size={15} className="shrink-0 text-slate-500" /> : <ChevronDown size={15} className="shrink-0 text-slate-500" />}
        </button>
        {onClear && open && messages.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            title="Очистить историю чата"
            className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-800/60 px-1.5 py-0.5 text-[10px] text-rose-300 transition hover:border-rose-500"
          >
            <Trash2 size={11} />
            Очистить
          </button>
        )}
      </div>

      {open && (
        <div className="mt-2">
          <form
            onSubmit={async (event) => {
              event.preventDefault()
              const form = event.currentTarget
              const formData = new FormData(form)
              if (!String(formData.get("body") || "").trim()) return
              await onSend(formData)
              form.reset()
              setVisibleCount(6)
            }}
            className="mb-2 flex gap-2"
          >
            <input
              name="body"
              maxLength={1000}
              placeholder="Написать столу…"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-600"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-700 px-2.5 py-1.5 text-xs transition hover:bg-cyan-600"
            >
              <Send size={12} />
            </button>
          </form>

          <div className="space-y-2">
            {visible.length === 0 ? (
              <p className="text-xs text-slate-500">Сообщений пока нет.</p>
            ) : (
              visible.map((message) => (
                <div key={message.id} className="rounded-lg bg-slate-950/70 px-2 py-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-cyan-300">{message.authorName}</span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-600">
                      {new Date(message.createdAt).toLocaleTimeString("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-xs text-slate-300">{message.body}</p>
                </div>
              ))
            )}
          </div>

          {newestFirst.length > visible.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + 6)}
              className="mt-2 w-full rounded-lg border border-slate-700 py-1 text-[11px] text-cyan-300 transition hover:border-cyan-600"
            >
              Показать ещё ({newestFirst.length - visible.length})
            </button>
          )}
          <p className="mt-1 text-[10px] text-slate-500">Последнее сверху · история уходит вниз</p>
        </div>
      )}
    </section>
  )
}
