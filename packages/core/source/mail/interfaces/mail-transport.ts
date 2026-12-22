import type {
  ConnectionTestResult,
  FolderInfo,
  GetMessageQuery,
  ListMessagesQuery,
  MailboxCount,
  MailCredentials,
  MessageDetail,
  MessageSummary,
  SearchMessagesQuery,
  SendMessageInput,
  SendResult,
} from '../types'

export interface MailTransport {
  countMessages(config: MailCredentials, query: { folder?: string }): Promise<MailboxCount>
  deleteMessage(config: MailCredentials, query: GetMessageQuery): Promise<void>
  getMessage(config: MailCredentials, query: GetMessageQuery): Promise<MessageDetail>
  listFolders(config: MailCredentials): Promise<FolderInfo[]>
  listMessages(config: MailCredentials, query: ListMessagesQuery): Promise<MessageSummary[]>
  searchMessages(config: MailCredentials, query: SearchMessagesQuery): Promise<MessageSummary[]>
  sendMessage(config: MailCredentials, input: SendMessageInput): Promise<SendResult>
  testConnection(config: MailCredentials): Promise<ConnectionTestResult>
}
