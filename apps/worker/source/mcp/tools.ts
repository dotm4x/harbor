import {
  countMessagesInputSchema,
  deleteMessageInputSchema,
  getMessageInputSchema,
  HarborError,
  listMessagesInputSchema,
  type McpToken,
  searchMessagesInputSchema,
  sendMessageInputSchema,
  toErrorMessage,
  type TokenScope,
} from '@harbor/core'
import type { CallToolResult, McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'

import type { HarborServices } from '../services'

function jsonResult(value: unknown, isError = false): CallToolResult {
  return {
    content: [{ text: JSON.stringify(value, null, 2), type: 'text' }],
    ...(isError ? { isError: true } : {}),
  }
}

async function run(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return jsonResult(await action())
  } catch (error) {
    return jsonResult({ error: toErrorMessage(error) }, true)
  }
}

function requireScope(token: McpToken, scope: TokenScope): void {
  if (!token.scopes.includes(scope)) {
    throw new HarborError('auth', `This token is missing the "${scope}" scope.`)
  }
}

const emptyInputSchema = z.object({})

export function registerTools(server: McpServer, services: HarborServices, token: McpToken): void {
  const actor = `token:${token.name}`

  server.registerTool(
    'list_accounts',
    {
      description: 'List the configured mailbox accounts and which one is the default sender.',
      inputSchema: emptyInputSchema,
    },
    () =>
      run(async () => {
        requireScope(token, 'read')
        const [accounts, settings] = await Promise.all([
          services.accounts.list(),
          services.settings.get(),
        ])
        return {
          accounts: accounts.map((account) => ({
            active: account.active,
            default: account.id === settings.defaultAccountId,
            email: account.email,
            hasPassword: account.hasPassword,
            id: account.id,
            label: account.label,
          })),
          defaultAccountId: settings.defaultAccountId,
        }
      }),
  )

  server.registerTool(
    'count_messages',
    {
      description: 'Count messages and unseen messages in a folder (defaults to INBOX).',
      inputSchema: countMessagesInputSchema,
    },
    (args) =>
      run(async () => {
        requireScope(token, 'read')
        return {
          count: await services.mail.countMessages(args.accountId, args.folder),
        }
      }),
  )

  server.registerTool(
    'list_folders',
    {
      description: 'List the mail folders of an account.',
      inputSchema: z.object({ accountId: z.string().min(1).optional() }),
    },
    (args) =>
      run(async () => {
        requireScope(token, 'read')
        return { folders: await services.mail.listFolders(args.accountId) }
      }),
  )

  server.registerTool(
    'list_messages',
    {
      description: 'List recent messages in a folder, newest first.',
      inputSchema: listMessagesInputSchema,
    },
    (args) =>
      run(async () => {
        requireScope(token, 'read')
        return {
          messages: await services.mail.listMessages(args.accountId, {
            ...(args.folder === undefined ? {} : { folder: args.folder }),
            ...(args.limit === undefined ? {} : { limit: args.limit }),
          }),
        }
      }),
  )

  server.registerTool(
    'search_messages',
    {
      description: 'Search messages in a folder by subject, sender, recipient, or body text.',
      inputSchema: searchMessagesInputSchema,
    },
    (args) =>
      run(async () => {
        requireScope(token, 'read')
        return {
          messages: await services.mail.searchMessages(args.accountId, {
            query: args.query,
            ...(args.folder === undefined ? {} : { folder: args.folder }),
            ...(args.limit === undefined ? {} : { limit: args.limit }),
          }),
        }
      }),
  )

  server.registerTool(
    'get_message',
    {
      description: 'Read one message, including its text, HTML, and attachment metadata.',
      inputSchema: getMessageInputSchema,
    },
    (args) =>
      run(async () => {
        requireScope(token, 'read')
        return {
          message: await services.mail.getMessage(args.accountId, {
            uid: args.uid,
            ...(args.folder === undefined ? {} : { folder: args.folder }),
          }),
        }
      }),
  )

  server.registerTool(
    'send_email',
    {
      description:
        'Send an email from an account. Uses the default account when accountId is omitted.',
      inputSchema: sendMessageInputSchema,
    },
    (args) =>
      run(async () => {
        requireScope(token, 'send')
        return {
          result: await services.mail.sendMessage(
            args.accountId,
            {
              subject: args.subject,
              to: args.to,
              ...(args.text === undefined ? {} : { text: args.text }),
              ...(args.html === undefined ? {} : { html: args.html }),
              ...(args.cc === undefined ? {} : { cc: args.cc }),
              ...(args.bcc === undefined ? {} : { bcc: args.bcc }),
              ...(args.inReplyTo === undefined ? {} : { inReplyTo: args.inReplyTo }),
              ...(args.references === undefined ? {} : { references: args.references }),
              ...(args.attachments === undefined
                ? {}
                : {
                    attachments: args.attachments.map((attachment) => ({
                      content: attachment.content,
                      filename: attachment.filename,
                      ...(attachment.contentType === undefined
                        ? {}
                        : { contentType: attachment.contentType }),
                    })),
                  }),
            },
            actor,
          ),
        }
      }),
  )

  server.registerTool(
    'delete_message',
    {
      description: 'Permanently delete a message from a folder.',
      inputSchema: deleteMessageInputSchema,
    },
    (args) =>
      run(async () => {
        requireScope(token, 'delete')
        await services.mail.deleteMessage(
          args.accountId,
          {
            uid: args.uid,
            ...(args.folder === undefined ? {} : { folder: args.folder }),
          },
          actor,
        )
        return { ok: true }
      }),
  )
}
