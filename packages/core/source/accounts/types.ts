import type { MailServer } from '../mail/types'

export interface Account {
  active: boolean
  createdAt: string
  email: string
  fromName: string
  id: string
  imap: MailServer
  label: string
  smtp: MailServer
  updatedAt: string
}

export interface AccountView extends Account {
  hasPassword: boolean
}
