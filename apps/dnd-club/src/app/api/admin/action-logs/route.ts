import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const PAGE_SIZE = 50

export async function GET(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "sadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const params = req.nextUrl.searchParams
  const q = (params.get("q") || "").trim().slice(0, 120)
  const userId = (params.get("userId") || "").trim().slice(0, 64)
  const page = Math.max(1, Number(params.get("page")) || 1)

  const where = {
    ...(userId ? { userId } : {}),
    ...(q
      ? {
          OR: [
            { userName: { contains: q, mode: "insensitive" as const } },
            { action: { contains: q, mode: "insensitive" as const } },
            { target: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  }

  const [total, rows, users] = await Promise.all([
    prisma.actionLog.count({ where }),
    prisma.actionLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        userId: true,
        userName: true,
        action: true,
        target: true,
        createdAt: true,
      },
    }),
    prisma.user.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, schoolNick: true, email: true },
    }),
  ])

  return NextResponse.json({
    rows: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    users,
  })
}
