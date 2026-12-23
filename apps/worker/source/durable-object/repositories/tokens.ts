import {
  type McpToken,
  type StoredToken,
  TOKEN_SCOPES,
  type TokenRepository,
  type TokenScope,
} from '@harbor/core'

interface TokenRow {
  created_at: string
  id: string
  last_used_at: string | null
  name: string
  prefix: string
  scopes: string
  token_hash: string
}

function parseScopes(value: string): TokenScope[] {
  const parsed: unknown = JSON.parse(value)

  if (!Array.isArray(parsed)) {
    return []
  }

  return parsed.filter(
    (scope): scope is TokenScope =>
      typeof scope === 'string' && (TOKEN_SCOPES as readonly string[]).includes(scope),
  )
}

function toRecord(row: TokenRow): McpToken {
  return {
    createdAt: row.created_at,
    id: row.id,
    lastUsedAt: row.last_used_at,
    name: row.name,
    prefix: row.prefix,
    scopes: parseScopes(row.scopes),
  }
}

function toStored(row: TokenRow): StoredToken {
  return { ...toRecord(row), tokenHash: row.token_hash }
}

export class SqlTokenRepository implements TokenRepository {
  private readonly _sql: SqlStorage

  public constructor(sql: SqlStorage) {
    this._sql = sql
  }

  public create(token: StoredToken): Promise<void> {
    this._sql.exec(
      `INSERT INTO mcp_tokens (id, name, prefix, token_hash, scopes, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      token.id,
      token.name,
      token.prefix,
      token.tokenHash,
      JSON.stringify(token.scopes),
      token.createdAt,
      token.lastUsedAt,
    )
    return Promise.resolve()
  }

  public findById(id: string): Promise<StoredToken | null> {
    const rows = this._sql.exec('SELECT * FROM mcp_tokens WHERE id = ?', id).toArray()
    return Promise.resolve(rows.length === 0 ? null : toStored(rows[0] as unknown as TokenRow))
  }

  public findByHash(hash: string): Promise<StoredToken | null> {
    const rows = this._sql.exec('SELECT * FROM mcp_tokens WHERE token_hash = ?', hash).toArray()
    return Promise.resolve(rows.length === 0 ? null : toStored(rows[0] as unknown as TokenRow))
  }

  public list(): Promise<McpToken[]> {
    const rows = this._sql.exec('SELECT * FROM mcp_tokens ORDER BY created_at DESC').toArray()
    return Promise.resolve(rows.map((row) => toRecord(row as unknown as TokenRow)))
  }

  public remove(id: string): Promise<void> {
    this._sql.exec('DELETE FROM mcp_tokens WHERE id = ?', id)
    return Promise.resolve()
  }

  public touch(id: string, lastUsedAt: string): Promise<void> {
    this._sql.exec('UPDATE mcp_tokens SET last_used_at = ? WHERE id = ?', lastUsedAt, id)
    return Promise.resolve()
  }
}
