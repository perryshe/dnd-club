"use client"

import { useEffect } from "react"

export default function VisitTracker() {
  useEffect(() => {
    fetch("/api/visits", { method: "POST", keepalive: true }).catch(() => {})
  }, [])

  return null
}
