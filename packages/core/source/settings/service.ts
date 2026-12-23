import type { AccountRepository } from '../accounts/repository'
import { HarborError } from '../shared/errors'

import {
  defaultSettings,
  type Settings,
  type SettingsRepository,
  type SettingsUpdateInput,
} from './settings'

const maxLimit = 100

export class SettingsService {
  private readonly _accounts: AccountRepository
  private readonly _repository: SettingsRepository

  public constructor(repository: SettingsRepository, accounts: AccountRepository) {
    this._repository = repository
    this._accounts = accounts
  }

  public async get(): Promise<Settings> {
    const [accountId, folder, limitText] = await Promise.all([
      this._repository.get('defaultAccountId'),
      this._repository.get('defaultFolder'),
      this._repository.get('defaultLimit'),
    ])
    const parsedLimit = limitText === null ? Number.NaN : Number.parseInt(limitText, 10)

    return {
      defaultAccountId: accountId !== null && accountId.length > 0 ? accountId : null,
      defaultFolder: folder !== null && folder.length > 0 ? folder : defaultSettings.defaultFolder,
      defaultLimit:
        Number.isNaN(parsedLimit) || parsedLimit < 1
          ? defaultSettings.defaultLimit
          : Math.min(parsedLimit, maxLimit),
    }
  }

  public async setDefaultAccount(accountId: string | null): Promise<Settings> {
    return this.update({ defaultAccountId: accountId })
  }

  public async update(input: SettingsUpdateInput): Promise<Settings> {
    if (input.defaultAccountId !== undefined && input.defaultAccountId !== null) {
      const account = await this._accounts.find(input.defaultAccountId)

      if (account === null) {
        throw new HarborError('not_found', 'Mailbox not found.')
      }
    }

    if (input.defaultFolder !== undefined) {
      const folder = input.defaultFolder.trim()

      if (folder.length === 0) {
        throw new HarborError('validation', 'The default folder cannot be empty.')
      }

      await this._repository.set('defaultFolder', folder)
    }

    if (input.defaultLimit !== undefined) {
      if (
        !Number.isInteger(input.defaultLimit) ||
        input.defaultLimit < 1 ||
        input.defaultLimit > maxLimit
      ) {
        throw new HarborError(
          'validation',
          `The default limit must be between 1 and ${String(maxLimit)}.`,
        )
      }

      await this._repository.set('defaultLimit', String(input.defaultLimit))
    }

    if (input.defaultAccountId !== undefined) {
      await this._repository.set('defaultAccountId', input.defaultAccountId ?? '')
    }

    return this.get()
  }
}
