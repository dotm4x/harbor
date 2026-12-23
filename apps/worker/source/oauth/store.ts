import type { TokenScope } from '@harbor/core'
import { TOKEN_SCOPES } from '@harbor/core'

import type {
  OAuthAuthorizationRecord,
  OAuthClientRecord,
  OAuthSessionRecord,
  OAuthTokenRecord,
} from './types'

interface ClientRow {
  client_id: string
  client_name: string
  client_secret_hash: string | null
  created_at: string
  logo_uri: string | null
  redirect_uris: string
  token_endpoint_auth_method: string
}

interface AuthorizationRow {
  client_id: string
  code_challenge: string
  code_consumed: number
  code_expires_at: string | null
  code_hash: string | null
  created_at: string
  decision: string | null
  expires_at: string
  id: string
  redirect_uri: string
  resource: string | null
  scopes: string
  state: string | null
}

interface SessionRow {
  client_id: string
  client_name: string
  created_at: string
  id: string
  last_used_at: string | null
  scopes: string
}

interface TokenRow {
  created_at: string
  expires_at: string
  kind: string
  session_id: string
  token_hash: string
}

export function parseScopes(value: string): TokenScope[] {
  const parsed: unknown = JSON.parse(value)

  if (!Array.isArray(parsed)) {
    return []
  }

  return parsed.filter(
    (scope): scope is TokenScope =>
      typeof scope === 'string' && (TOKEN_SCOPES as readonly string[]).includes(scope),
  )
}

function toClient(row: ClientRow): OAuthClientRecord {
  const parsed: unknown = JSON.parse(row.redirect_uris)
  const redirectUris = Array.isArray(parsed)
    ? parsed.filter((uri): uri is string => typeof uri === 'string')
    : []

  return {
    clientId: row.client_id,
    clientName: row.client_name,
    clientSecretHash: row.client_secret_hash,
    createdAt: row.created_at,
    logoUri: row.logo_uri,
    redirectUris,
    tokenEndpointAuthMethod: row.token_endpoint_auth_method,
  }
}

function toAuthorization(row: AuthorizationRow): OAuthAuthorizationRecord {
  let decision: 'approved' | 'denied' | null = null

  if (row.decision === 'approved' || row.decision === 'denied') {
    decision = row.decision
  }

  return {
    clientId: row.client_id,
    codeChallenge: row.code_challenge,
    codeConsumed: row.code_consumed === 1,
    codeExpiresAt: row.code_expires_at,
    codeHash: row.code_hash,
    createdAt: row.created_at,
    decision,
    expiresAt: row.expires_at,
    id: row.id,
    redirectUri: row.redirect_uri,
    resource: row.resource,
    scopes: parseScopes(row.scopes),
    state: row.state,
  }
}

function toSession(row: SessionRow): OAuthSessionRecord {
  return {
    clientId: row.client_id,
    clientName: row.client_name,
    createdAt: row.created_at,
    id: row.id,
    lastUsedAt: row.last_used_at,
    scopes: parseScopes(row.scopes),
  }
}

function toToken(row: TokenRow): OAuthTokenRecord {
  return {
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    kind: row.kind === 'refresh' ? 'refresh' : 'access',
    sessionId: row.session_id,
    tokenHash: row.token_hash,
  }
}

export class OAuthStore {
  private readonly _sql: SqlStorage

  public constructor(sql: SqlStorage) {
    this._sql = sql
  }

