const attempts = new Map<string, number[]>()

const HOUR_MS = 60 * 60 * 1000
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const MAX_KEYS = 5000

/**
 * Простой in-memory rate limit. Ключи старше часа удаляются,
 * чтобы Map не рос бесконечно.
 */
export function checkRateLimit(
  key: string,
  maxAttempts = 3,
  windowMs = HOUR_MS,
): boolean {
  const now = Date.now()

  if (attempts.size > MAX_KEYS) {
    attempts.forEach((timestamps, storedKey) => {
      const recent = timestamps.filter((t) => now - t < HOUR_MS)
      if (recent.length === 0) attempts.delete(storedKey)
      else attempts.set(storedKey, recent)
    })
  }

  const timestamps = attempts.get(key) ?? []
  const recent = timestamps.filter((t) => now - t < windowMs)

  if (recent.length >= maxAttempts) {
    attempts.set(key, recent)
    return false
  }

  recent.push(now)
  attempts.set(key, recent)
  return true
}

type HeaderSource = Headers | Record<string, string | undefined> | null | undefined

function readHeader(headers: HeaderSource, name: string): string | undefined {
  if (!headers) return undefined

  const maybeHeaders = headers as Headers
  if (typeof maybeHeaders.get === "function") {
    return maybeHeaders.get(name) ?? undefined
  }

  const record = headers as Record<string, string | undefined>
  return record[name] ?? record[name.toLowerCase()] ?? record[name.toUpperCase()]
}

/**
 * Реальный IP клиента. nginx выставляет X-Real-IP; в X-Forwarded-For
 * последний адрес — тот, который добавил nginx, а не клиент.
 */
export function getClientIp(headers: HeaderSource): string {
  const realIp = readHeader(headers, "x-real-ip")
  if (realIp && realIp.trim()) return realIp.trim()

  const forwarded = readHeader(headers, "x-forwarded-for")
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts.length > 0) return parts[parts.length - 1]
  }

  return "unknown"
}

export { HOUR_MS, LOGIN_WINDOW_MS }
