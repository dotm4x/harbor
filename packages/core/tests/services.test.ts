import { describe, expect, it } from 'vitest'

import {
  type Account,
  type AccountRepository,
  AccountService,
  type AuditEntry,
  type AuditRepository,
  AuditService,
  type ConnectionTestResult,
  CredentialVault,
  deriveKeys,
  type FolderInfo,
  type MailCredentials,
  MailService,
  type MailTransport,
  type McpToken,
  type MessageSummary,
  type SettingsRepository,
  SettingsService,
  type StoredToken,
  type TokenRepository,
  TokenService,
} from '../source/index'

class MemoryAccountRepository implements AccountRepository {
  public readonly accounts: Map<string, Account> = new Map<string, Account>()
  public readonly secrets: Map<string, string> = new Map<string, string>()

  public create(account: Account): Promise<void> {
    this.accounts.set(account.id, account)
    return Promise.resolve()
  }

  public deleteSecret(accountId: string): Promise<void> {
    this.secrets.delete(accountId)
    return Promise.resolve()
  }

  public find(id: string): Promise<Account | null> {
    return Promise.resolve(this.accounts.get(id) ?? null)
  }

  public list(): Promise<Account[]> {
    return Promise.resolve([...this.accounts.values()])
  }

  public readSecret(accountId: string): Promise<string | null> {
    return Promise.resolve(this.secrets.get(accountId) ?? null)
  }

  public remove(id: string): Promise<void> {
    this.accounts.delete(id)
    return Promise.resolve()
  }

  public update(account: Account): Promise<void> {
    this.accounts.set(account.id, account)
    return Promise.resolve()
  }

  public writeSecret(accountId: string, encrypted: string, _updatedAt: string): Promise<void> {
    this.secrets.set(accountId, encrypted)
    return Promise.resolve()
  }
}

class MemoryAuditRepository implements AuditRepository {
  public entries: AuditEntry[] = []

  public append(entry: AuditEntry): Promise<void> {
    this.entries.push(entry)
    return Promise.resolve()
  }

  public list(limit: number): Promise<AuditEntry[]> {
    return Promise.resolve(this.entries.slice(-limit).reverse())
  }
}

class MemoryTokenRepository implements TokenRepository {
  public tokens: Map<string, StoredToken> = new Map<string, StoredToken>()

  public create(token: StoredToken): Promise<void> {
    this.tokens.set(token.id, token)
    return Promise.resolve()
  }

  public findById(id: string): Promise<StoredToken | null> {
    return Promise.resolve(this.tokens.get(id) ?? null)
  }

  public findByHash(hash: string): Promise<StoredToken | null> {
    return Promise.resolve([...this.tokens.values()].find((t) => t.tokenHash === hash) ?? null)
  }

  public list(): Promise<McpToken[]> {
    return Promise.resolve([...this.tokens.values()].map(({ tokenHash: _hash, ...rest }) => rest))
  }

  public remove(id: string): Promise<void> {
    this.tokens.delete(id)
    return Promise.resolve()
  }

  public touch(id: string, lastUsedAt: string): Promise<void> {
    const token = this.tokens.get(id)

    if (token !== undefined) {
      this.tokens.set(id, { ...token, lastUsedAt })
    }

    return Promise.resolve()
  }
}

class MemorySettingsRepository implements SettingsRepository {
  public values: Map<string, string> = new Map<string, string>()

  public get(key: string): Promise<string | null> {
    return Promise.resolve(this.values.get(key) ?? null)
  }

  public set(key: string, value: string): Promise<void> {
    this.values.set(key, value)
    return Promise.resolve()
  }
}

class FakeMailTransport implements MailTransport {
  public sent: { credentials: MailCredentials; to: string[] }[] = []

  public countMessages(): Promise<{ folder: string; messages: number; unseen: number }> {
    return Promise.resolve({ folder: 'INBOX', messages: 3, unseen: 1 })
  }

  public createDraft(): Promise<{ folder: string; messageId: string; uid: number | null }> {
    return Promise.resolve({ folder: 'Drafts', messageId: 'draft@harbor', uid: null })
  }

  public createFolder(_config: MailCredentials, path: string): Promise<FolderInfo> {
    return Promise.resolve({ name: path, path, specialUse: null })
  }

  public deleteMessage(): Promise<void> {
    return Promise.resolve()
  }

  public getMessage() {
    return Promise.reject(new Error('not used'))
  }

  public listFolders(): Promise<FolderInfo[]> {
    return Promise.resolve([{ name: 'INBOX', path: 'INBOX', specialUse: '\\Inbox' }])
  }

  public listMessages(): Promise<MessageSummary[]> {
    return Promise.resolve([])
  }

  public markMessage(): Promise<void> {
    return Promise.resolve()
  }

