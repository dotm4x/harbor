import type { Account } from './types'

export interface AccountRepository {
  create(account: Account): Promise<void>
  deleteSecret(accountId: string): Promise<void>
  find(id: string): Promise<Account | null>
  list(): Promise<Account[]>
  readSecret(accountId: string): Promise<string | null>
  remove(id: string): Promise<void>
  update(account: Account): Promise<void>
  writeSecret(accountId: string, encrypted: string, updatedAt: string): Promise<void>
}
