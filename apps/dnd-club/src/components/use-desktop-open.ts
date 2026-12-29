"use client"

import { useEffect, useLayoutEffect, useState } from "react"

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect

/**
 * Панель раскрыта по умолчанию на десктопе (lg и шире) и свёрнута на телефоне.
 * Первый рендер совпадает с серверным (свёрнуто), поэтому нет расхождения гидратации;
 * на десктопе состояние переключается до первой отрисовки в браузере.
 */
export function useDesktopOpen() {
  const [open, setOpen] = useState(false)
  useIsomorphicLayoutEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) setOpen(true)
  }, [])
  return [open, setOpen] as const
}
