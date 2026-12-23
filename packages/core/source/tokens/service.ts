import type { AuditService } from '../audit/audit'
import { hashToken } from '../security/password'
import { HarborError } from '../shared/errors'
import { toBase64Url } from '../shared/helpers/encoding'

import type { CreatedToken, CreateTokenInput, McpToken, TokenRepository } from './tokens'

export class TokenService {
  private readonly _audit: AuditService
  private readonly _tokens: TokenRepository

  public constructor(tokens: TokenRepository, audit: AuditService) {
    this._tokens = tokens
    this._audit = audit
  }

  public async list(): Promise<McpToken[]> {
    return this._tokens.list()
  }

  public async create(input: CreateTokenInput, actor = 'dashboard'): Promise<CreatedToken> {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    const token = `harbor_${toBase64Url(bytes)}`
    const scopes = [...new Set(input.scopes)]
    const record: McpToken = {
      createdAt: new Date().toISOString(),
      id: crypto.randomUUID(),
      lastUsedAt: null,
      name: input.name,
      prefix: token.slice(0, 15),
      scopes,
    }
    await this._tokens.create({ ...record, tokenHash: await hashToken(token) })
    await this._audit.record({
      action: 'token.created',
      actor,
      detail: scopes.join(', '),
      summary: `Created token ${input.name}`,
    })
    return { record, token }
  }

  public async authenticate(token: string): Promise<McpToken | null> {
    if (!token.startsWith('harbor_')) {
      return null
    }

    const stored = await this._tokens.findByHash(await hashToken(token))

    if (stored === null) {
      return null
    }

    const now = new Date().toISOString()
    await this._tokens.touch(stored.id, now)
    return {
      createdAt: stored.createdAt,
      id: stored.id,
      lastUsedAt: now,
      name: stored.name,
      prefix: stored.prefix,
      scopes: stored.scopes,
    }
  }

  public async remove(id: string, actor = 'dashboard'): Promise<void> {
    const existing = await this._tokens.findById(id)

    if (existing === null) {
      throw new HarborError('not_found', 'Token not found.')
    }

    await this._tokens.remove(id)
    await this._audit.record({
      action: 'token.revoked',
      actor,
      summary: `Revoked token ${existing.name}`,
    })
  }
}