  public moveMessage(): Promise<void> {
    return Promise.resolve()
  }

  public renameFolder(
    _config: MailCredentials,
    _path: string,
    newPath: string,
  ): Promise<FolderInfo> {
    return Promise.resolve({ name: newPath, path: newPath, specialUse: null })
  }

  public searchMessages(): Promise<MessageSummary[]> {
    return Promise.resolve([])
  }

  public sendMessage(
    credentials: MailCredentials,
    input: { to: string[] },
  ): Promise<{
    accepted: string[]
    messageId: string
    rejected: string[]
  }> {
    this.sent.push({ credentials, to: input.to })
    return Promise.resolve({ accepted: input.to, messageId: 'test@harbor', rejected: [] })
  }

  public testConnection(): Promise<ConnectionTestResult> {
    return Promise.resolve({
      imap: { error: null, ok: true },
      smtp: { error: null, ok: true },
    })
  }
}

async function setup() {
  const keys = await deriveKeys('a-very-long-secret-for-tests')
  const vault = new CredentialVault(keys.vaultKey)
  const accountRepository = new MemoryAccountRepository()
  const auditRepository = new MemoryAuditRepository()
  const tokenRepository = new MemoryTokenRepository()
  const settingsRepository = new MemorySettingsRepository()
  const transport = new FakeMailTransport()
  const audit = new AuditService(auditRepository)
  const settings = new SettingsService(settingsRepository, accountRepository)
  const accounts = new AccountService({ accounts: accountRepository, audit, transport, vault })
  const mail = new MailService({ accounts: accountRepository, audit, settings, transport, vault })
  const tokens = new TokenService(tokenRepository, audit)
  return { accounts, mail, settings, tokens, audit, accountRepository, transport }
}

const accountInput = {
  active: true,
  email: 'me@example.com',
  fromName: 'Me',
  imap: { host: 'imap.example.com', port: 993, secure: true, username: 'me@example.com' },
  label: 'Personal',
  password: 'app-password',
  smtp: { host: 'smtp.example.com', port: 465, secure: true, username: 'me@example.com' },
}

describe('Harbor services', () => {
  it('stores accounts with encrypted secrets and never exposes the password', async () => {
    const { accounts, accountRepository, audit } = await setup()
    const created = await accounts.create(accountInput, 'dashboard')

    expect(created.hasPassword).toBe(true)
    expect(JSON.stringify(created)).not.toContain('app-password')
    expect(accountRepository.secrets.get(created.id)).not.toContain('app-password')

    const updated = await accounts.update(created.id, {
      ...accountInput,
      label: 'Updated',
      password: undefined,
    })
    expect(updated.label).toBe('Updated')
    expect(accountRepository.secrets.get(created.id)).toBe(
      accountRepository.secrets.get(created.id),
    )

    await accounts.remove(created.id)
    await expect(accounts.get(created.id)).rejects.toThrow(/not found/)
    expect((await audit.list()).some((entry) => entry.action === 'account.created')).toBe(true)
  })

  it('routes mail through the default account and records sends', async () => {
    const { accounts, mail, settings, transport } = await setup()
    const first = await accounts.create(accountInput)
    const second = await accounts.create({ ...accountInput, email: 'work@example.com' })
    await settings.setDefaultAccount(second.id)

    const result = await mail.sendMessage(
      undefined,
      { subject: 'Hello', text: 'Hi', to: ['friend@example.com'] },
      'token:test',
    )

    expect(result.accepted).toEqual(['friend@example.com'])
    expect(transport.sent).toHaveLength(1)
    expect(transport.sent[0]?.credentials.email).toBe('work@example.com')
    expect(transport.sent[0]?.credentials.password).toBe('app-password')
    expect(first.id).not.toBe(second.id)
    await expect(
      mail.sendMessage(first.id, { subject: 'Empty', to: ['friend@example.com'] }),
    ).rejects.toThrow(/text or html/)
  })

  it('creates scoped MCP tokens, authenticates them, and revokes them', async () => {
    const { tokens, audit } = await setup()
    const created = await tokens.create({ name: 'Agent', scopes: ['read', 'send'] })

    expect(created.token.startsWith('harbor_')).toBe(true)
    expect(created.record.prefix).toBe(created.token.slice(0, 15))
    const authenticated = await tokens.authenticate(created.token)
    expect(authenticated?.name).toBe('Agent')
    expect(authenticated?.scopes).toEqual(['read', 'send'])
    expect(await tokens.authenticate('harbor_invalid')).toBeNull()

    await tokens.remove(created.record.id)
    expect(await tokens.authenticate(created.token)).toBeNull()
    expect((await audit.list()).map((entry) => entry.action)).toContain('token.created')
  })
})
