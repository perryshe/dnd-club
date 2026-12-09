import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { compare } from "bcryptjs"
import { prisma } from "./prisma"
import { checkRateLimit, getClientIp, LOGIN_WINDOW_MS } from "./rate-limit"

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        schoolNick: { label: "Школьный ник", type: "text" },
        password: { label: "Пароль", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.schoolNick || !credentials?.password) return null

        const ip = getClientIp(request?.headers)
        if (!checkRateLimit(`login:${ip}`, 20, LOGIN_WINDOW_MS)) return null

        const nick = credentials.schoolNick as string
        let user = await prisma.user.findFirst({ where: { schoolNick: nick } })
        if (!user) user = await prisma.user.findUnique({ where: { email: nick } })

        if (!user) return null
        if (user.role === "pending") return null

        const valid = await compare(credentials.password as string, user.password)
        if (!valid) return null

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          schoolNick: user.schoolNick,
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.schoolNick = user.schoolNick
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.schoolNick = token.schoolNick
      }
      return session
    },
  },
})
