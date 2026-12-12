import type { Metadata } from "next"
import { SessionProvider } from "next-auth/react"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import "./globals.css"
import Link from "next/link"
import SignOutButton from "@/components/signout-button"
import OnlineIndicator, { type OnlineUser } from "@/components/online-indicator"
import ClubNav from "club-nav"
import { Cpu } from "lucide-react"

export const metadata: Metadata = {
  title: "d21 Club",
  description: "Настольные ролевые игры",
  icons: "/favicon21.jpg",
}

const ONLINE_WINDOW_MS = 5 * 60 * 1000
const SEEN_THROTTLE_MS = 2 * 60 * 1000

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  const appVersion = process.env.APP_VERSION || "1.2.0"
  // Экзамен АиСД доступен только суперадмину.
  const canSeeExam = session?.user?.role === "sadmin"

  let onlineUsers: OnlineUser[] = []
  if (session?.user?.id) {
    const now = new Date()
    try {
      // Пишем отметку не чаще раза в 2 минуты, чтобы не дёргать БД на каждый запрос.
      await prisma.user.updateMany({
        where: {
          id: session.user.id,
          OR: [
            { lastSeenAt: null },
            { lastSeenAt: { lt: new Date(now.getTime() - SEEN_THROTTLE_MS) } },
          ],
        },
        data: { lastSeenAt: now },
      })
    } catch {}
    try {
      onlineUsers = await prisma.user.findMany({
        where: {
          role: { not: "pending" },
          lastSeenAt: { gte: new Date(now.getTime() - ONLINE_WINDOW_MS) },
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, schoolNick: true },
        take: 50,
      })
    } catch {}
  }

  const navActions = session?.user ? (
    <>
      <OnlineIndicator users={onlineUsers} />
      <Link href="/guide" className="text-sm text-slate-400 hover:text-white transition">Гайд</Link>
      {(session.user.role === "admin" || session.user.role === "sadmin") && (
        <Link href="/admin" className="text-sm text-slate-400 hover:text-white transition">Админ</Link>
      )}
      <Link href="/profile" className="text-sm text-slate-400 hover:text-white transition">Профиль</Link>
      <SignOutButton />
    </>
  ) : (
    <>
      <Link href="/guide" className="text-sm text-slate-400 hover:text-white transition">Гайд</Link>
      <Link href="/login" className="text-sm text-slate-400 hover:text-white transition">Войти</Link>
      <Link href="/register" className="bg-amber-600 hover:bg-amber-700 px-3 py-1.5 rounded-lg text-white text-sm transition">Регистрация</Link>
    </>
  )

  return (
    <html lang="ru">
      <body className="antialiased min-h-screen flex flex-col">
        <SessionProvider session={session}>
          <ClubNav
            active="d21"
            dndClubUrl={process.env.NEXT_PUBLIC_DND_CLUB_URL ?? "/"}
            activeHref="/"
            session={session}
            t21Url={process.env.NEXT_PUBLIC_T21_GAME_URL}
            examUrl={canSeeExam ? process.env.NEXT_PUBLIC_EXAM_CS_URL ?? "/exam/" : undefined}
            aiUrl={canSeeExam ? process.env.NEXT_PUBLIC_AI_CS_URL ?? "/ai/" : undefined}
            actions={navActions}
          />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-800/40 bg-slate-950/50">
            <div className="container mx-auto px-4 h-10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-600">
                <Cpu size={12} />
                <span className="text-[10px] font-mono tracking-[0.25em] uppercase">v{appVersion} — d21 network</span>
                <span className="text-[8px] text-slate-700 font-mono">system online</span>
              </div>
            </div>
          </footer>
        </SessionProvider>
      </body>
    </html>
  )
}
