export const SESSION_COOKIE = 'harbor_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie')

  if (header === null) {
    return null
  }

  for (const part of header.split(';')) {
    const separator = part.indexOf('=')

    if (separator === -1) {
      continue
    }

    const key = part.slice(0, separator).trim()

    if (key === name) {
      return decodeURIComponent(part.slice(separator + 1).trim())
    }
  }

  return null
}

export function createSessionCookie(
  value: string,
  requestUrl: URL,
  maxAge = SESSION_TTL_SECONDS,
): string {
  const secure = requestUrl.protocol === 'https:' ? '; Secure' : ''
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${String(maxAge)}${secure}`
}

export function clearSessionCookie(requestUrl: URL): string {
  const secure = requestUrl.protocol === 'https:' ? '; Secure' : ''
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
}
