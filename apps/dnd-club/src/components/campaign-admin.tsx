"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  createStatus, deleteStatus, updateStatus, toggleStatus,
  createMaps, deleteMap,
  createGalleryImages, deleteGalleryImage,
  createRules, deleteRule,
  updateCampaignSections,
  uploadStatusImage, deleteStatusImage,
} from "@/lib/admin-actions"
import { CAMPAIGN_SECTIONS } from "@/lib/campaign-sections"

function CountdownTimer({ targetDate }: { targetDate: Date }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const diff = targetDate.getTime() - now.getTime()
  if (diff <= 0) return <span className="text-xs text-green-400 font-mono">Проведено</span>

  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.floor((diff % (1000 * 60)) / 1000)

  return (
    <span className="text-xs text-amber-400 font-mono tabular-nums">
      {days}д {hours.toString().padStart(2, "0")}:{minutes.toString().padStart(2, "0")}:{seconds.toString().padStart(2, "0")}
    </span>
  )
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  done: { label: "ПРОВЕДЕНО", className: "bg-green-900/60 text-green-300 border-green-700/50" },
  plan: { label: "ПЛАН", className: "bg-amber-900/60 text-amber-300 border-amber-700/50" },
  canceled: { label: "ОТМЕНЕНО", className: "bg-red-950/60 text-red-300 border-red-800/50" },
}

