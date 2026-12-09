import { createHmac } from "crypto"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const PLACEHOLDER_SECRET = "change-me-to-a-random-secret"
const MIN_SECRET_LENGTH = 16
const TOKEN_TTL_SECONDS = 60 * 60

function getSecret(): string | null {
  const candidates = [process.env.T21_AUTH_SECRET, process.env.NEXTAUTH_SECRET]
  for (const candidate of candidates) {
    if (
      candidate &&
      candidate !== PLACEHOLDER_SECRET &&
      candidate.length >= MIN_SECRET_LENGTH
    ) {
      return candidate
    }
  }
  return null
}

function base64url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url")
}

function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  })
}

/**
 * Выдаёт короткоживущий HMAC-токен для входа в t21.
 * Токен подписывается секретом T21_AUTH_SECRET (или NEXTAUTH_SECRET)
 * и содержит школьный ник, который t21 использует как логин.
 */
export async function GET() {
  const secret = getSecret()
  if (!secret) {
    return noStore({ error: "T21 SSO не настроен" }, 503)
  }

  const session = await auth()
  const user = session?.user
  if (!user?.id) {
    return noStore({ error: "Не авторизован" }, 401)
  }
  if (user.role === "pending") {
    return noStore({ error: "Аккаунт ещё не подтверждён" }, 403)
  }

  const login = (user.schoolNick || user.name || user.email || "").trim()
  if (!login) {
    return noStore({ error: "Нет ника для t21" }, 400)
  }

  const now = Math.floor(Date.now() / 1000)
  const payload = base64url(
    JSON.stringify({
      sub: user.id,
      login,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    }),
  )
  const signature = createHmac("sha256", secret).update(payload).digest("base64url")

  return noStore({
    token: `${payload}.${signature}`,
    login,
    expiresAt: (now + TOKEN_TTL_SECONDS) * 1000,
  })
}
