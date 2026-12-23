import type { TokenScope } from '@harbor/core'

export interface OAuthClientRecord {
  clientId: string
  clientName: string
  clientSecretHash: string | null
  createdAt: string
  logoUri: string | null
  redirectUris: string[]
  tokenEndpointAuthMethod: string
}

export interface OAuthAuthorizationRecord {
  clientId: string
  codeChallenge: string
  codeConsumed: boolean
  codeExpiresAt: string | null
  codeHash: string | null
  createdAt: string
  decision: 'approved' | 'denied' | null
  expiresAt: string
  id: string
  redirectUri: string
  resource: string | null
  scopes: TokenScope[]
  state: string | null
}

export interface OAuthSessionRecord {
  clientId: string
  clientName: string
  createdAt: string
  id: string
  lastUsedAt: string | null
  scopes: TokenScope[]
}

export interface OAuthTokenRecord {
  createdAt: string
  expiresAt: string
  kind: 'access' | 'refresh'
  sessionId: string
  tokenHash: string
}

export interface OAuthConsentInfo {
  clientName: string
  logoUrl: string | null
  redirectHost: string
  scopes: TokenScope[]
}

export interface OAuthTokenResponse {
  access_token: string
  expires_in: number
  refresh_token: string
  scope: string
  token_type: 'Bearer'
}

export interface OAuthPrincipal {
  clientId: string
  clientName: string
  createdAt: string
  scopes: TokenScope[]
  sessionId: string
}

export class OAuthRequestError extends Error {
  public readonly code: string
  public readonly description: string
  public readonly status: number

  public constructor(code: string, description: string, status = 400) {
    super(description)
    this.name = 'OAuthRequestError'
    this.code = code
    this.description = description
    this.status = status
  }
}
