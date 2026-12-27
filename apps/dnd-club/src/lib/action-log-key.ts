/** Общий ключ для внутреннего вызова /api/action-log из middleware (Edge + Node). */
export function actionLogKey(secret: string): string {
  const bytes = new TextEncoder().encode("d21-action-log:" + secret)
  let h = 2166136261
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

/** Имена cookie сессии NextAuth v5 (зависит от http/https на входе). */
export const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
] as const
