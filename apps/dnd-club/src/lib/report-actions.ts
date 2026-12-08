"use server"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"

async function requireRegistered() {
  const session = await auth()
  if (!session?.user?.id || session.user.role === "pending") {
    throw new Error("Только для подтверждённых участников")
  }
  return session
}

async function requireAdmin() {
  const session = await auth()
  if (session?.user?.role !== "admin" && session?.user?.role !== "sadmin") {
    throw new Error("Только для администратора")
  }
  return session
}

function parseXp(raw: FormDataEntryValue | null): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(100000, Math.floor(n)))
}

/** Игрок отправляет отчёт о прошедшей сессии. Опыт начислит админ при одобрении. */
export async function createSessionReport(campaignSlug: string, formData: FormData) {
  const session = await requireRegistered()

  const campaign = await prisma.campaign.findUnique({ where: { slug: campaignSlug } })
  if (!campaign) throw new Error("Кампания не найдена")

  const isAdmin = session.user.role === "admin" || session.user.role === "sadmin"
  const isAuthor = session.user.id === campaign.createdById
  if (campaign.kind === "oneshot" && campaign.status !== "approved" && !isAdmin && !isAuthor) {
    throw new Error("Вылазка ещё не одобрена")
  }

  const characterId = String(formData.get("characterId") || "")
  if (!characterId) throw new Error("Выберите персонажа")

  const character = await prisma.character.findUnique({ where: { id: characterId } })
  if (!character) throw new Error("Персонаж не найден")
  if (character.campaignId !== campaign.id) throw new Error("Персонаж из другой кампании")
  if (!isAdmin && character.userId !== session.user.id) throw new Error("Нет доступа")

  const gameSessionId = String(formData.get("gameSessionId") || "")
  if (!gameSessionId) throw new Error("Выберите сессию")

  const gameSession = await prisma.status.findUnique({ where: { id: gameSessionId } })
  if (!gameSession || gameSession.campaignId !== campaign.id) throw new Error("Сессия не найдена")
  if (gameSession.status !== "done") throw new Error("Отчёт можно добавить только к проведённой сессии")

  const already = await prisma.sessionReport.findFirst({
    where: { gameSessionId, characterId: character.id },
    select: { id: true },
  })
  if (already) throw new Error("Отчёт к этой сессии уже добавлен")

  const title = String(formData.get("title") || "").trim()
  if (title.length < 2) throw new Error("Название слишком короткое")
  if (title.length > 120) throw new Error("Название слишком длинное")

  const content = String(formData.get("content") || "").trim().slice(0, 8000)

  await prisma.sessionReport.create({
    data: {
      campaignId: campaign.id,
      characterId: character.id,
      authorId: session.user.id,
      title,
      content,
      sessionDate: gameSession.date,
      gameSessionId: gameSession.id,
      status: "pending",
    },
  })

  revalidatePath(`/${campaign.slug}`)
  revalidatePath("/admin")
}

/** Админ одобряет отчёт и начисляет опыт (значение можно изменить). */
export async function approveSessionReport(reportId: string, formData: FormData) {
  const session = await requireAdmin()
  const xp = parseXp(formData.get("xp"))

  const report = await prisma.sessionReport.findUnique({
    where: { id: reportId },
    include: { campaign: true, character: true },
  })
  if (!report) throw new Error("Отчёт не найден")
  if (report.status === "approved") throw new Error("Отчёт уже одобрен")

  await prisma.$transaction(async (tx) => {
    await tx.sessionReport.update({
      where: { id: report.id },
      data: {
        status: "approved",
        xpAwarded: xp,
        reviewedById: session.user.id,
        reviewedAt: new Date(),
      },
    })

    if (xp > 0) {
      await tx.character.update({
        where: { id: report.characterId },
        data: { experiencePoints: { increment: xp } },
      })
      await tx.xpEvent.create({
        data: {
          characterId: report.characterId,
          amount: xp,
          reason: report.title,
          reportId: report.id,
          createdById: session.user.id,
        },
      })
    }
  })

  revalidatePath(`/${report.campaign.slug}`)
  revalidatePath(`/${report.campaign.slug}/characters/${report.characterId}`)
  revalidatePath("/admin")
}

export async function rejectSessionReport(reportId: string) {
  const session = await requireAdmin()
  const report = await prisma.sessionReport.findUnique({
    where: { id: reportId },
    include: { campaign: true },
  })
  if (!report) throw new Error("Отчёт не найден")
  if (report.status === "approved") throw new Error("Одобренный отчёт нельзя отклонить")

  await prisma.sessionReport.update({
    where: { id: report.id },
    data: {
      status: "rejected",
      reviewedById: session.user.id,
      reviewedAt: new Date(),
    },
  })

  revalidatePath(`/${report.campaign.slug}`)
  revalidatePath("/admin")
}

export async function deleteSessionReport(reportId: string) {
  const session = await requireAdmin()
  const report = await prisma.sessionReport.findUnique({
    where: { id: reportId },
    include: { campaign: true, xpEvent: true },
  })
  if (!report) throw new Error("Отчёт не найден")

  const isSAdmin = session.user.role === "sadmin"
  if (report.status === "approved" && !isSAdmin) {
    throw new Error("Одобренный отчёт может удалить только суперадмин")
  }

  await prisma.$transaction(async (tx) => {
    // Если отчёт был одобрен и за него начислялся опыт — откатываем.
    if (report.status === "approved" && report.xpAwarded > 0) {
      await tx.character.update({
        where: { id: report.characterId },
        data: { experiencePoints: { decrement: report.xpAwarded } },
      })
      await tx.xpEvent.deleteMany({ where: { reportId: report.id } })
    }
    await tx.sessionReport.delete({ where: { id: report.id } })
  })

  revalidatePath(`/${report.campaign.slug}`)
  revalidatePath(`/${report.campaign.slug}/characters/${report.characterId}`)
  revalidatePath("/admin")
}
