import type { McpToken, TokenScope } from '@harbor/core'
import { formatClientName, hashToken, toBase64Url, TOKEN_SCOPES } from '@harbor/core'

import { type OAuthStore } from './store'
import {
  type OAuthAuthorizationRecord,
  type OAuthClientRecord,
  type OAuthConsentInfo,
  OAuthRequestError,
  type OAuthSessionRecord,
  type OAuthTokenResponse,
} from './types'

const authorizationTtlMs = 10 * 60 * 1000
const codeTtlMs = 5 * 60 * 1000
const accessTokenTtlSeconds = 60 * 60
const refreshTokenTtlMs = 30 * 24 * 60 * 60 * 1000
const pkcePattern = /^[A-Za-z0-9\-._~]{43,128}$/

function randomId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return `${prefix}_${toBase64Url(bytes)}`
}

function isScope(value: string): value is TokenScope {
  return (TOKEN_SCOPES as readonly string[]).includes(value)
}

function parseRequestedScopes(value: string | null): TokenScope[] {
  if (value === null || value.trim().length === 0) {
    return ['read']
  }

  const scopes = [...new Set(value.split(/\s+/).filter((entry) => entry.length > 0))]

  if (scopes.length === 0) {
    return ['read']
  }

  if (!scopes.every(isScope)) {
    throw new OAuthRequestError('invalid_scope', 'One or more requested scopes are not supported.')
  }

  return scopes
}

function isAllowedHttpUri(value: string): boolean {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]'))
    )
  } catch {
    return false
  }
}

function isAllowedRedirectUri(value: string): boolean {
  return isAllowedHttpUri(value)
}

function asRecord(value: unknown): { [key: string]: unknown } {
  return typeof value === 'object' && value !== null ? (value as { [key: string]: unknown }) : {}
}

function buildRedirectUrl(
  redirectUri: string,
  state: string | null,
  params: { code?: string; error?: string },
): string {
  const url = new URL(redirectUri)

  if (params.code !== undefined) {
    url.searchParams.set('code', params.code)
  }

  if (params.error !== undefined) {
    url.searchParams.set('error', params.error)
  }

  if (state !== null) {
    url.searchParams.set('state', state)
  }

  return url.toString()
}

async function verifyPkce(verifier: string, challenge: string): Promise<boolean> {
  if (!pkcePattern.test(verifier)) {
    return false
  }

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return toBase64Url(new Uint8Array(digest)) === challenge
}

export class OAuthService {
  private readonly _store: OAuthStore

  public constructor(store: OAuthStore) {
    this._store = store
  }

  public async registerClient(input: unknown, now: Date): Promise<{ [key: string]: unknown }> {
    const record = asRecord(input)
    const rawRedirects = record.redirect_uris

    if (!Array.isArray(rawRedirects) || rawRedirects.length === 0) {
      throw new OAuthRequestError('invalid_client_metadata', 'redirect_uris is required.')
    }

    const redirectUris = rawRedirects.filter(
      (uri): uri is string => typeof uri === 'string' && isAllowedRedirectUri(uri),
    )

    if (redirectUris.length !== rawRedirects.length || redirectUris.length > 10) {
      throw new OAuthRequestError(
        'invalid_client_metadata',
        'redirect_uris must be HTTPS or localhost URLs.',
      )
    }

    const rawName = record.client_name
    const clientName =
      typeof rawName === 'string' && rawName.trim().length > 0
        ? formatClientName(rawName.trim().slice(0, 120))
        : 'MCP client'
    const rawLogo = record.logo_uri
    const logoUri = typeof rawLogo === 'string' && isAllowedHttpUri(rawLogo) ? rawLogo : null
    const rawMethod = record.token_endpoint_auth_method
    const method = typeof rawMethod === 'string' ? rawMethod : 'none'

    if (!['none', 'client_secret_post', 'client_secret_basic'].includes(method)) {
      throw new OAuthRequestError(
        'invalid_client_metadata',
        'Unsupported token_endpoint_auth_method.',
      )
    }

    const clientId = randomId('harbor_client')
    const clientSecret = method === 'none' ? null : randomId('harbor_secret')
    const createdAt = now.toISOString()
    const client: OAuthClientRecord = {
      clientId,
      clientName,
      clientSecretHash: clientSecret === null ? null : await hashToken(clientSecret),
      createdAt,
      logoUri,
      redirectUris,
      tokenEndpointAuthMethod: method,
    }
    this._store.createClient(client)

    return {
      client_id: clientId,
      client_name: clientName,
      client_id_issued_at: Math.floor(now.getTime() / 1000),
      grant_types: ['authorization_code', 'refresh_token'],
      redirect_uris: redirectUris,
      response_types: ['code'],
      token_endpoint_auth_method: method,
      ...(clientSecret === null
        ? {}
        : { client_secret: clientSecret, client_secret_expires_at: 0 }),
    }
  }