  public createClient(client: OAuthClientRecord): void {
    this._sql.exec(
      `INSERT INTO oauth_clients (
        client_id, client_name, redirect_uris, token_endpoint_auth_method, client_secret_hash,
        logo_uri, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      client.clientId,
      client.clientName,
      JSON.stringify(client.redirectUris),
      client.tokenEndpointAuthMethod,
      client.clientSecretHash,
      client.logoUri,
      client.createdAt,
    )
  }

  public findClient(clientId: string): OAuthClientRecord | null {
    const rows = this._sql
      .exec('SELECT * FROM oauth_clients WHERE client_id = ?', clientId)
      .toArray()

    if (rows.length === 0) {
      return null
    }

    return toClient(rows[0] as unknown as ClientRow)
  }

  public createAuthorization(request: OAuthAuthorizationRecord): void {
    this._sql.exec(
      `INSERT INTO oauth_authorizations (
        id, client_id, redirect_uri, scopes, state, code_challenge, resource,
        created_at, expires_at, decision, code_hash, code_expires_at, code_consumed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      request.id,
      request.clientId,
      request.redirectUri,
      JSON.stringify(request.scopes),
      request.state,
      request.codeChallenge,
      request.resource,
      request.createdAt,
      request.expiresAt,
      request.decision,
      request.codeHash,
      request.codeExpiresAt,
      request.codeConsumed ? 1 : 0,
    )
  }

  public findAuthorization(id: string): OAuthAuthorizationRecord | null {
    const rows = this._sql.exec('SELECT * FROM oauth_authorizations WHERE id = ?', id).toArray()

    if (rows.length === 0) {
      return null
    }

    return toAuthorization(rows[0] as unknown as AuthorizationRow)
  }

  public findAuthorizationByCodeHash(hash: string): OAuthAuthorizationRecord | null {
    const rows = this._sql
      .exec('SELECT * FROM oauth_authorizations WHERE code_hash = ?', hash)
      .toArray()

    if (rows.length === 0) {
      return null
    }

    return toAuthorization(rows[0] as unknown as AuthorizationRow)
  }

  public setAuthorizationDecision(
    id: string,
    decision: 'approved' | 'denied',
    scopes: TokenScope[],
    codeHash: string | null,
    codeExpiresAt: string | null,
  ): void {
    this._sql.exec(
      `UPDATE oauth_authorizations
       SET decision = ?, scopes = ?, code_hash = ?, code_expires_at = ?
       WHERE id = ?`,
      decision,
      JSON.stringify(scopes),
      codeHash,
      codeExpiresAt,
      id,
    )
  }

  public markCodeConsumed(id: string): void {
    this._sql.exec('UPDATE oauth_authorizations SET code_consumed = 1 WHERE id = ?', id)
  }

  public createSession(session: OAuthSessionRecord): void {
    this._sql.exec(
      `INSERT INTO oauth_sessions (id, client_id, client_name, scopes, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      session.id,
      session.clientId,
      session.clientName,
      JSON.stringify(session.scopes),
      session.createdAt,
      session.lastUsedAt,
    )
  }

  public findSession(id: string): OAuthSessionRecord | null {
    const rows = this._sql.exec('SELECT * FROM oauth_sessions WHERE id = ?', id).toArray()

    if (rows.length === 0) {
      return null
    }

    return toSession(rows[0] as unknown as SessionRow)
  }

  public listSessions(): OAuthSessionRecord[] {
    const rows = this._sql.exec('SELECT * FROM oauth_sessions ORDER BY created_at DESC').toArray()
    return rows.map((row) => toSession(row as unknown as SessionRow))
  }

  public touchSession(id: string, lastUsedAt: string): void {
    this._sql.exec('UPDATE oauth_sessions SET last_used_at = ? WHERE id = ?', lastUsedAt, id)
  }

  public deleteSession(id: string): void {
    this._sql.exec('DELETE FROM oauth_tokens WHERE session_id = ?', id)
    this._sql.exec('DELETE FROM oauth_sessions WHERE id = ?', id)
  }

  public createToken(token: OAuthTokenRecord): void {
    this._sql.exec(
      `INSERT INTO oauth_tokens (token_hash, session_id, kind, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      token.tokenHash,
      token.sessionId,
      token.kind,
      token.createdAt,
      token.expiresAt,
    )
  }

  public findToken(hash: string): OAuthTokenRecord | null {
    const rows = this._sql.exec('SELECT * FROM oauth_tokens WHERE token_hash = ?', hash).toArray()

    if (rows.length === 0) {
      return null
    }

    return toToken(rows[0] as unknown as TokenRow)
  }

  public deleteToken(hash: string): void {
    this._sql.exec('DELETE FROM oauth_tokens WHERE token_hash = ?', hash)
  }
}
