import type { TokenScope } from '@harbor/core'

import { scopeLabel } from './format'

export interface ScopeOption {
  description: string
  label: string
  value: TokenScope
}

export interface ScopeGroup {
  options: ScopeOption[]
  title: string
}

export const scopeGroups: ScopeGroup[] = [
  {
    title: 'Mail',
    options: [
      {
        value: 'read',
        label: 'Read mail',
        description: 'List accounts and folders, search, count, and read messages.',
      },
      {
        value: 'send',
        label: 'Send mail',
        description: 'Send new messages and replies from a mailbox.',
      },
      {
        value: 'draft',
        label: 'Draft mail',
        description: 'Save drafts in the Drafts folder without sending them.',
      },
    ],
  },
  {
    title: 'Mailbox',
    options: [
      {
        value: 'organize',
        label: 'Organize mail',
        description: 'Mark messages read or flagged, move messages, and create or rename folders.',
      },
    ],
  },
  {
    title: 'Destructive',
    options: [
      {
        value: 'delete',
        label: 'Permanently delete mail',
        description: 'Permanently delete messages, bypassing Trash. This cannot be undone.',
      },
    ],
  },
]

export function scopeDetails(scope: TokenScope): ScopeOption {
  for (const group of scopeGroups) {
    for (const option of group.options) {
      if (option.value === scope) {
        return option
      }
    }
  }

  return { description: '', label: scopeLabel(scope), value: scope }
}
