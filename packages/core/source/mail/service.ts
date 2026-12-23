import { resolveCredentials } from '../accounts/credentials'
import type { AccountRepository } from '../accounts/repository'
import type { Account } from '../accounts/types'
import { type AuditService } from '../audit/audit'
import { type CredentialVault } from '../security/vault'
import type { SettingsService } from '../settings/service'
import { HarborError } from '../shared/errors'

import type { MailTransport } from './interfaces/mail-transport'
import type {
  FolderInfo,
  GetMessageQuery,
  MailboxCount,
  MailCredentials,
  MessageDetail,
  MessageSummary,
  SendMessageInput,
  SendResult,
} from './types'

export interface MailServiceDependencies {
  accounts: AccountRepository
  audit: AuditService
  settings: SettingsService
  transport: MailTransport
  vault: CredentialVault
}

const maxLimit = 100

interface ResolvedAccount {
  account: Account
  credentials: MailCredentials
}

export class MailService {
  private readonly _accounts: AccountRepository
  private readonly _audit: AuditService
  private readonly _settings: SettingsService
  private readonly _transport: MailTransport
  private readonly _vault: CredentialVault

  public constructor(dependencies: MailServiceDependencies) {
    this._accounts = dependencies.accounts
    this._audit = dependencies.audit
    this._settings = dependencies.settings
    this._transport = dependencies.transport
    this._vault = dependencies.vault
  }

  public async countMessages(accountId?: string, folder?: string): Promise<MailboxCount> {
    const resolved = await this._resolve(accountId)
    return this._transport.countMessages(resolved.credentials, {
      ...(folder === undefined ? {} : { folder }),
    })
  }

  public async listFolders(accountId?: string): Promise<FolderInfo[]> {
    const resolved = await this._resolve(accountId)
    return this._transport.listFolders(resolved.credentials)
  }

  public async listMessages(
    accountId: string | undefined,
    query: { folder?: string; limit?: number },
  ): Promise<MessageSummary[]> {
    const [resolved, settings] = await Promise.all([this._resolve(accountId), this._settings.get()])
    return this._transport.listMessages(resolved.credentials, {
      folder: query.folder ?? settings.defaultFolder,
      limit: this._normalizeLimit(query.limit ?? settings.defaultLimit),
    })
  }

  public async searchMessages(
    accountId: string | undefined,
    query: { query: string; folder?: string; limit?: number },
  ): Promise<MessageSummary[]> {
    const [resolved, settings] = await Promise.all([this._resolve(accountId), this._settings.get()])
    return this._transport.searchMessages(resolved.credentials, {
      folder: query.folder ?? settings.defaultFolder,
      limit: this._normalizeLimit(query.limit ?? settings.defaultLimit),
      query: query.query,
    })
  }

  public async getMessage(
    accountId: string | undefined,
    query: GetMessageQuery,
  ): Promise<MessageDetail> {
    const [resolved, settings] = await Promise.all([this._resolve(accountId), this._settings.get()])
    return this._transport.getMessage(resolved.credentials, {
      folder: query.folder ?? settings.defaultFolder,
      uid: query.uid,
    })
  }

  public async sendMessage(
    accountId: string | undefined,
    input: SendMessageInput,
    actor = 'mcp',
  ): Promise<SendResult> {
    const resolved = await this._resolve(accountId)
    const hasText = input.text !== undefined && input.text.length > 0
    const hasHtml = input.html !== undefined && input.html.length > 0

    if (!hasText && !hasHtml) {
      throw new HarborError('validation', 'Provide text or html content.')
    }

    const result = await this._transport.sendMessage(resolved.credentials, input)
    await this._audit.record({
      accountId: resolved.account.id,
      action: 'mail.sent',
      actor,
      detail: `messageId=${result.messageId}`,
      summary: `Sent "${input.subject}"`,
    })
    return result
  }

  public async deleteMessage(
    accountId: string | undefined,
    query: GetMessageQuery,
    actor = 'mcp',
  ): Promise<void> {
    const [resolved, settings] = await Promise.all([this._resolve(accountId), this._settings.get()])
    const folder = query.folder ?? settings.defaultFolder
    await this._transport.deleteMessage(resolved.credentials, { folder, uid: query.uid })
    await this._audit.record({
      accountId: resolved.account.id,
      action: 'mail.deleted',
      actor,
      detail: `uid=${String(query.uid)} folder=${folder}`,
      summary: 'Deleted a message',
    })
  }

  private _normalizeLimit(limit: number): number {
    return Math.min(Math.max(limit, 1), maxLimit)
  }

  private async _resolve(accountId?: string): Promise<ResolvedAccount> {
    const accounts = (await this._accounts.list()).filter((account) => account.active)
    let account: Account | undefined

    if (accountId !== undefined) {
      account = accounts.find((candidate) => candidate.id === accountId)
    } else {
      const settings = await this._settings.get()

      if (settings.defaultAccountId !== null) {
        account = accounts.find((candidate) => candidate.id === settings.defaultAccountId)
      }

      if (account === undefined && accounts.length === 1) {
        account = accounts[0]
      }

      if (account === undefined) {
        if (accounts.length === 0) {
          throw new HarborError('validation', 'No active mail accounts. Add one in the dashboard.')
        }

        throw new HarborError('validation', 'Specify accountId or set a default sender account.')
      }
    }

    if (account === undefined) {
      throw new HarborError('not_found', 'Active mail account not found.')
    }

    return {
      account,
      credentials: await resolveCredentials(account, this._accounts, this._vault),
    }
  }
}
