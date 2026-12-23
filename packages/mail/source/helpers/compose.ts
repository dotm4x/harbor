import type { AttachmentInput, DraftMessageInput, MailCredentials } from '@harbor/core'
import MailComposer from 'nodemailer/lib/mail-composer'

export function formatSender(config: MailCredentials): string {
  return config.fromName.length > 0
    ? `"${config.fromName.replaceAll('"', '')}" <${config.email}>`
    : config.email
}

export function composeAttachments(attachments: AttachmentInput[]): {
  content: string
  encoding: 'base64'
  filename: string
  contentType?: string
}[] {
  return attachments.map((attachment) => ({
    content: attachment.content,
    encoding: 'base64' as const,
    filename: attachment.filename,
    ...(attachment.contentType === undefined ? {} : { contentType: attachment.contentType }),
  }))
}

export interface ComposedMessage {
  messageId: string
  raw: Buffer
}

export async function composeDraftMessage(
  config: MailCredentials,
  input: DraftMessageInput,
): Promise<ComposedMessage> {
  const composer = new MailComposer({
    from: formatSender(config),
    subject: input.subject,
    ...(input.to === undefined || input.to.length === 0 ? {} : { to: input.to }),
    ...(input.cc === undefined || input.cc.length === 0 ? {} : { cc: input.cc }),
    ...(input.bcc === undefined || input.bcc.length === 0 ? {} : { bcc: input.bcc }),
    ...(input.text === undefined ? {} : { text: input.text }),
    ...(input.html === undefined ? {} : { html: input.html }),
    ...(input.inReplyTo === undefined ? {} : { inReplyTo: input.inReplyTo }),
    ...(input.references === undefined ? {} : { references: input.references }),
    ...(input.attachments === undefined
      ? {}
      : { attachments: composeAttachments(input.attachments) }),
  })
  const compiled = composer.compile()
  const raw = await compiled.build()

  return { messageId: compiled.messageId(), raw }
}
