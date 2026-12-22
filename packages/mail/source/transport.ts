import type {
  ConnectionTestResult,
  FolderInfo,
  GetMessageQuery,
  ListMessagesQuery,
  MailboxCount,
  MailCredentials,
  MailTransport,
  MessageDetail,
  MessageSummary,
  SearchMessagesQuery,
  SendMessageInput,
  SendResult,
  ServiceCheck,
} from '@harbor/core'
import { HarborError } from '@harbor/core'
import type { ImapFlow, ImapTransport } from 'imapflow'
import { simpleParser } from 'mailparser'

import { formatAddresses } from './helpers/addresses'
import { describeMailError } from './helpers/errors'
import { summarizeMessage } from './helpers/messages'
import { createImapFlow, type ImapClientOptions } from './imap/client'
import { createSmtpTransporter } from './smtp/transport'

const defaultFolder = 'INBOX'

export interface ImapMailTransportOptions {
  imapTransport?: ImapTransport
}

export class ImapMailTransport implements MailTransport {
  private readonly _imapTransport: ImapTransport | undefined

  public constructor(options: ImapMailTransportOptions = {}) {
    this._imapTransport = options.imapTransport
  }

  public async countMessages(
    config: MailCredentials,
    query: { folder?: string },
  ): Promise<MailboxCount> {
    const folder = query.folder ?? defaultFolder

    return this._withImap(config, async (client) => {
      const status = await client.status(folder, { messages: true, unseen: true })

      if (status === false) {
        throw new HarborError('upstream', `Could not read the status of ${folder}.`)
      }

      return {
        folder,
        messages: status.messages ?? 0,
        unseen: status.unseen ?? 0,
      }
    })
  }

  public async deleteMessage(config: MailCredentials, query: GetMessageQuery): Promise<void> {
    await this._withImap(config, async (client) => {
      const lock = await client.getMailboxLock(query.folder ?? defaultFolder)

      try {
        await client.messageDelete(String(query.uid), { uid: true })
      } finally {
        lock.release()
      }
    })
  }

  public async getMessage(config: MailCredentials, query: GetMessageQuery): Promise<MessageDetail> {
    return this._withImap(config, async (client) => {
      await client.mailboxOpen(query.folder ?? defaultFolder, { readOnly: true })
      const message = await client.fetchOne(
        String(query.uid),
        {
          envelope: true,
          flags: true,
          internalDate: true,
          source: true,
          uid: true,
        },
        { uid: true },
      )

      if (message === false) {
        throw new HarborError('not_found', 'Message not found.')
      }

      const parsed = await simpleParser(message.source ?? '')
      const summary = summarizeMessage(message)
      const references = Array.isArray(parsed.references)
        ? parsed.references.join(' ')
        : (parsed.references ?? null)

      return {
        ...summary,
        attachments: parsed.attachments.map((attachment) => ({
          contentType: attachment.contentType,
          filename: attachment.filename ?? null,
          size: attachment.size,
        })),
        html: typeof parsed.html === 'string' ? parsed.html : null,
        inReplyTo: parsed.inReplyTo ?? null,
        messageId: parsed.messageId ?? null,
        references,
        text: parsed.text ?? '',
      }
    })
  }

  public async listFolders(config: MailCredentials): Promise<FolderInfo[]> {
    return this._withImap(config, async (client) => {
      const mailboxes = await client.list()
      return mailboxes.map((mailbox) => ({
        name: mailbox.name,
        path: mailbox.path,
        specialUse: mailbox.specialUse ?? null,
      }))
    })
  }

  public async listMessages(
    config: MailCredentials,
    query: ListMessagesQuery,
  ): Promise<MessageSummary[]> {
    const folder = query.folder ?? defaultFolder
    const limit = clampLimit(query.limit)

    return this._withImap(config, async (client) => {
      const mailbox = await client.mailboxOpen(folder, { readOnly: true })

      if (mailbox.exists === 0) {
        return []
      }

      const start = Math.max(1, mailbox.exists - limit + 1)
      const messages = await client.fetchAll(
        `${String(start)}:*`,
        { envelope: true, flags: true, internalDate: true, uid: true },
        { uid: false },
      )
      return messages.map(summarizeMessage).sort((left, right) => right.uid - left.uid)
    })
  }

