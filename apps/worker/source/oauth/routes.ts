import { TOKEN_SCOPES } from '@harbor/core'
import type { Hono } from 'hono'
import { z } from 'zod'

import { readJson, requireSession } from '../api/helpers'
import type { HarborServices } from '../services'

import { OAuthRequestError } from './types'

export interface OAuthRuntime {
  getServices(): Promise<HarborServices>
}

const corsHeaders = {
  'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-origin': '*',
}

const consentInputSchema = z.object({
  decision: z.enum(['approve', 'deny']),
  scopes: z.array(z.enum(TOKEN_SCOPES)).optional(),
})

function errorBody(error: OAuthRequestError): { error: string; error_description: string } {
  return { error: error.code, error_description: error.description }
}

function parseBasicAuth(header: string | undefined): {
  clientId: string | null
  clientSecret: string | null
} {
  if (!header?.startsWith('Basic ')) {
    return { clientId: null, clientSecret: null }
  }

  try {
    const decoded = atob(header.slice('Basic '.length).trim())
    const separator = decoded.indexOf(':')

    if (separator === -1) {
      return { clientId: null, clientSecret: null }
    }

    return {
      clientId: decodeURIComponent(decoded.slice(0, separator)),
      clientSecret: decodeURIComponent(decoded.slice(separator + 1)),
    }
  } catch {
    return { clientId: null, clientSecret: null }
  }
}

async function readTokenParams(request: Request): Promise<URLSearchParams> {
  const text = await request.text()
  const contentType = request.headers.get('content-type') ?? ''

  if (contentType.includes('application/json')) {
    try {
      const parsed: unknown = JSON.parse(text)
      const params = new URLSearchParams()

      if (typeof parsed === 'object' && parsed !== null) {
        for (const [key, value] of Object.entries(parsed)) {
          if (typeof value === 'string') {
            params.set(key, value)
          }
        }
      }

      return params
    } catch {
      return new URLSearchParams()
    }
  }

  return new URLSearchParams(text)
}

export function registerOAuthRoutes(app: Hono, runtime: OAuthRuntime): void {
  app.options('/.well-known/*', (c) => {
    for (const [key, value] of Object.entries(corsHeaders)) {
      c.header(key, value)
    }

    return c.body(null, 204)
  })

  app.options('/oauth/*', (c) => {
    for (const [key, value] of Object.entries(corsHeaders)) {
      c.header(key, value)
    }

    return c.body(null, 204)
  })

  app.get('/.well-known/oauth-protected-resource', (c) => {
    const origin = new URL(c.req.url).origin
    return c.json(
      {
        authorization_servers: [origin],
        bearer_methods_supported: ['header'],
        resource: `${origin}/mcp`,
        scopes_supported: [...TOKEN_SCOPES],
      },
      200,
      corsHeaders,
    )
  })

  app.get('/.well-known/oauth-protected-resource/mcp', (c) => {
    const origin = new URL(c.req.url).origin
    return c.json(
      {
        authorization_servers: [origin],
        bearer_methods_supported: ['header'],
        resource: `${origin}/mcp`,
        scopes_supported: [...TOKEN_SCOPES],
      },
      200,
      corsHeaders,
    )
  })

  app.get('/.well-known/oauth-authorization-server', (c) => {
    const origin = new URL(c.req.url).origin
    return c.json(
      {
        authorization_endpoint: `${origin}/oauth/authorize`,
        code_challenge_methods_supported: ['S256'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        issuer: origin,
        registration_endpoint: `${origin}/oauth/register`,
        response_types_supported: ['code'],
        scopes_supported: [...TOKEN_SCOPES],
        token_endpoint: `${origin}/oauth/token`,
        token_endpoint_auth_methods_supported: [
          'none',
          'client_secret_post',
          'client_secret_basic',
        ],
      },
      200,
      corsHeaders,
    )
  })

  app.get('/.well-known/openid-configuration', (c) => {
    const origin = new URL(c.req.url).origin
    return c.json(
      {
        authorization_endpoint: `${origin}/oauth/authorize`,
        code_challenge_methods_supported: ['S256'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        issuer: origin,
        registration_endpoint: `${origin}/oauth/register`,
        response_types_supported: ['code'],
        scopes_supported: [...TOKEN_SCOPES],
        token_endpoint: `${origin}/oauth/token`,
        token_endpoint_auth_methods_supported: [
          'none',
          'client_secret_post',
          'client_secret_basic',
        ],
      },
      200,
      corsHeaders,
    )
  })

  app.post('/oauth/register', async (c) => {
    const services = await runtime.getServices()

    try {
      let raw: unknown

      try {
        raw = await c.req.json()
      } catch {
        throw new OAuthRequestError('invalid_client_metadata', 'Request body must be JSON.')
      }

      const response = await services.oauth.registerClient(raw, new Date())
      return c.json(response, 201, corsHeaders)
    } catch (error) {
      if (error instanceof OAuthRequestError) {
        return c.json(errorBody(error), error.status as 400, corsHeaders)
      }

      throw error
    }
  })

  app.get('/oauth/authorize', async (c) => {
    const services = await runtime.getServices()
    const origin = new URL(c.req.url).origin

    try {
      const id = services.oauth.createAuthorizationRequest(
        new URL(c.req.url).searchParams,
        origin,
        new Date(),
      )
      return c.redirect(`${origin}/consent?id=${encodeURIComponent(id)}`, 302)
    } catch (error) {
      if (error instanceof OAuthRequestError) {
        return c.text(error.description, error.status as 400)
      }

      throw error
    }
  })

  app.post('/oauth/token', async (c) => {
    const services = await runtime.getServices()
    const params = await readTokenParams(c.req.raw)
    const basic = parseBasicAuth(c.req.header('authorization'))

    try {
      const response = await services.oauth.exchangeToken(params, basic, new Date())
      return c.json(response, 200, corsHeaders)
    } catch (error) {
      if (error instanceof OAuthRequestError) {
        return c.json(errorBody(error), error.status as 400, corsHeaders)
      }

      throw error
    }
  })

  app.get('/api/oauth/consent/:id', async (c) => {
    const services = await runtime.getServices()

    try {
      const info = services.oauth.getConsent(c.req.param('id'), new Date())
      return c.json(info)
    } catch (error) {
      if (error instanceof OAuthRequestError) {
        return c.json(errorBody(error), error.status as 400)
      }

      throw error
    }
  })

  app.post('/api/oauth/consent/:id', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    const input = await readJson(c.req.raw, consentInputSchema)

    try {
      const redirectUrl = await services.oauth.decideAuthorization(
        c.req.param('id'),
        input.decision === 'approve' ? 'approved' : 'denied',
        input.decision === 'approve' ? (input.scopes ?? null) : null,
        new Date(),
      )
      return c.json({ redirectUrl })
    } catch (error) {
      if (error instanceof OAuthRequestError) {
        return c.json(errorBody(error), error.status as 400)
      }

      throw error
    }
  })

  app.get('/api/oauth/sessions', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    return c.json({ sessions: services.oauth.listSessions() })
  })

  app.delete('/api/oauth/sessions/:id', async (c) => {
    const services = await runtime.getServices()
    await requireSession(c.req.raw, services)
    services.oauth.revokeSession(c.req.param('id'))
    return c.json({ ok: true })
  })
}
