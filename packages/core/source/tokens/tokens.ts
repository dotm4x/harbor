import { z } from 'zod'

export const TOKEN_SCOPES = ['read', 'send', 'draft', 'organize', 'delete'] as const

export type TokenScope = (typeof TOKEN_SCOPES)[number]

export interface McpToken {
  createdAt: string
  id: string
  lastUsedAt: string | null
  name: string
  prefix: string
  scopes: TokenScope[]
}

export interface StoredToken extends McpToken {
  tokenHash: string
}

export interface CreatedToken {
  record: McpToken
  token: string
}

export interface TokenRepository {
  create(token: StoredToken): Promise<void>
  findById(id: string): Promise<StoredToken | null>
  findByHash(hash: string): Promise<StoredToken | null>
  list(): Promise<McpToken[]>
  remove(id: string): Promise<void>
  touch(id: string, lastUsedAt: string): Promise<void>
}

export const createTokenInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(TOKEN_SCOPES)).min(1),
})

export type CreateTokenInput = z.infer<typeof createTokenInputSchema>
