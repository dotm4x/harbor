import type { MailCredentials } from '../mail/types'
import { type CredentialVault } from '../security/vault'
import { HarborError } from '../shared/errors'

import type { AccountRepository } from './repository'
import type { Account } from './types'

export async function resolveCredentials(
  account: Account,
  accounts: AccountRepository,
  vault: CredentialVault,
): Promise<MailCredentials> {
  const encrypted = await accounts.readSecret(account.id)

  if (encrypted === null) {
    throw new HarborError(
      'validation',
      'This mailbox has no stored password. Edit it and save the password again.',
    )
  }

  const password = await vault.decrypt(encrypted, account.id)
  return {
    email: account.email,
    fromName: account.fromName,
    imap: account.imap,
    password,
    smtp: account.smtp,
  }
}
