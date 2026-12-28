/** Проверка доступа к виду стола героя: открыт всем вошедшим зарегистрированным пользователям. */

type SessionUserLike = {
  id?: string | null
  name?: string | null
  email?: string | null
  schoolNick?: string | null
  role?: string | null
} | null | undefined

/** Неавторизованные пользователи не имеют сессии: pending не могут войти в систему. */
export function isTestUser(user: SessionUserLike): boolean {
  return Boolean(user?.id)
}

/** Вид стола героя доступен всем зарегистрированным пользователям. */
export function canOpenTablePlay(user: SessionUserLike): boolean {
  return isTestUser(user)
}
