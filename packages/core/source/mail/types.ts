export interface MailServer {
  host: string
  port: number
  secure: boolean
  username: string
}

export interface MailCredentials {
  email: string
  fromName: string
  imap: MailServer
  password: string
  smtp: MailServer
}

export interface ServiceCheck {
  error: string | null
  ok: boolean
}

export interface ConnectionTestResult {
  imap: ServiceCheck
  smtp: ServiceCheck
}

export interface MailboxCount {
  folder: string
  messages: number
  unseen: number
}

export interface FolderInfo {
  name: string
  path: string
  specialUse: string | null
}

export interface MessageSummary {
  date: string | null
  flags: string[]
  from: string
  seen: boolean
  subject: string
  to: string
  uid: number
}

export interface AttachmentInfo {
  contentType: string
  filename: string | null
  size: number
}

export interface MessageDetail extends MessageSummary {
  attachments: AttachmentInfo[]
  html: string | null
  inReplyTo: string | null
  messageId: string | null
  references: string | null
  text: string
}

export interface AttachmentInput {
  content: string
  filename: string
  contentType?: string | undefined
}

export interface SendMessageInput {
  subject: string
  to: string[]
  attachments?: AttachmentInput[]
  bcc?: string[]
  cc?: string[]
  html?: string
  inReplyTo?: string
  references?: string
  text?: string
}

export interface DraftMessageInput {
  subject: string
  attachments?: AttachmentInput[]
  bcc?: string[]
  cc?: string[]
  html?: string
  inReplyTo?: string
  references?: string
  text?: string
  to?: string[]
}

export interface DraftResult {
  folder: string
  messageId: string
  uid: number | null
}

export interface MessageFlagUpdate {
  flagged?: boolean
  seen?: boolean
}

export interface SendResult {
  accepted: string[]
  messageId: string
  rejected: string[]
}

export interface ListMessagesQuery {
  folder?: string
  limit?: number
}

export interface SearchMessagesQuery extends ListMessagesQuery {
  query: string
}

export interface GetMessageQuery {
  uid: number
  folder?: string
}