  public async searchMessages(
    config: MailCredentials,
    query: SearchMessagesQuery,
  ): Promise<MessageSummary[]> {
    const folder = query.folder ?? defaultFolder
    const limit = clampLimit(query.limit)

    return this._withImap(config, async (client) => {
      await client.mailboxOpen(folder, { readOnly: true })
      const found = await client.search(
        {
          or: [
            { subject: query.query },
            { from: query.query },
            { to: query.query },
            { body: query.query },
          ],
        },
        { uid: true },
      )

      if (!Array.isArray(found) || found.length === 0) {
        return []
      }

      const uids = found.slice(-limit)
      const messages = await client.fetchAll(
        uids.join(','),
        { envelope: true, flags: true, internalDate: true, uid: true },
        { uid: true },
      )
      return messages.map(summarizeMessage).sort((left, right) => right.uid - left.uid)
    })
  }

  public async sendMessage(config: MailCredentials, input: SendMessageInput): Promise<SendResult> {
    const transporter = createSmtpTransporter(config)
    const from =
      config.fromName.length > 0
        ? `"${config.fromName.replaceAll('"', '')}" <${config.email}>`
        : config.email

    try {
      const info = await transporter.sendMail({
        from,
        subject: input.subject,
        to: input.to,
        ...(input.text === undefined ? {} : { text: input.text }),
        ...(input.html === undefined ? {} : { html: input.html }),
        ...(input.cc === undefined ? {} : { cc: input.cc }),
        ...(input.bcc === undefined ? {} : { bcc: input.bcc }),
        ...(input.inReplyTo === undefined ? {} : { inReplyTo: input.inReplyTo }),
        ...(input.references === undefined ? {} : { references: input.references }),
        ...(input.attachments === undefined
          ? {}
          : {
              attachments: input.attachments.map((attachment) => ({
                content: attachment.content,
                encoding: 'base64' as const,
                filename: attachment.filename,
                ...(attachment.contentType === undefined
                  ? {}
                  : { contentType: attachment.contentType }),
              })),
            }),
      })
      return {
        accepted: normalizeRecipients(info.accepted ?? []),
        messageId: info.messageId,
        rejected: normalizeRecipients(info.rejected ?? []),
      }
    } finally {
      transporter.close()
    }
  }

  public async testConnection(config: MailCredentials): Promise<ConnectionTestResult> {
    const imap = await this._check(async () => {
      const client = createImapFlow(config, this._options())
      await client.connect()
      await client.logout()
    })
    const smtp = await this._check(async () => {
      const transporter = createSmtpTransporter(config)
      try {
        await transporter.verify()
      } finally {
        transporter.close()
      }
    })
    return { imap, smtp }
  }

  private async _check(action: () => Promise<void>): Promise<ServiceCheck> {
    try {
      await action()
      return { error: null, ok: true }
    } catch (error) {
      return { error: describeMailError(error), ok: false }
    }
  }

  private _options(): ImapClientOptions {
    return this._imapTransport === undefined ? {} : { transport: this._imapTransport }
  }

  private async _withImap<T>(
    config: MailCredentials,
    action: (client: ImapFlow) => Promise<T>,
  ): Promise<T> {
    const client = createImapFlow(config, this._options())
    await client.connect()

    try {
      return await action(client)
    } finally {
      await client.logout().catch(() => false)
    }
  }
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined) {
    return 20
  }

  return Math.min(Math.max(limit, 1), 100)
}

function normalizeRecipients(recipients: readonly unknown[]): string[] {
  return recipients
    .map((recipient) => {
      if (typeof recipient === 'string') {
        return recipient
      }

      if (typeof recipient === 'object' && recipient !== null && 'address' in recipient) {
        const address = (recipient as { address?: unknown }).address
        return typeof address === 'string' ? address : ''
      }

      return ''
    })
    .filter((value) => value.length > 0)
}

export function createMailTransport(options: ImapMailTransportOptions = {}): MailTransport {
  return new ImapMailTransport(options)
}

export { formatAddresses }
