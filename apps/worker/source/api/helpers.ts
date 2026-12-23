import type { McpToken } from '@harbor/core'
import { HarborError } from '@harbor/core'
import type { z } from 'zod'

import { readCookie, SESSION_COOKIE } from '../auth/session-cookie'
import type { HarborServices } from '../services'

export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown

  try {
    raw = await request.json()
  } catch {
    throw new HarborError('validation', 'Request body must be valid JSON.')
  }

  const parsed = schema.safeParse(raw)

  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new HarborError('validation', issue?.message ?? 'Invalid request body.')
  }

  return parsed.data
}

export async function requireSession(request: Request, services: HarborServices): Promise<void> {
  const token = readCookie(request, SESSION_COOKIE)

  if (token === null || !(await services.session.verify(token, new Date()))) {
    throw new HarborError('auth', 'Authentication required.')
  }
}

export async function authenticateBearer(
  request: Request,
  services: HarborServices,
): Promise<McpToken | null> {
  const header = request.headers.get('authorization')

  if (!header?.startsWith('Bearer ')) {
    return null
  }

  const token = header.slice('Bearer '.length).trim()

  if (token.length === 0) {
    return null
  }

  const apiToken = await services.tokens.authenticate(token)

  if (apiToken !== null) {
    return apiToken
  }

  return services.oauth.authenticateAccessToken(token, new Date())
}
