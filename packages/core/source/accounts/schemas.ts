import { z } from 'zod'

export const mailServerSchema = z.object({
  host: z.string().trim().min(1).max(255),
  port: z.coerce.number().int().min(1).max(65535),
  secure: z.boolean(),
  username: z.string().trim().min(1).max(320),
})

const accountFields = {
  active: z.boolean().default(true),
  email: z.email().max(320),
  fromName: z.string().trim().max(120).default(''),
  imap: mailServerSchema,
  label: z.string().trim().max(80).default(''),
  smtp: mailServerSchema,
}

export const createAccountInputSchema = z.object({
  ...accountFields,
  password: z.string().min(1).max(1024),
})

export const updateAccountInputSchema = z.object({
  ...accountFields,
  password: z.string().max(1024).optional(),
})

export const testConnectionInputSchema = z.object({
  accountId: z.string().min(1).optional(),
  email: z.email().max(320),
  imap: mailServerSchema,
  password: z.string().max(1024).optional(),
  smtp: mailServerSchema,
})

export type CreateAccountInput = z.infer<typeof createAccountInputSchema>
export type UpdateAccountInput = z.infer<typeof updateAccountInputSchema>
export type TestConnectionInput = z.infer<typeof testConnectionInputSchema>
