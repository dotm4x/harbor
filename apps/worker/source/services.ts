import {
  AccountService,
  AuditService,
  CredentialVault,
  deriveKeys,
  HarborError,
  MailService,
  type MailTransport,
  SessionSigner,
  SettingsService,
  TokenService,
  verifyPassword,
} from '@harbor/core'
import { createMailTransport } from '@harbor/mail'
import { connect } from 'cloudflare:sockets'
import { createSocketsTransport, type SocketsConnect } from 'imapflow'

import { LoginThrottle } from './auth/login-throttle'
import { SqlAccountRepository } from './durable-object/repositories/accounts'
import { SqlAuditRepository } from './durable-object/repositories/audit'
import { SqlSettingsRepository } from './durable-object/repositories/settings'
import { SqlTokenRepository } from './durable-object/repositories/tokens'
import type { Env } from './env'
import { OAuthService } from './oauth/service'
import { OAuthStore } from './oauth/store'

export interface HarborServices {
  accounts: AccountService
  audit: AuditService
  loginThrottle: LoginThrottle
  mail: MailService
  oauth: OAuthService
  session: SessionSigner
  settings: SettingsService
  tokens: TokenService
  verifyPassword(candidate: string): Promise<boolean>
}

export async function createServices(env: Env, sql: SqlStorage): Promise<HarborServices> {
  const password = env.HARBOR_PASSWORD

  if (password === undefined || password.length === 0) {
    throw new HarborError('configuration', 'HARBOR_PASSWORD is not configured.')
  }

  const keys = await deriveKeys(env.HARBOR_SECRET ?? '')
  const vault = new CredentialVault(keys.vaultKey)
  const accountsRepository = new SqlAccountRepository(sql)
  const tokensRepository = new SqlTokenRepository(sql)
  const auditRepository = new SqlAuditRepository(sql)
  const settingsRepository = new SqlSettingsRepository(sql)
  const audit = new AuditService(auditRepository)
  const settings = new SettingsService(settingsRepository, accountsRepository)
  const transport: MailTransport = createMailTransport({
    // The Workers and ImapFlow socket option types differ only under exactOptionalPropertyTypes.
    imapTransport: createSocketsTransport(connect as unknown as SocketsConnect),
  })
  const accounts = new AccountService({ accounts: accountsRepository, audit, transport, vault })
  const mail = new MailService({
    accounts: accountsRepository,
    audit,
    settings,
    transport,
    vault,
  })
  return {
    accounts,
    audit,
    loginThrottle: new LoginThrottle(sql),
    mail,
    oauth: new OAuthService(new OAuthStore(sql)),
    session: new SessionSigner(keys.sessionKey),
    settings,
    tokens: new TokenService(tokensRepository, audit),
    verifyPassword: (candidate: string) => verifyPassword(candidate, password),
  }
}
