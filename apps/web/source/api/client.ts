import type {
  AccountView,
  ConnectionTestResult,
  CreateAccountInput,
  CreatedToken,
  CreateTokenInput,
  DetectedMailConfig,
  McpToken,
  Settings,
  SettingsUpdateInput,
  TestConnectionInput,
  TokenScope,
  UpdateAccountInput,
} from '@harbor/core'

export interface AccountsResponse {
  accounts: AccountView[]
  defaultAccountId: string | null
}

export interface TokensResponse {
  tokens: McpToken[]
}

export interface SessionResponse {
  authenticated: boolean
}

export interface OAuthConsentInfo {
  clientName: string
  logoUrl: string | null
  redirectHost: string
  scopes: TokenScope[]
}

export interface OAuthSession {
  clientId: string
  clientName: string
  createdAt: string
  id: string
  lastUsedAt: string | null
  scopes: TokenScope[]
}

export interface OAuthSessionsResponse {
  sessions: OAuthSession[]
}

interface ErrorResponse {
  error?: {
    code?: string
    message?: string
  }
}

export class ApiError extends Error {
  public readonly code: string
  public readonly status: number

  public constructor(message: string, status: number, code = 'error') {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)

  if (init.body !== undefined && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  let response: Response

  try {
    response = await fetch(path, { credentials: 'same-origin', ...init, headers })
  } catch {
    throw new ApiError('The Harbor server could not be reached.', 0, 'network')
  }

  if (!response.ok) {
    let message = `Request failed (${String(response.status)}).`
    let code = 'error'

    try {
      const body = (await response.json()) as ErrorResponse

      if (body.error?.message !== undefined) {
        message = body.error.message
      }

      if (body.error?.code !== undefined) {
        code = body.error.code
      }
    } catch {
      // Keep the generic message when the response has no JSON body.
    }

    throw new ApiError(message, response.status, code)
  }

  return (await response.json()) as T
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function getSession(): Promise<SessionResponse> {
  return request<SessionResponse>('/api/session')
}

export function login(password: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/api/auth/login', {
    body: JSON.stringify({ password }),
    method: 'POST',
  })
}

export function logout(): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
}

export function listAccounts(): Promise<AccountsResponse> {
  return request<AccountsResponse>('/api/accounts')
}

export function detectMailSettings(email: string): Promise<{ config: DetectedMailConfig | null }> {
  return request<{ config: DetectedMailConfig | null }>('/api/mail/detect', {
    body: JSON.stringify({ email }),
    method: 'POST',
  })
}

export function createAccount(input: CreateAccountInput): Promise<{ account: AccountView }> {
  return request<{ account: AccountView }>('/api/accounts', {
    body: JSON.stringify(input),
    method: 'POST',
  })
}

export function updateAccount(
  id: string,
  input: UpdateAccountInput,
): Promise<{ account: AccountView }> {
  return request<{ account: AccountView }>(`/api/accounts/${encodeURIComponent(id)}`, {
    body: JSON.stringify(input),
    method: 'PUT',
  })
}

export function deleteAccount(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export function testConnection(
  input: TestConnectionInput,
): Promise<{ result: ConnectionTestResult }> {
  return request<{ result: ConnectionTestResult }>('/api/accounts/test', {
    body: JSON.stringify(input),
    method: 'POST',
  })
}

export function getSettings(): Promise<{ settings: Settings }> {
  return request<{ settings: Settings }>('/api/settings')
}

export function updateSettings(input: SettingsUpdateInput): Promise<{ settings: Settings }> {
  return request<{ settings: Settings }>('/api/settings', {
    body: JSON.stringify(input),
    method: 'PUT',
  })
}

export function setDefaultAccount(
  defaultAccountId: string | null,
): Promise<{ settings: Settings }> {
  return updateSettings({ defaultAccountId })
}

export function listTokens(): Promise<TokensResponse> {
  return request<TokensResponse>('/api/tokens')
}

export function createToken(input: CreateTokenInput): Promise<CreatedToken> {
  return request<CreatedToken>('/api/tokens', {
    body: JSON.stringify(input),
    method: 'POST',
  })
}

export function revokeToken(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/api/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function getOAuthConsent(id: string): Promise<OAuthConsentInfo> {
  return request<OAuthConsentInfo>(`/api/oauth/consent/${encodeURIComponent(id)}`)
}

export function decideOAuthConsent(
  id: string,
  decision: 'approve' | 'deny',
  scopes?: TokenScope[],
): Promise<{ redirectUrl: string }> {
  return request<{ redirectUrl: string }>(`/api/oauth/consent/${encodeURIComponent(id)}`, {
    body: JSON.stringify({ decision, ...(scopes === undefined ? {} : { scopes }) }),
    method: 'POST',
  })
}

export function listOAuthSessions(): Promise<OAuthSessionsResponse> {
  return request<OAuthSessionsResponse>('/api/oauth/sessions')
}

export function revokeOAuthSession(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/api/oauth/sessions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
