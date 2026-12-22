import type { AccountRepository } from '../accounts/repository'
import { HarborError } from '../shared/errors'

import type { Settings, SettingsRepository } from './settings'

export class SettingsService {
  private readonly _accounts: AccountRepository
  private readonly _repository: SettingsRepository

  public constructor(repository: SettingsRepository, accounts: AccountRepository) {
    this._repository = repository
    this._accounts = accounts
  }

  public async get(): Promise<Settings> {
    const value = await this._repository.get('defaultAccountId')
    return { defaultAccountId: value !== null && value.length > 0 ? value : null }
  }

  public async setDefaultAccount(accountId: string | null): Promise<Settings> {
    if (accountId !== null) {
      const account = await this._accounts.find(accountId)

      if (account === null) {
        throw new HarborError('not_found', 'Account not found.')
      }
    }

    await this._repository.set('defaultAccountId', accountId ?? '')
    return { defaultAccountId: accountId }
  }
}