  public createAuthorizationRequest(params: URLSearchParams, origin: string, now: Date): string {
    const responseType = params.get('response_type')
    const clientId = params.get('client_id')
    const redirectUri = params.get('redirect_uri')
    const codeChallenge = params.get('code_challenge')
    const codeChallengeMethod = params.get('code_challenge_method')
    const state = params.get('state')
    const resource = params.get('resource')

    if (responseType !== 'code') {
      throw new OAuthRequestError('unsupported_response_type', 'response_type must be code.')
    }

    if (clientId === null) {
      throw new OAuthRequestError('invalid_request', 'client_id is required.')
    }

    const client = this._store.findClient(clientId)

    if (client === null) {
      throw new OAuthRequestError('invalid_client', 'Unknown client_id.', 401)
    }

    if (redirectUri === null || !client.redirectUris.includes(redirectUri)) {
      throw new OAuthRequestError('invalid_request', 'redirect_uri is not registered.')
    }

    if (codeChallenge === null || codeChallengeMethod !== 'S256') {
      throw new OAuthRequestError('invalid_request', 'PKCE with S256 is required.')
    }

    if (resource !== null && resource.replace(/\/$/, '') !== `${origin}/mcp`) {
      throw new OAuthRequestError('invalid_target', 'resource does not match this MCP server.')
    }

    const scopes = parseRequestedScopes(params.get('scope'))
    const createdAt = now.toISOString()
    const request: OAuthAuthorizationRecord = {
      clientId,
      codeChallenge,
      codeConsumed: false,
      codeExpiresAt: null,
      codeHash: null,
      createdAt,
      decision: null,
      expiresAt: new Date(now.getTime() + authorizationTtlMs).toISOString(),
      id: randomId('harbor_auth'),
      redirectUri,
      resource: resource === null ? null : `${origin}/mcp`,
      scopes,
      state: state === null ? null : state.slice(0, 1000),
    }
    this._store.createAuthorization(request)
    return request.id
  }

  public getConsent(id: string, now: Date): OAuthConsentInfo {
    const request = this._requirePending(id, now)
    const client = this._store.findClient(request.clientId)

    if (client === null) {
      throw new OAuthRequestError('invalid_client', 'Unknown client_id.', 400)
    }

    return {
      clientName: formatClientName(client.clientName),
      logoUrl: client.logoUri,
      redirectHost: new URL(request.redirectUri).host,
      scopes: request.scopes,
    }
  }

  public decideAuthorization(
    id: string,
    decision: 'approved' | 'denied',
    approvedScopes: TokenScope[] | null,
    now: Date,
  ): Promise<string> {
    const request = this._requirePending(id, now)

    if (decision === 'denied') {
      this._store.setAuthorizationDecision(id, 'denied', request.scopes, null, null)
      return Promise.resolve(
        buildRedirectUrl(request.redirectUri, request.state, { error: 'access_denied' }),
      )
    }

    if (approvedScopes?.some((scope) => !request.scopes.includes(scope))) {
      throw new OAuthRequestError(
        'invalid_scope',
        'Approved scopes must match the requested scopes.',
      )
    }

    const scopes =
      approvedScopes === null
        ? request.scopes
        : request.scopes.filter((scope) => approvedScopes.includes(scope))

    if (scopes.length === 0) {
      throw new OAuthRequestError('invalid_scope', 'Approve at least one of the requested scopes.')
    }

    const code = randomId('harbor_code')
    const codeExpiresAt = new Date(now.getTime() + codeTtlMs).toISOString()
    return hashToken(code).then((codeHash) => {
      this._store.setAuthorizationDecision(id, 'approved', scopes, codeHash, codeExpiresAt)
      return buildRedirectUrl(request.redirectUri, request.state, { code })
    })
  }

  public async exchangeToken(
    params: URLSearchParams,
    credentials: { clientId: string | null; clientSecret: string | null },
    now: Date,
  ): Promise<OAuthTokenResponse> {
    const grantType = params.get('grant_type')
    const clientId = params.get('client_id') ?? credentials.clientId

    if (clientId === null) {
      throw new OAuthRequestError('invalid_client', 'client_id is required.', 401)
    }

    const client = this._store.findClient(clientId)

    if (client === null) {
      throw new OAuthRequestError('invalid_client', 'Unknown client_id.', 401)
    }

    if (client.clientSecretHash !== null) {
      const secret = params.get('client_secret') ?? credentials.clientSecret

      if (secret === null || (await hashToken(secret)) !== client.clientSecretHash) {
        throw new OAuthRequestError('invalid_client', 'Invalid client credentials.', 401)
      }
    }

    if (grantType === 'authorization_code') {
      return this._exchangeAuthorizationCode(client, params, now)
    }

    if (grantType === 'refresh_token') {
      return this._exchangeRefreshToken(client, params, now)
    }

    throw new OAuthRequestError('unsupported_grant_type', 'Unsupported grant_type.')
  }

