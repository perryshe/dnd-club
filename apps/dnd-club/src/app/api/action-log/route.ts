import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { actionLogKey } from "@/lib/action-log-key"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret || req.headers.get("x-action-log-key") !== actionLogKey(secret)) {
    return NextResponse.json({ ok: false }, { status: 403 })
  }

  try {
    const body = (await req.json()) as {
      userId?: string
      userName?: string
      action?: string
      target?: string
    }
    if (!body.userId) return NextResponse.json({ ok: false }, { status: 400 })

    await prisma.actionLog.create({
      data: {
        userId: body.userId.slice(0, 64),
        userName: (body.userName || "").slice(0, 120),
        action: (body.action || "").slice(0, 160),
        target: (body.target || "").slice(0, 300),
      },
    })
    return NextResponse.json({ ok: true })
  } catch {
    // Логирование не должно ломать основные действия.
    return NextResponse.json({ ok: false })
  }
}
