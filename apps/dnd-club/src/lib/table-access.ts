/** Проверка доступа к тестовому виду стола для героя. */

export const TEST_LOGIN = "test"

type SessionUserLike = {
  id?: string | null
  name?: string | null
  email?: string | null
  schoolNick?: string | null
  role?: string | null
} | null | undefined

/** В БД нет отдельной роли «test»: доступ по логину/нику/имени `test`. */
export function isTestUser(user: SessionUserLike): boolean {
  if (!user) return false
  const names = [user.schoolNick, user.name, user.email]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim().toLowerCase())
  return names.includes(TEST_LOGIN)
}

/** Вид стола героя открыт пользователю `test` и мастеру для проверки. */
export function canOpenTablePlay(user: SessionUserLike): boolean {
  return isTestUser(user) || user?.role === "sadmin"
}
