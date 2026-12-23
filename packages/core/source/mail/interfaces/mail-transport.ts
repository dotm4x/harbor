import type {
  ConnectionTestResult,
  DraftMessageInput,
  DraftResult,
  FolderInfo,
  GetMessageQuery,
  ListMessagesQuery,
  MailboxCount,
  MailCredentials,
  MessageDetail,
  MessageFlagUpdate,
  MessageSummary,
  SearchMessagesQuery,
  SendMessageInput,
  SendResult,
} from '../types'

export interface MailTransport {
  countMessages(config: MailCredentials, query: { folder?: string }): Promise<MailboxCount>
  createDraft(config: MailCredentials, input: DraftMessageInput): Promise<DraftResult>
  createFolder(config: MailCredentials, path: string): Promise<FolderInfo>
  deleteMessage(config: MailCredentials, query: GetMessageQuery): Promise<void>
  getMessage(config: MailCredentials, query: GetMessageQuery): Promise<MessageDetail>
  listFolders(config: MailCredentials): Promise<FolderInfo[]>
  listMessages(config: MailCredentials, query: ListMessagesQuery): Promise<MessageSummary[]>
  markMessage(
    config: MailCredentials,
    query: GetMessageQuery,
    update: MessageFlagUpdate,
  ): Promise<void>
  moveMessage(config: MailCredentials, query: GetMessageQuery, destination: string): Promise<void>
  renameFolder(config: MailCredentials, path: string, newPath: string): Promise<FolderInfo>
  searchMessages(config: MailCredentials, query: SearchMessagesQuery): Promise<MessageSummary[]>
  sendMessage(config: MailCredentials, input: SendMessageInput): Promise<SendResult>
  testConnection(config: MailCredentials): Promise<ConnectionTestResult>
}