  public async authenticateAccessToken(token: string, now: Date): Promise<McpToken | null> {
    const record = this._store.findToken(await hashToken(token))

    if (record === null) {
      return null
    }

    if (record.kind !== 'access' || Date.parse(record.expiresAt) <= now.getTime()) {
      return null
    }

    const session = this._store.findSession(record.sessionId)

    if (session === null) {
      return null
    }

    const lastUsedAt = now.toISOString()
    this._store.touchSession(session.id, lastUsedAt)

    return {
      createdAt: session.createdAt,
      id: session.id,
      lastUsedAt,
      name: formatClientName(session.clientName),
      prefix: 'oauth',
      scopes: session.scopes,
    }
  }

  public listSessions(): OAuthSessionRecord[] {
    return this._store.listSessions().map((session) => ({
      ...session,
      clientName: formatClientName(session.clientName),
    }))
  }

  public revokeSession(id: string): void {
    this._store.deleteSession(id)
  }

  private async _exchangeAuthorizationCode(
    client: OAuthClientRecord,
    params: URLSearchParams,
    now: Date,
  ): Promise<OAuthTokenResponse> {
    const code = params.get('code')
    const redirectUri = params.get('redirect_uri')
    const verifier = params.get('code_verifier')

    if (code === null || redirectUri === null || verifier === null) {
      throw new OAuthRequestError(
        'invalid_request',
        'code, redirect_uri, and code_verifier are required.',
      )
    }

    const request = this._store.findAuthorizationByCodeHash(await hashToken(code))

    if (request === null) {
      throw new OAuthRequestError('invalid_grant', 'Invalid or expired authorization code.')
    }

    if (
      request.decision !== 'approved' ||
      request.codeConsumed ||
      request.clientId !== client.clientId ||
      request.redirectUri !== redirectUri ||
      request.codeExpiresAt === null ||
      Date.parse(request.codeExpiresAt) <= now.getTime()
    ) {
      throw new OAuthRequestError('invalid_grant', 'Invalid or expired authorization code.')
    }

    if (!(await verifyPkce(verifier, request.codeChallenge))) {
      throw new OAuthRequestError('invalid_grant', 'PKCE verification failed.')
    }

    this._store.markCodeConsumed(request.id)
    const createdAt = now.toISOString()
    const session: OAuthSessionRecord = {
      clientId: client.clientId,
      clientName: formatClientName(client.clientName),
      createdAt,
      id: randomId('harbor_session'),
      lastUsedAt: null,
      scopes: request.scopes,
    }
    this._store.createSession(session)
    return this._issueTokens(session, now)
  }

  private async _exchangeRefreshToken(
    client: OAuthClientRecord,
    params: URLSearchParams,
    now: Date,
  ): Promise<OAuthTokenResponse> {
    const refreshToken = params.get('refresh_token')

    if (refreshToken === null) {
      throw new OAuthRequestError('invalid_request', 'refresh_token is required.')
    }

    const record = this._store.findToken(await hashToken(refreshToken))

    if (record === null) {
      throw new OAuthRequestError('invalid_grant', 'Invalid or expired refresh token.')
    }

    if (record.kind !== 'refresh' || Date.parse(record.expiresAt) <= now.getTime()) {
      throw new OAuthRequestError('invalid_grant', 'Invalid or expired refresh token.')
    }

    const session = this._store.findSession(record.sessionId)

    if (session === null || session.clientId !== client.clientId) {
      throw new OAuthRequestError('invalid_grant', 'Invalid or expired refresh token.')
    }

    this._store.deleteToken(record.tokenHash)
    return this._issueTokens(session, now)
  }

  private async _issueTokens(session: OAuthSessionRecord, now: Date): Promise<OAuthTokenResponse> {
    const accessToken = randomId('harbor_oauth')
    const refreshToken = randomId('harbor_refresh')
    this._store.createToken({
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + accessTokenTtlSeconds * 1000).toISOString(),
      kind: 'access',
      sessionId: session.id,
      tokenHash: await hashToken(accessToken),
    })
    this._store.createToken({
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + refreshTokenTtlMs).toISOString(),
      kind: 'refresh',
      sessionId: session.id,
      tokenHash: await hashToken(refreshToken),
    })
    return {
      access_token: accessToken,
      expires_in: accessTokenTtlSeconds,
      refresh_token: refreshToken,
      scope: session.scopes.join(' '),
      token_type: 'Bearer',
    }
  }

  private _requirePending(id: string, now: Date): OAuthAuthorizationRecord {
    const request = this._store.findAuthorization(id)

    if (request === null) {
      throw new OAuthRequestError('invalid_request', 'Authorization request expired or invalid.')
    }

    if (request.decision !== null || Date.parse(request.expiresAt) <= now.getTime()) {
      throw new OAuthRequestError('invalid_request', 'Authorization request expired or invalid.')
    }

    return request
  }
}