function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_LABELS[status] ?? STATUS_LABELS.done
  return (
    <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold border ${meta.className}`}>
      {meta.label}
    </span>
  )
}

function StatusSelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select
      name="status"
      defaultValue={defaultValue ?? "done"}
      className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm"
    >
      <option value="done">Проведено</option>
      <option value="plan">План</option>
      <option value="canceled">Отменено</option>
    </select>
  )
}

function AttendancePicker({
  characters,
  selected = [],
}: {
  characters: { id: string; name: string }[]
  selected?: string[]
}) {
  if (characters.length === 0) {
    return <p className="text-xs text-slate-500">В кампании пока нет героев — отметить некого.</p>
  }
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {characters.map((character) => (
        <label key={character.id} className="flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            name="attendance"
            value={character.id}
            defaultChecked={selected.includes(character.id)}
            className="h-4 w-4 accent-amber-500"
          />
          <span className="truncate">{character.name}</span>
        </label>
      ))}
    </div>
  )
}

export function StatusTimeline({
  statuses,
  characters,
  isAdmin,
  isApproved,
  color = "amber",
}: {
  statuses: {
    id: string
    date: Date
    title: string
    essay: string
    result: string
    status: string
    questUrl: string
    images: { id: string; url: string }[]
    attendance: { characterId: string; character: { id: string; name: string; avatarUrl: string } }[]
  }[]
  characters: { id: string; name: string }[]
  isAdmin: boolean
  isApproved: boolean
  color?: "amber" | "purple"
}) {
  const dotColor = color === "purple" ? "bg-purple-600 border-purple-400" : "bg-amber-600 border-amber-400"
  const resultBorder = color === "purple" ? "border-l-purple-600" : "border-l-amber-600"
  const resultLabel = color === "purple" ? "text-purple-400" : "text-amber-400"
  const accent = color === "purple" ? "#a855f7" : "#f59e0b"
  const accentRgb = color === "purple" ? "168,85,247" : "245,158,11"
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const defaultOpenId = (statuses.find((s) => s.status !== "plan") ?? statuses[0])?.id ?? null
  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() =>
    defaultOpenId ? { [defaultOpenId]: true } : {}
  )

  function toggleStatusOpen(id: string) {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="flex gap-6">
      {/* timeline nav — sticky sidebar */}
      <div className="hidden md:flex flex-col items-center gap-3 sticky top-24 self-start pt-2">
        <div className="w-px h-4 bg-slate-600" />
        {statuses.map((s, i) => (
          <button
            key={s.id}
            onClick={() => scrollTo(`status-${s.id}`)}
            className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] font-bold transition hover:scale-125"
            style={{
              borderColor: accent,
              color: accent,
              backgroundColor: "rgba(15,23,42,0.8)",
            }}
            title={`#${statuses.length - i}: ${s.title}`}
          >
            {statuses.length - i}
          </button>
        ))}
        <div className="w-px flex-1 min-h-[24px] bg-gradient-to-b from-slate-600 to-transparent" />
      </div>

      {/* timeline body */}
      <div className="relative flex-1 min-w-0 pl-10">
        <div className="absolute left-[13px] top-3 bottom-3 w-[2px] bg-gradient-to-b from-current via-current/50 to-transparent rounded-full"
          style={{ color: accent }}
        />
        {statuses.map((s, i) => {
          const isOpen = !!openIds[s.id]
          return (
          <div key={s.id} id={`status-${s.id}`} className="relative pb-8 last:pb-0 group scroll-mt-24">
            <div
              className={`absolute left-[7px] top-2 w-[14px] h-[14px] rounded-full border-[3px] ${dotColor} shadow-lg transition-transform duration-300 group-hover:scale-150`}
              style={{ boxShadow: `0 0 12px rgba(${accentRgb},0.4)` }}
            />
            <div className="bg-slate-800/80 backdrop-blur-sm rounded-xl p-6 border border-slate-700/80 ml-4 group-hover:border-slate-600 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-xl group-hover:shadow-black/30" style={{ borderLeftColor: `rgba(${accentRgb},0.15)`, borderLeftWidth: "3px" }}>
              <div className="mb-3 cursor-pointer select-none" onClick={() => toggleStatusOpen(s.id)}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={{ backgroundColor: `rgba(${accentRgb},0.15)`, color: accent }}
                    >
                      {statuses.length - i}
                    </span>
                    <div className="min-w-0">
                      <time className="text-xs text-slate-500 flex items-center gap-1">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        {new Date(s.date).toLocaleString("ru-RU", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" })} МСК
                        <StatusBadge status={s.status} />
                      </time>
                      {s.status === "plan" && <CountdownTimer targetDate={new Date(s.date)} />}
                      <h3 className="text-lg font-bold mt-0.5 text-white group-hover:text-current transition-colors flex items-center gap-2"
                        style={{ color: color === "purple" ? "#d8b4fe" : "#fbbf24" }}
                      >
                        {s.title}
                        {s.questUrl && (
                          <a href={s.questUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] tracking-wider font-mono text-rose-400 hover:text-rose-300 border border-rose-700/50 px-1.5 py-0.5 rounded" onClick={(e) => e.stopPropagation()} title="Секретный квест">
                            &#x1F3AD; Quest
                          </a>
                        )}
                      </h3>
                      {s.attendance.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Были:</span>
                          <div className="flex flex-wrap items-center gap-1">
                            {s.attendance.map((entry) => (
                              <span
                                key={entry.characterId}
                                title={entry.character.name}
                                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ${
                                  color === "purple" ? "ring-purple-500/50" : "ring-amber-500/50"
                                }`}
                              >
                                {entry.character.avatarUrl ? (
                                  <img
                                    src={entry.character.avatarUrl}
                                    alt={entry.character.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span
                                    className="flex h-full w-full items-center justify-center text-[10px] font-bold"
                                    style={{ backgroundColor: `rgba(${accentRgb},0.15)`, color: accent }}
                                  >
                                    {entry.character.name.charAt(0)}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <span
                    aria-expanded={isOpen}
                    className={"shrink-0 text-slate-500 transition-transform duration-200 " + (isOpen ? "rotate-180" : "")}
                  >
                    &#9660;
                  </span>
                </div>
                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 ml-9" onClick={(e) => e.stopPropagation()}>
                    <EditStatusButton
                      statusId={s.id}
                      date={new Date(s.date).toLocaleString("sv-SE", { timeZone: "Europe/Moscow", hour12: false }).replace(" ", "T").slice(0, 16)}
                      title={s.title}
                      essay={s.essay}
                      result={s.result}
                      questUrl={s.questUrl}
                      status={s.status}
                      characters={characters}
                      attendance={s.attendance.map((entry) => entry.characterId)}
                    />
                    <ToggleStatusButton statusId={s.id} currentStatus={s.status} />
                    <DeleteStatusButton statusId={s.id} />
                  </div>
                )}
              </div>
              {isOpen && (
                <>
                  {s.essay && <p className="text-slate-300 text-sm whitespace-pre-wrap mb-3 leading-relaxed">{s.essay}</p>}
                  {s.result && (
                    <div className={`bg-slate-900/60 rounded-lg p-4 border-l-4 ${resultBorder} backdrop-blur-sm`}>
                      <span className={`text-xs font-bold uppercase tracking-wider ${resultLabel}`}>Результат</span>
                      <p className="text-sm text-slate-300 mt-1.5">{s.result}</p>
                    </div>
                  )}
                  {s.images.length > 0 && (
                    <StatusImages images={s.images} isAdmin={isAdmin} onImageClick={setSelectedImage} />
                  )}
                  {isApproved && <div className="mt-3"><StatusImageUpload statusId={s.id} /></div>}
                </>
              )}
            </div>
          </div>
          )
        })}
      </div>
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={() => setSelectedImage(null)}>
          <button onClick={() => setSelectedImage(null)} className="absolute top-4 right-4 text-white text-2xl">&times;</button>
          <img src={selectedImage} alt="" className="max-w-[90vw] max-h-[90vh] object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  )
}

export function StatusForm({ slug, characters }: { slug: string; characters: { id: string; name: string }[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      await createStatus(slug, new FormData(e.currentTarget))
      setOpen(false)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-sm bg-amber-600 hover:bg-amber-700 px-3 py-1 rounded-lg transition">+ Добавить запись</button>

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800 rounded-xl p-6 space-y-4 border border-amber-500/30">
      <h3 className="font-bold text-amber-400">Новая запись</h3>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-slate-400 block mb-1">Дата и время (МСК)</label>
          <input name="date" type="datetime-local" required className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">Название</label>
          <input name="title" required className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
        </div>
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Статус записи</label>
        <StatusSelect />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Присутствие героев</label>
        <AttendancePicker characters={characters} />
        <p className="mt-1 text-[11px] text-slate-500">
          Отмеченные герои получают +1 к славе, если запись проведена.
        </p>
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Исторический очерк</label>
        <textarea name="essay" rows={4} className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm resize-none" />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Результат</label>
        <textarea name="result" rows={2} className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm resize-none" />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Ссылка</label>
        <input name="questUrl" type="url" className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm transition">
          {loading ? "Сохранение..." : "Сохранить"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white px-4 py-2 text-sm">Отмена</button>
      </div>
    </form>
  )
}

export function ToggleStatusButton({ statusId, currentStatus }: { statusId: string; currentStatus: string }) {
  const router = useRouter()
  async function handleToggle() {
    try {
      await toggleStatus(statusId)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
  }
  const label =
    currentStatus === "plan"
      ? "Провести"
      : currentStatus === "done"
        ? "Отменить"
        : "Вернуть в план"
  return <button onClick={handleToggle} className="text-xs text-cyan-400 hover:text-cyan-300">{label}</button>
}

export function DeleteStatusButton({ statusId }: { statusId: string }) {
  const router = useRouter()
  async function handleDelete() {
    if (!confirm("Удалить запись?")) return
    try {
      await deleteStatus(statusId)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
  }
  return <button onClick={handleDelete} className="text-xs text-red-400 hover:text-red-300">Удалить</button>
}

export function EditStatusButton({
  statusId,
  date,
  title,
  essay,
  result,
  questUrl,
  status,
  characters,
  attendance,
}: {
  statusId: string
  date: string
  title: string
  essay: string
  result: string
  questUrl: string
  status: string
  characters: { id: string; name: string }[]
  attendance: string[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      await updateStatus(statusId, new FormData(e.currentTarget))
      setOpen(false)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-xs text-amber-400 hover:text-amber-300">Редактировать</button>

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800 rounded-xl p-6 space-y-4 border border-amber-500/30 mt-4">
      <h3 className="font-bold text-amber-400">Редактирование записи</h3>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-slate-400 block mb-1">Дата и время (МСК)</label>
          <input name="date" type="datetime-local" defaultValue={date} required className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">Название</label>
          <input name="title" defaultValue={title} required className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
        </div>
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Статус записи</label>
        <StatusSelect defaultValue={status} />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Присутствие героев</label>
        <AttendancePicker characters={characters} selected={attendance} />
        <p className="mt-1 text-[11px] text-slate-500">
          Слава считается по последним 5 проведённым записям: был отмечен — +1.
        </p>
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Исторический очерк</label>
        <textarea name="essay" defaultValue={essay} rows={4} className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm resize-none" />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Результат</label>
        <textarea name="result" defaultValue={result} rows={2} className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm resize-none" />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Ссылка</label>
        <input name="questUrl" type="url" defaultValue={questUrl} className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm transition">
          {loading ? "Сохранение..." : "Сохранить"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white px-4 py-2 text-sm">Отмена</button>
      </div>
    </form>
  )
}

export function PdfRuleList({ rules, isAdmin }: { rules: { id: string; title: string; url: string }[]; isAdmin: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const first = rules[0]
  const rest = rules.slice(1)
  const hiddenCount = rest.length

  return (
    <div className="space-y-3">
      <PdfRuleItem rule={first} isAdmin={isAdmin} />
      {hiddenCount > 0 && !expanded && (
        <div className="flex justify-center pt-2">
          <button onClick={() => setExpanded(true)} className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-600 px-4 py-2 rounded-lg transition font-mono tracking-wide">
            [+] Показать ещё {hiddenCount}
          </button>
        </div>
      )}
      {expanded && rest.map((r) => <PdfRuleItem key={r.id} rule={r} isAdmin={isAdmin} />)}
      {expanded && hiddenCount > 0 && (
        <div className="flex justify-center pt-2">
          <button onClick={() => setExpanded(false)} className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-600 px-4 py-2 rounded-lg transition font-mono tracking-wide">
            [-] Скрыть
          </button>
        </div>
      )}
    </div>
  )
}

function PdfRuleItem({ rule, isAdmin }: { rule: { id: string; title: string; url: string }; isAdmin: boolean }) {
  return (
    <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl p-4 border border-slate-700/60 hover:border-slate-600 transition">
      <div className="text-sm font-semibold break-words mb-1">{rule.title}</div>
      <div className="text-[10px] text-slate-600 font-mono tracking-widest uppercase mb-3">PDF</div>
      <div className="flex items-center gap-3">
        <a href={rule.url} target="_blank" download className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg transition">
          Скачать
        </a>
        {isAdmin && <DeleteRuleButton ruleId={rule.id} />}
      </div>
    </div>
  )
}

export function StatusImageUpload({ statusId }: { statusId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files?.length) return
    setLoading(true)
    try {
      const formData = new FormData()
      Array.from(files).forEach((f) => formData.append("files", f))
      await uploadStatusImage(statusId, formData)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
    e.target.value = ""
  }

  return (
    <label className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer">
      <input type="file" accept="image/*" multiple onChange={handleChange} className="hidden" disabled={loading} />
      {loading ? "..." : "+ Фото"}
    </label>
  )
}

export function StatusImages({ images, isAdmin, onImageClick }: { images: { id: string; url: string }[]; isAdmin: boolean; onImageClick?: (url: string) => void }) {
  const router = useRouter()

  async function handleDelete(id: string) {
    if (!confirm("Удалить фото?")) return
    try {
      await deleteStatusImage(id)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
  }

  return (
    <div className="flex flex-wrap gap-2 mt-3">
      {images.map((img) => (
        <div key={img.id} className="relative group shrink-0">
          <button onClick={() => onImageClick?.(img.url)}>
            <img src={img.url} alt="" className="w-20 h-20 object-cover rounded-lg border border-slate-600 hover:border-amber-400 transition" />
          </button>
          {isAdmin && (
            <button
              onClick={() => handleDelete(img.id)}
              className="absolute -top-2 -right-2 bg-red-600 hover:bg-red-700 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
            >
              &times;
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function MapForm({ slug }: { slug: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      await createMaps(slug, new FormData(e.currentTarget))
      setOpen(false)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-sm bg-amber-600 hover:bg-amber-700 px-3 py-1 rounded-lg transition">+ Добавить карты</button>

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800 rounded-xl p-6 space-y-4 border border-amber-500/30">
      <h3 className="font-bold text-amber-400">Новые карты</h3>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Файлы (можно выбрать несколько)</label>
        <input
          name="files"
          type="file"
          accept="image/*,.pdf"
          multiple
          className="w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white file:text-sm file:cursor-pointer hover:file:bg-slate-600"
        />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm transition">
          {loading ? "Загрузка..." : "Сохранить"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white px-4 py-2 text-sm">Отмена</button>
      </div>
    </form>
  )
}

export function DeleteMapButton({ mapId, onSuccess }: { mapId: string; onSuccess?: () => void }) {
  const router = useRouter()
  async function handleDelete() {
    if (!confirm("Удалить карту?")) return
    try {
      await deleteMap(mapId)
      router.refresh()
      onSuccess?.()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
  }
  return <button onClick={handleDelete} className="text-xs text-red-400 hover:text-red-300">Удалить</button>
}

export function GalleryForm({ slug }: { slug: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      await createGalleryImages(slug, new FormData(e.currentTarget))
      setOpen(false)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-sm bg-amber-600 hover:bg-amber-700 px-3 py-1 rounded-lg transition">+ Добавить фото</button>

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800 rounded-xl p-6 space-y-4 border border-amber-500/30">
      <h3 className="font-bold text-amber-400">Новые изображения</h3>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Файлы (можно выбрать несколько)</label>
        <input
          name="files"
          type="file"
          accept="image/*"
          multiple
          className="w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white file:text-sm file:cursor-pointer hover:file:bg-slate-600"
        />
      </div>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Подпись (для всех)</label>
        <input name="caption" className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm" />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm transition">
          {loading ? "Загрузка..." : "Сохранить"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white px-4 py-2 text-sm">Отмена</button>
      </div>
    </form>
  )
}

export function DeleteGalleryButton({ imageId, onSuccess }: { imageId: string; onSuccess?: () => void }) {
  const router = useRouter()
  async function handleDelete() {
    if (!confirm("Удалить изображение?")) return
    try {
      await deleteGalleryImage(imageId)
      router.refresh()
      onSuccess?.()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
  }
  return <button onClick={handleDelete} className="text-xs text-red-400 hover:text-red-300">Удалить</button>
}

export function RuleForm({ slug }: { slug: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      await createRules(slug, new FormData(e.currentTarget))
      setOpen(false)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-sm bg-amber-600 hover:bg-amber-700 px-3 py-1 rounded-lg transition">+ Добавить правила</button>

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800 rounded-xl p-6 space-y-4 border border-amber-500/30">
      <h3 className="font-bold text-amber-400">Новые правила</h3>
      <div>
        <label className="text-xs text-slate-400 block mb-1">Файлы (PDF или изображения, можно несколько)</label>
        <input
          name="files"
          type="file"
          accept="image/*,.pdf"
          multiple
          className="w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white file:text-sm file:cursor-pointer hover:file:bg-slate-600"
        />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm transition">
          {loading ? "Загрузка..." : "Сохранить"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white px-4 py-2 text-sm">Отмена</button>
      </div>
    </form>
  )
}

export function DeleteRuleButton({ ruleId, onSuccess }: { ruleId: string; onSuccess?: () => void }) {
  const router = useRouter()
  async function handleDelete() {
    if (!confirm("Удалить правило?")) return
    try {
      await deleteRule(ruleId)
      router.refresh()
      onSuccess?.()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
  }
  return <button onClick={handleDelete} className="text-xs text-red-400 hover:text-red-300">Удалить</button>
}

export function CampaignSectionsMenu({
  campaignId,
  hidden,
  accent = "amber",
}: {
  campaignId: string
  hidden: string[]
  accent?: "amber" | "purple"
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const isPurple = accent === "purple"

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      await updateCampaignSections(campaignId, new FormData(e.currentTarget))
      setOpen(false)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка")
    }
    setLoading(false)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          "mt-4 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition " +
          (isPurple
            ? "border-cyan-900/70 bg-slate-950/80 text-cyan-200 hover:border-cyan-500/70"
            : "border-amber-900/70 bg-slate-900/80 text-amber-200 hover:border-amber-500/70")
        }
      >
        ⚙ Показывать разделы
        {hidden.length > 0 && (
          <span
            className={
              "rounded-full px-1.5 text-[10px] font-bold " +
              (isPurple ? "bg-cyan-800 text-cyan-100" : "bg-amber-700 text-white")
            }
          >
            скрыто: {hidden.length}
          </span>
        )}
      </button>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={
        "mt-4 rounded-xl border p-4 " +
        (isPurple ? "border-cyan-900/70 bg-slate-950/80" : "border-amber-900/70 bg-slate-900/80")
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className={"text-sm font-semibold " + (isPurple ? "text-cyan-200" : "text-amber-200")}>
            Разделы страницы
          </p>
          <p className="text-xs text-slate-500">
            Снимите галочку, чтобы скрыть раздел от игроков. Навигация обновится сразу.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-lg leading-none text-slate-500 transition hover:text-slate-200"
          aria-label="Закрыть"
        >
          ×
        </button>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {CAMPAIGN_SECTIONS.map((section) => (
          <label key={section.id} className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              name="section"
              value={section.id}
              defaultChecked={!hidden.includes(section.id)}
              className={"h-4 w-4 " + (isPurple ? "accent-cyan-500" : "accent-amber-500")}
            />
            <span>{section.label}</span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={loading}
          className={
            "rounded-lg px-4 py-2 text-sm transition disabled:opacity-50 " +
            (isPurple ? "bg-cyan-700 hover:bg-cyan-600" : "bg-amber-700 hover:bg-amber-600")
          }
        >
          {loading ? "Сохранение..." : "Сохранить разделы"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-2 py-2 text-sm text-slate-400 hover:text-white"
        >
          Отмена
        </button>
      </div>
    </form>
  )
}
