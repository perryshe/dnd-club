"use client"

import { useEffect, useRef } from "react"
import { Send, Trash2 } from "lucide-react"
import type { MessageData } from "@/lib/table-types"

/** чат всегда отдельной колонкой слева: новое сообщение сверху, история уплывает вниз. */
export default function TableChat({
  messages,
  onSend,
  onClear,
}: {
  messages: MessageData[]
  onSend: (formData: FormData) => Promise<void>
  onClear?: () => Promise<void>
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const newestFirst = [...messages].reverse()

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [messages.length])

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/70 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-sm font-semibold text-cyan-200">Чат стола</div>
        {onClear && messages.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            title="Очистить историю чата"
            className="inline-flex items-center gap-1 rounded border border-rose-800/60 px-1.5 py-0.5 text-[10px] text-rose-300 transition hover:border-rose-500"
          >
            <Trash2 size={11} />
            Очистить
          </button>
        )}
      </div>

      <form
        onSubmit={async (event) => {
          event.preventDefault()
          const form = event.currentTarget
          const formData = new FormData(form)
          if (!String(formData.get("body") || "").trim()) return
          await onSend(formData)
          form.reset()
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

      <div ref={listRef} className="h-[min(72vh,680px)] min-h-[280px] space-y-2 overflow-y-auto pr-1">
        {newestFirst.length === 0 ? (
          <p className="text-xs text-slate-500">Сообщений пока нет.</p>
        ) : (
          newestFirst.map((message) => (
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
      <p className="mt-1 text-[10px] text-slate-500">Последнее сверху · история уходит вниз</p>
    </div>
  )
}
