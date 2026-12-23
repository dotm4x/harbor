import {
  createAccountInputSchema,
  createTokenInputSchema,
  detectMailConfig,
  detectMailInputSchema,
  HarborError,
  testConnectionInputSchema,
  updateAccountInputSchema,
} from '@harbor/core'
import { Hono } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { z } from 'zod'

import {
  clearSessionCookie,
  createSessionCookie,
  readCookie,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from '../auth/session-cookie'
import { handleMcpRequest } from '../mcp/handler'
import { registerOAuthRoutes } from '../oauth/routes'
import type { HarborServices } from '../services'

import { readJson, requireSession } from './helpers'

export interface ApiRuntime {
  getServices(): Promise<HarborServices>
}

const settingsInputSchema = z.object({
  defaultAccountId: z.string().min(1).nullable().optional(),
  defaultFolder: z.string().trim().min(1).max(255).optional(),
  defaultLimit: z.number().int().min(1).max(100).optional(),
})

const loginInputSchema = z.object({
  password: z.string().min(1).max(1024),
})

export function createApiApp(runtime: ApiRuntime): Hono {
  const app = new Hono()

  app.onError((error, c) => {
    if (error instanceof HarborError) {
      return c.json(
        { error: { code: error.code, message: error.message } },
        error.status as ContentfulStatusCode,
      )
    }

    console.error(error)
    return c.json({ error: { code: 'internal', message: 'Unexpected error.' } }, 500)
  })

  app.use('/api/*', async (c, next) => {
    const method = c.req.method

    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      const origin = c.req.header('origin')
      const requestUrl = new URL(c.req.url)

      if (origin === undefined || origin !== requestUrl.origin) {
        throw new HarborError('forbidden', 'Cross-origin request rejected.')
      }
    }

    await next()
  })

  app.get('/api/health', (c) => c.json({ ok: true }))

  app.get('/api/session', async (c) => {
    const services = await runtime.getServices()
    const token = readCookie(c.req.raw, SESSION_COOKIE)
    const authenticated = token !== null && (await services.session.verify(token, new Date()))
    return c.json({ authenticated })
  })

  app.post('/api/auth/login', async (c) => {
    const services = await runtime.getServices()
    const now = new Date()
    const throttle = services.loginThrottle.check(now)

    if (!throttle.allowed) {
      throw new HarborError(
        'rate_limited',
        `Too many attempts. Try again in ${String(throttle.retryAfterSeconds)} seconds.`,
      )
    }

    const input = await readJson(c.req.raw, loginInputSchema)
    const valid = await services.verifyPassword(input.password)

    if (!valid) {
      services.loginThrottle.recordFailure(now)
      await services.audit.record({
        action: 'auth.login_failed',
        actor: 'dashboard',
        summary: 'Failed dashboard login',
      })
      throw new HarborError('auth', 'Invalid password.')
    }

    services.loginThrottle.reset()
    const token = await services.session.create(now, SESSION_TTL_SECONDS)
    await services.audit.record({
      action: 'auth.login',
      actor: 'dashboard',
      summary: 'Signed in to the dashboard',
    })
    c.header('Set-Cookie', createSessionCookie(token, new URL(c.req.url)))
    return c.json({ ok: true })
  })

  app.post('/api/auth/logout', (c) => {
    c.header('Set-Cookie', clearSessionCookie(new URL(c.req.url)))
    return c.json({ ok: true })
  })

  app.post('/api/mail/detect', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, detectMailInputSchema)
    const config = await detectMailConfig(input.email)
    return c.json({ config })
  })

  app.get('/api/accounts', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const [accounts, settings] = await Promise.all([
      services.accounts.list(),
      services.settings.get(),
    ])
    return c.json({ accounts, defaultAccountId: settings.defaultAccountId })
  })

  app.post('/api/accounts', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, createAccountInputSchema)
    const account = await services.accounts.create(input)
    return c.json({ account }, 201)
  })

  app.post('/api/accounts/test', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, testConnectionInputSchema)
    const result = await services.accounts.testConnection(input)
    return c.json({ result })
  })

  app.put('/api/accounts/:id', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, updateAccountInputSchema)
    const account = await services.accounts.update(c.req.param('id'), input)
    return c.json({ account })
  })

  app.delete('/api/accounts/:id', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const id = c.req.param('id')
    await services.accounts.remove(id)
    const settings = await services.settings.get()

    if (settings.defaultAccountId === id) {
      await services.settings.setDefaultAccount(null)
    }

    return c.json({ ok: true })
  })

  app.get('/api/settings', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    return c.json({ settings: await services.settings.get() })
  })

  app.put('/api/settings', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, settingsInputSchema)
    const settings = await services.settings.update(input)
    return c.json({ settings })
  })

  app.get('/api/tokens', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    return c.json({ tokens: await services.tokens.list() })
  })

  app.post('/api/tokens', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, createTokenInputSchema)
    const created = await services.tokens.create(input)
    return c.json(created, 201)
  })

  app.delete('/api/tokens/:id', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    await services.tokens.remove(c.req.param('id'))
    return c.json({ ok: true })
  })

  registerOAuthRoutes(app, runtime)

  app.all('/mcp', async (c) => {
    const services = await runtime.getServices()
    return handleMcpRequest(c.req.raw, services)
  })

  return app
}
