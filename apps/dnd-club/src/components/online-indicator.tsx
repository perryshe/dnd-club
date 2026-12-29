export type OnlineUser = {
  id: string
  name: string
  schoolNick: string | null
}

/**
 * Индикатор онлайна в шапке. Показывается только зарегистрированным.
 * На десктопе список раскрывается по наведению; на телефоне — внутри выпадающего
 * меню сайтов (<details>, без позиционирования поверх списка).
 */
export default function OnlineIndicator({ users }: { users: OnlineUser[] }) {
  if (users.length === 0) return null

  const pillClass =
    "flex items-center gap-1.5 rounded-full border border-green-700/50 bg-green-950/40 px-2.5 py-1 text-xs text-green-300"
  const dot = (
    <span className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
    </span>
  )
  const list = (
    <>
      <p className="px-2 pb-1 text-[10px] font-mono uppercase tracking-widest text-slate-500">
        Сейчас онлайн
      </p>
      <ul className="max-h-64 space-y-0.5 overflow-y-auto">
        {users.map((user) => (
          <li key={user.id} className="flex items-center gap-2 rounded px-2 py-1 text-xs text-slate-300">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-400" />
            <span className="truncate">{user.name || user.schoolNick || "Участник"}</span>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <>
      <div className="group relative hidden md:block">
        <button
          type="button"
          className={pillClass}
          aria-label={`Онлайн: ${users.length}`}
        >
          {dot}
          <span className="whitespace-nowrap">{users.length} онлайн</span>
        </button>

        <div className="pointer-events-none absolute right-0 top-full z-50 mt-2 hidden w-56 rounded-lg border border-slate-700 bg-slate-950/95 p-2 shadow-xl shadow-black/50 group-hover:block">
          {list}
        </div>
      </div>

      <details className="md:hidden w-full">
        <summary className={`${pillClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
          {dot}
          <span className="whitespace-nowrap">{users.length} онлайн</span>
        </summary>
        <div className="mt-2 w-full max-w-xs rounded-lg border border-slate-700 bg-slate-950/95 p-2 shadow-xl shadow-black/50">
          {list}
        </div>
      </details>
    </>
  )
}
