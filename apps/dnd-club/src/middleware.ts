import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"
import { actionLogKey, SESSION_COOKIE_NAMES } from "@/lib/action-log-key"

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"])

async function readSessionToken(req: NextRequest, secret: string) {
  for (const cookieName of SESSION_COOKIE_NAMES) {
    try {
      const token = await getToken({ req, secret, cookieName })
      if (token?.id) return token
    } catch {
      // Пробуем другое имя cookie.
    }
  }
  return null
}

export async function middleware(req: NextRequest, event: NextFetchEvent) {
  if (MUTATING.has(req.method)) {
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
    if (secret) {
      try {
        const token = await readSessionToken(req, secret)
        if (token?.id) {
          const nextAction = req.headers.get("next-action") || ""
          const target = req.nextUrl.pathname + req.nextUrl.search
          const action = `${req.method}${nextAction ? ` [action:${nextAction.slice(0, 8)}]` : ""}`
          // Локальный адрес не зависит от внешнего DNS и прокси.
          const port = process.env.PORT || "3000"
          const url = `http://127.0.0.1:${port}/api/action-log`

          // waitUntil гарантирует, что запись дойдёт до завершения ответа в Edge runtime.
          event.waitUntil(
            fetch(url, {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "x-action-log-key": actionLogKey(secret),
              },
              body: JSON.stringify({
                userId: String(token.id),
                userName: String(token.name || token.schoolNick || token.email || ""),
                action: action.slice(0, 160),
                target: target.slice(0, 300),
              }),
            }).catch(() => {}),
          )
        }
      } catch {
        // Логирование не должно ломать основные действия.
      }
    }
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!api/action-log|api/visits|_next/static|_next/image|favicon.ico).*)"],
}
