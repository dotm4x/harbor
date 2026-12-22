import { Badge, Callout, Card, Empty, Heading, Inline, Spinner, Stack, Text } from '@dotm4x/ui'
import { Activity } from '@dotm4x/ui/icons'
import type { AuditEntry } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, listActivity } from '../api/client'
import { formatDate } from '../helpers/format'

function actionVariant(action: string): 'danger' | 'secondary' | 'success' | 'warning' {
  if (action.includes('failed')) {
    return 'danger'
  }

  if (action === 'mail.sent' || action === 'account.created') {
    return 'success'
  }

  if (action.includes('removed') || action.includes('revoked') || action.includes('deleted')) {
    return 'warning'
  }

  return 'secondary'
}

function ActivityCard({ entry }: { entry: AuditEntry }) {
  return (
    <Card>
      <Stack gap={3}>
        <Inline gap={2} justify="between">
          <Inline gap={2}>
            <Badge variant={actionVariant(entry.action)}>{entry.action}</Badge>
            <Text size="small" tone="muted">
              {entry.actor}
            </Text>
          </Inline>
          <Text size="small" tone="muted">
            {formatDate(entry.occurredAt)}
          </Text>
        </Inline>
        <Stack gap={1}>
          <Text>{entry.summary}</Text>
          {entry.detail === null ? null : (
            <Text mono size="small" tone="muted" className="harbor-break">
              {entry.detail}
            </Text>
          )}
        </Stack>
      </Stack>
    </Card>
  )
}

export function ActivityPage(): ReactElement {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    listActivity()
      .then((response) => {
        if (active) {
          setEntries(response.entries)
          setError(null)
          setLoading(false)
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(errorMessage(caught))
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  let content: ReactElement

  if (loading) {
    content = <Spinner label="Loading activity" />
  } else if (entries.length === 0) {
    content = (
      <Empty variant="outline">
        <Empty.Header>
          <Empty.Media variant="icon">
            <Activity aria-hidden="true" />
          </Empty.Media>
          <Empty.Title>No activity yet</Empty.Title>
          <Empty.Description>
            Sign-ins, mailbox changes, and mail operations will appear here.
          </Empty.Description>
        </Empty.Header>
      </Empty>
    )
  } else {
    content = (
      <Stack gap={3}>
        {entries.map((entry) => (
          <ActivityCard key={entry.id} entry={entry} />
        ))}
      </Stack>
    )
  }

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={2}>Activity</Heading>
        <Text tone="muted">Recent account changes, sign-ins, sent mail, and deletions.</Text>
      </Stack>

      {error === null ? null : (
        <Callout variant="danger" role="alert">
          <Callout.Content>
            <Callout.Title>Activity could not be loaded</Callout.Title>
            {error}
          </Callout.Content>
        </Callout>
      )}

      {content}
    </Stack>
  )
}
