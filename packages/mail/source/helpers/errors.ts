interface MailErrorDetails {
  authenticationFailed?: boolean
  code?: unknown
  response?: unknown
  responseCode?: unknown
  responseStatus?: unknown
  responseText?: unknown
  serverResponseCode?: unknown
}

function joinUnique(parts: string[]): string {
  const unique: string[] = []

  for (const part of parts) {
    const trimmed = part.trim()

    if (trimmed.length > 0 && !unique.includes(trimmed)) {
      unique.push(trimmed)
    }
  }

  return unique.join(' — ')
}

export function describeMailError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error)
  }

  const details = error as Error & MailErrorDetails
  const parts: string[] = [details.message.length > 0 ? details.message : details.name]

  if (typeof details.responseText === 'string' && details.responseText.length > 0) {
    const status = typeof details.responseStatus === 'string' ? details.responseStatus : ''
    parts.push(`${status} ${details.responseText}`.trim())
  } else if (typeof details.response === 'string' && details.response.length > 0) {
    parts.push(details.response)
  }

  if (typeof details.serverResponseCode === 'string' && details.serverResponseCode.length > 0) {
    parts.push(details.serverResponseCode)
  }

  if (
    typeof details.code === 'string' &&
    details.code.length > 0 &&
    details.code !== 'MissingTag'
  ) {
    parts.push(details.code)
  }

  const base = parts[0] ?? ''

  return joinUnique(
    parts.filter((part, index) => {
      if (index === 0) {
        return true
      }

      return !base.includes(part) && !part.includes(base)
    }),
  )
}

export function isAuthenticationError(message: string): boolean {
  return /auth|credential|invalid login|535\b|5\.7\.8|AUTHENTICATIONFAILED/i.test(message)
}
