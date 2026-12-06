type Props = {
  title: string
  children: React.ReactNode
  className?: string
  defaultOpen?: boolean
}

/** Сворачиваемая карточка на нативном <details>: работает без клиентского JS. */
export default function CollapsibleCard({
  title,
  children,
  className = "",
  defaultOpen = false,
}: Props) {
  return (
    <details open={defaultOpen} className={className + " group"}>
      <summary className="flex items-center justify-between cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg font-bold text-amber-400">{title}</h2>
        <span className="text-slate-500 transition-transform duration-200 group-open:rotate-180" aria-hidden="true">
          ▼
        </span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  )
}
