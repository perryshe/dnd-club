"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"

const ROLE_RANK: Record<string, number> = {
  pending: 0,
  user: 1,
  admin: 2,
  sadmin: 3,
}

export async function approveUser(userId: string) {
  const session = await auth()
  if (!session?.user?.role || (session.user.role !== "admin" && session.user.role !== "sadmin")) {
    throw new Error("Нет доступа")
  }

  await prisma.user.update({
    where: { id: userId },
    data: { role: "user" },
  })

  revalidatePath("/admin")
}

export async function deleteUser(userId: string) {
  const session = await auth()
  if (!session?.user?.role || (session.user.role !== "admin" && session.user.role !== "sadmin")) {
    throw new Error("Нет доступа")
  }

  await prisma.user.delete({ where: { id: userId } })
  revalidatePath("/admin")
}

export async function setUserRole(userId: string, role: "admin" | "user" | "sadmin") {
  const session = await auth()
  if (!session?.user?.role || (session.user.role !== "admin" && session.user.role !== "sadmin")) {
    throw new Error("Нет доступа")
  }
  if (session.user.id === userId) {
    throw new Error("Нельзя изменить свою роль")
  }
  if (role === "sadmin" && session.user.email !== process.env.ADMIN_EMAIL) {
    throw new Error("Только главный администратор может назначить SAdmin")
  }

  await prisma.user.update({
    where: { id: userId },
    data: { role },
  })
  revalidatePath("/admin")
}

/**
 * Сброс пароля нижестоящему пользователю.
 * SAdmin может менять пароль админам, участникам и ожидающим;
 * админ — только участникам и ожидающим.
 */
export async function resetUserPassword(userId: string, formData: FormData) {
  const session = await auth()
  const actorRole = session?.user?.role
  if (!session?.user?.id || (actorRole !== "admin" && actorRole !== "sadmin")) {
    throw new Error("Нет доступа")
  }
  if (session.user.id === userId) {
    throw new Error("Свой пароль меняйте в профиле")
  }

  const newPass = String(formData.get("password") || "")
  if (newPass.length < 6) {
    throw new Error("Пароль должен быть не менее 6 символов")
  }
  if (newPass.length > 128) {
    throw new Error("Пароль слишком длинный")
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  })
  if (!target) throw new Error("Пользователь не найден")

  const actorRank = ROLE_RANK[actorRole] ?? 0
  const targetRank = ROLE_RANK[target.role] ?? 0
  if (targetRank >= actorRank) {
    throw new Error("Можно менять пароль только нижестоящим")
  }

  const hashed = await bcrypt.hash(newPass, 10)
  await prisma.user.update({ where: { id: target.id }, data: { password: hashed } })
  revalidatePath("/admin")
}

