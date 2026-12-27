import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const COOKIE = "d21_vid"
const YEAR = 60 * 60 * 24 * 365

function utcDay() {
  return new Date().toISOString().slice(0, 10)
}

export async function POST(req: NextRequest) {
  try {
    let visitorId = req.cookies.get(COOKIE)?.value
    const isNew = !visitorId
    if (!visitorId) visitorId = randomUUID()

    const day = utcDay()
    await prisma.siteVisit.upsert({
      where: { visitorId_day: { visitorId, day } },
      update: {},
      create: { visitorId, day },
    })

    const res = NextResponse.json({ ok: true })
    if (isNew) {
      res.cookies.set(COOKIE, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: YEAR,
      })
    }
    return res
  } catch {
    // Таблица может ещё не существовать до db push — не ломаем страницу.
    return NextResponse.json({ ok: false })
  }
}
