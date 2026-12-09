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

type Actor = { id: string; role: string; email: string }

function rankOf(role: string | null | undefined): number {
  return ROLE_RANK[role ?? ""] ?? 0
}

async function requireAdminActor(): Promise<Actor> {
  const session = await auth()
  const user = session?.user
  if (!user?.id || (user.role !== "admin" && user.role !== "sadmin")) {
    throw new Error("Нет доступа")
  }
  return { id: user.id, role: user.role, email: user.email }
}

async function getTarget(userId: string) {
  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, email: true },
  })
  if (!target) throw new Error("Пользователь не найден")
  return target
}

function assertCanManage(actor: Actor, target: { id: string; role: string; email: string }) {
  if (actor.id === target.id) {
    throw new Error("Нельзя управлять своим аккаунтом")
  }

  const actorRank = rankOf(actor.role)
  const targetRank = rankOf(target.role)
  if (targetRank > actorRank) {
    throw new Error("Нельзя управлять пользователем с более высокой ролью")
  }
  if (targetRank === actorRank && actor.role !== "sadmin") {
    throw new Error("Нельзя управлять пользователем с равной ролью")
  }
  if (target.email === process.env.ADMIN_EMAIL) {
    throw new Error("Главного администратора нельзя изменить")
  }
}

async function assertNotLastSadmin(target: { role: string }) {
  if (target.role !== "sadmin") return

  const count = await prisma.user.count({ where: { role: "sadmin" } })
  if (count <= 1) {
    throw new Error("Нельзя удалить или понизить последнего SAdmin")
  }
}

export async function approveUser(userId: string) {
  const actor = await requireAdminActor()
  const target = await getTarget(userId)
  assertCanManage(actor, target)
  if (target.role !== "pending") {
    throw new Error("Пользователь уже подтверждён")
  }

  await prisma.user.update({
    where: { id: userId },
    data: { role: "user" },
  })

  revalidatePath("/admin")
}

export async function deleteUser(userId: string) {
  const actor = await requireAdminActor()
  const target = await getTarget(userId)
  assertCanManage(actor, target)
  await assertNotLastSadmin(target)

  await prisma.user.delete({ where: { id: userId } })
  revalidatePath("/admin")
}

/**
 * Блокировка подтверждённого участника: возвращает его в pending.
 * Отдельный action, чтобы правило иерархии нельзя было обойти
 * прямым вызовом server action из браузера.
 */
export async function rejectUser(userId: string) {
  const actor = await requireAdminActor()
  const target = await getTarget(userId)
  assertCanManage(actor, target)

  if (target.role !== "user") {
    throw new Error("Заблокировать можно только подтверждённого участника")
  }

  await prisma.user.update({
    where: { id: userId },
    data: { role: "pending" },
  })
  revalidatePath("/admin")
}

export async function setUserRole(userId: string, role: "admin" | "user" | "sadmin") {
  const actor = await requireAdminActor()
  const target = await getTarget(userId)
  assertCanManage(actor, target)

  if (role === "sadmin" && actor.email !== process.env.ADMIN_EMAIL) {
    throw new Error("Только главный администратор может назначить SAdmin")
  }
  if (target.role === "sadmin" && role !== "sadmin") {
    await assertNotLastSadmin(target)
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

