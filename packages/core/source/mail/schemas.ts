import { z } from 'zod'

export const detectMailInputSchema = z.object({
  email: z.email().max(320),
})

export const countMessagesInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  folder: z.string().min(1).max(255).optional(),
})

export const listMessagesInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  folder: z.string().min(1).max(255).optional(),
  limit: z.number().int().min(1).max(100).optional(),
})

export const searchMessagesInputSchema = listMessagesInputSchema.extend({
  query: z.string().min(1).max(500),
})

export const getMessageInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  folder: z.string().min(1).max(255).optional(),
  uid: z.number().int().min(1),
})

export const deleteMessageInputSchema = getMessageInputSchema.extend({
  confirm: z.literal(true).describe('Must be true to confirm permanent deletion.'),
})

export const attachmentInputSchema = z.object({
  content: z.string().min(1),
  contentType: z.string().min(1).optional(),
  filename: z.string().min(1).max(255),
})

export const createDraftInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  attachments: z.array(attachmentInputSchema).max(20).optional(),
  bcc: z.array(z.string().trim().min(3).max(320)).max(50).optional(),
  cc: z.array(z.string().trim().min(3).max(320)).max(50).optional(),
  html: z.string().max(500_000).optional(),
  inReplyTo: z.string().max(1000).optional(),
  references: z.string().max(10_000).optional(),
  subject: z.string().min(1).max(500),
  text: z.string().max(500_000).optional(),
  to: z.array(z.string().trim().min(3).max(320)).max(50).optional(),
})

export const markMessageInputSchema = getMessageInputSchema.extend({
  flagged: z.boolean().optional(),
  seen: z.boolean().optional(),
})

export const moveMessageInputSchema = getMessageInputSchema.extend({
  destination: z.string().trim().min(1).max(255),
})

export const createFolderInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  path: z.string().trim().min(1).max(255),
})

export const renameFolderInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  newPath: z.string().trim().min(1).max(255),
  path: z.string().trim().min(1).max(255),
})

export const sendMessageInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  attachments: z.array(attachmentInputSchema).max(20).optional(),
  bcc: z.array(z.string().trim().min(3).max(320)).max(50).optional(),
  cc: z.array(z.string().trim().min(3).max(320)).max(50).optional(),
  html: z.string().max(500_000).optional(),
  inReplyTo: z.string().max(1000).optional(),
  references: z.string().max(10_000).optional(),
  subject: z.string().min(1).max(500),
  text: z.string().max(500_000).optional(),
  to: z.array(z.string().trim().min(3).max(320)).min(1).max(50),
})

export type CountMessagesToolInput = z.infer<typeof countMessagesInputSchema>
export type CreateDraftToolInput = z.infer<typeof createDraftInputSchema>
export type CreateFolderToolInput = z.infer<typeof createFolderInputSchema>
export type MarkMessageToolInput = z.infer<typeof markMessageInputSchema>
export type MoveMessageToolInput = z.infer<typeof moveMessageInputSchema>
export type RenameFolderToolInput = z.infer<typeof renameFolderInputSchema>
export type DeleteMessageToolInput = z.infer<typeof deleteMessageInputSchema>
export type DetectMailInput = z.infer<typeof detectMailInputSchema>
export type GetMessageToolInput = z.infer<typeof getMessageInputSchema>
export type ListMessagesToolInput = z.infer<typeof listMessagesInputSchema>
export type SearchMessagesToolInput = z.infer<typeof searchMessagesInputSchema>
export type SendMessageToolInput = z.infer<typeof sendMessageInputSchema>
