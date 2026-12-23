import type { MessageSummary } from '@harbor/core'
import type { FetchMessageObject } from 'imapflow'

import { formatAddresses } from './addresses'

export function summarizeMessage(message: FetchMessageObject): MessageSummary {
  const envelope = message.envelope
  const flags = message.flags === undefined ? [] : [...message.flags]
  const rawDate = envelope?.date

  return {
    date: rawDate instanceof Date ? rawDate.toISOString() : null,
    flags,
    from: formatAddresses(envelope?.from),
    seen: message.flags?.has('\\Seen') ?? false,
    subject: envelope?.subject ?? '(no subject)',
    to: formatAddresses(envelope?.to),
    uid: message.uid,
  }
}
