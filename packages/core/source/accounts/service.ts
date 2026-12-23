import type { AuditService } from '../audit/audit'
import type { MailTransport } from '../mail/interfaces/mail-transport'
import type { ConnectionTestResult } from '../mail/types'
import type { CredentialVault } from '../security/vault'
import { HarborError } from '../shared/errors'

import { resolveCredentials } from './credentials'
import type { AccountRepository } from './repository'
import type { CreateAccountInput, TestConnectionInput, UpdateAccountInput } from './schemas'
import type { Account, AccountView } from './types'

export interface AccountServiceDependencies {
  accounts: AccountRepository
  audit: AuditService
  transport: MailTransport
  vault: CredentialVault
}

export class AccountService {
  private readonly _accounts: AccountRepository
  private readonly _audit: AuditService
  private readonly _transport: MailTransport
  private readonly _vault: CredentialVault

  public constructor(dependencies: AccountServiceDependencies) {
    this._accounts = dependencies.accounts
    this._audit = dependencies.audit
    this._transport = dependencies.transport
    this._vault = dependencies.vault
  }

  public async list(): Promise<AccountView[]> {
    const accounts = await this._accounts.list()
    return Promise.all(accounts.map((account) => this._toView(account)))
  }

  public async get(id: string): Promise<AccountView> {
    const account = await this._require(id)
    return this._toView(account)
  }

  public async create(input: CreateAccountInput, actor = 'dashboard'): Promise<AccountView> {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const account: Account = {
      active: input.active,
      createdAt: now,
      email: input.email,
      fromName: input.fromName,
      id,
      imap: input.imap,
      label: input.label,
      smtp: input.smtp,
      updatedAt: now,
    }
    const encrypted = await this._vault.encrypt(input.password, id)
    await this._accounts.create(account)
    await this._accounts.writeSecret(id, encrypted, now)
    await this._audit.record({
      accountId: id,
      action: 'account.created',
      actor,
      summary: `Added ${account.email}`,
    })
    return this._toView(account)
  }

  public async update(
    id: string,
    input: UpdateAccountInput,
    actor = 'dashboard',
  ): Promise<AccountView> {
    const existing = await this._require(id)
    const now = new Date().toISOString()
    const account: Account = {
      ...existing,
      active: input.active,
      email: input.email,
      fromName: input.fromName,
      imap: input.imap,
      label: input.label,
      smtp: input.smtp,
      updatedAt: now,
    }
    await this._accounts.update(account)

    if (input.password !== undefined && input.password.length > 0) {
      const encrypted = await this._vault.encrypt(input.password, id)
      await this._accounts.writeSecret(id, encrypted, now)
    }

    await this._audit.record({
      accountId: id,
      action: 'account.updated',
      actor,
      summary: `Updated ${account.email}`,
    })
    return this._toView(account)
  }

  public async remove(id: string, actor = 'dashboard'): Promise<void> {
    const account = await this._require(id)
    await this._accounts.remove(id)
    await this._accounts.deleteSecret(id)
    await this._audit.record({
      accountId: id,
      action: 'account.removed',
      actor,
      summary: `Removed ${account.email}`,
    })
  }

  public async testConnection(input: TestConnectionInput): Promise<ConnectionTestResult> {
    const storedPassword = await this._resolveTestPassword(input)

    if (storedPassword === null) {
      throw new HarborError('validation', 'Enter a password to test the connection.')
    }

    return this._transport.testConnection({
      email: input.email,
      fromName: '',
      imap: input.imap,
      password: storedPassword,
      smtp: input.smtp,
    })
  }

  public credentials(id: string): Promise<Awaited<ReturnType<typeof resolveCredentials>>> {
    return this._require(id).then((account) =>
      resolveCredentials(account, this._accounts, this._vault),
    )
  }

  private async _resolveTestPassword(input: TestConnectionInput): Promise<string | null> {
    if (input.password !== undefined && input.password.length > 0) {
      return input.password
    }

    if (input.accountId === undefined) {
      return null
    }

    const account = await this._require(input.accountId)
    const encrypted = await this._accounts.readSecret(account.id)

    if (encrypted === null) {
      return null
    }

    return this._vault.decrypt(encrypted, account.id)
  }

  private async _require(id: string): Promise<Account> {
    const account = await this._accounts.find(id)

    if (account === null) {
      throw new HarborError('not_found', 'Mailbox not found.')
    }

    return account
  }

  private async _toView(account: Account): Promise<AccountView> {
    const secret = await this._accounts.readSecret(account.id)
    return { ...account, hasPassword: secret !== null }
  }
}
