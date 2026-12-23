import type { MailCredentials } from '@harbor/core'
import { ImapFlow, type ImapTransport } from 'imapflow'

export interface ImapClientOptions {
  transport?: ImapTransport
}

export function createImapFlow(config: MailCredentials, options: ImapClientOptions = {}): ImapFlow {
  return new ImapFlow({
    auth: {
      pass: config.password,
      user: config.imap.username,
    },
    host: config.imap.host,
    logger: false,
    port: config.imap.port,
    secure: config.imap.secure,
    ...(options.transport === undefined ? {} : { transport: options.transport }),
  })
}
