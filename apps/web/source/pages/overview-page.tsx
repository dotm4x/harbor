import {
  Badge,
  Callout,
  Card,
  CopyButton,
  Grid,
  Heading,
  InputGroup,
  Item,
  Spinner,
  Stack,
  Text,
} from '@dotm4x/ui'
import { KeyRound, Mail } from '@dotm4x/ui/icons'
import type { AccountView, McpToken } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, listAccounts, listOAuthSessions, listTokens } from '../api/client'
import type { OAuthSession } from '../api/client'
import type { PageId } from '../helpers/pages'

export interface OverviewPageProps {
  onNavigate: (page: PageId) => void
}

export function OverviewPage({ onNavigate }: OverviewPageProps): ReactElement {
  const [accounts, setAccounts] = useState<AccountView[]>([])
  const [defaultAccountId, setDefaultAccountId] = useState<string | null>(null)
  const [tokens, setTokens] = useState<McpToken[]>([])
  const [sessions, setSessions] = useState<OAuthSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    Promise.all([listAccounts(), listTokens(), listOAuthSessions()])
      .then(([accountsResponse, tokensResponse, sessionsResponse]) => {
        if (active) {
          setAccounts(accountsResponse.accounts)
          setDefaultAccountId(accountsResponse.defaultAccountId)
          setTokens(tokensResponse.tokens)
          setSessions(sessionsResponse.sessions)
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

  const activeAccounts = accounts.filter((account) => account.active).length
  const connections = tokens.length + sessions.length
  const defaultAccount = accounts.find((account) => account.id === defaultAccountId) ?? null
  let defaultDescription = 'Used when a tool names no account'

  if (defaultAccount === null) {
    defaultDescription = 'Choose one in Settings'
  } else if (defaultAccount.label.length > 0) {
    defaultDescription = defaultAccount.label
  }

  const mcpUrl = `${window.location.origin}/mcp`

  if (loading) {
    return (
      <Stack gap={5}>
        <Heading level={2}>Overview</Heading>
        <Spinner label="Loading overview" />
      </Stack>
    )
  }

  if (error !== null) {
    return (
      <Stack gap={5}>
        <Heading level={2}>Overview</Heading>
        <Callout variant="danger" role="alert">
          <Callout.Content>
            <Callout.Title>Overview could not be loaded</Callout.Title>
            {error}
          </Callout.Content>
        </Callout>
      </Stack>
    )
  }

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={2}>Overview</Heading>
        <Text tone="muted">Harbor at a glance.</Text>
      </Stack>

      <Grid minItemWidth="14rem" gap={4}>
        <Card>
          <Card.Content>
            <Stack gap={1}>
              <Text size="small" tone="muted">
                Mailboxes
              </Text>
              <Heading level={3} size="medium">
                {String(accounts.length)}
              </Heading>
              <Text size="small" tone="muted">
                {activeAccounts === 1
                  ? '1 active account'
                  : `${String(activeAccounts)} active accounts`}
              </Text>
            </Stack>
          </Card.Content>
        </Card>
        <Card>
          <Card.Content>
            <Stack gap={1}>
              <Text size="small" tone="muted">
                API keys
              </Text>
              <Heading level={3} size="medium">
                {String(tokens.length)}
              </Heading>
              <Text size="small" tone="muted">
                {tokens.length === 1
                  ? '1 key for MCP clients'
                  : `${String(tokens.length)} keys for MCP clients`}
              </Text>
            </Stack>
          </Card.Content>
        </Card>
        <Card>
          <Card.Content>
            <Stack gap={1}>
              <Text size="small" tone="muted">
                Default sender
              </Text>
              <Heading level={3} size="small" className="harbor-break">
                {defaultAccount === null ? 'Not set' : defaultAccount.email}
              </Heading>
              <Text size="small" tone="muted">
                {defaultDescription}
              </Text>
            </Stack>
          </Card.Content>
        </Card>
      </Grid>

      <Item.Group variant="boxed" title="Get started">
        <Item
          render={
            <button
              type="button"
              onClick={() => {
                onNavigate('mailboxes')
              }}
            />
          }
        >
          <Item.Media>
            <Mail aria-hidden="true" />
          </Item.Media>
          <Item.Content>
            <Item.Title>Add a mailbox</Item.Title>
            <Item.Description>
              {accounts.length > 0
                ? `${String(accounts.length)} mailbox${accounts.length === 1 ? '' : 'es'}`
                : 'Add an IMAP and SMTP mailbox to get started'}
            </Item.Description>
          </Item.Content>
          <Item.Actions>
            <Badge variant={accounts.length > 0 ? 'success' : 'outline'}>
              {accounts.length > 0 ? 'Done' : 'To do'}
            </Badge>
            <Item.Indicator />
          </Item.Actions>
        </Item>
        <Item
          render={
            <button
              type="button"
              onClick={() => {
                onNavigate('connect')
              }}
            />
          }
        >
          <Item.Media>
            <KeyRound aria-hidden="true" />
          </Item.Media>
          <Item.Content>
            <Item.Title>Connect an MCP client</Item.Title>
            <Item.Description>
              {connections > 0
                ? `${String(tokens.length)} API key${tokens.length === 1 ? '' : 's'} · ${String(sessions.length)} session${sessions.length === 1 ? '' : 's'}`
                : 'Create an API key or authorize a client through OAuth'}
            </Item.Description>
          </Item.Content>
          <Item.Actions>
            <Badge variant={connections > 0 ? 'success' : 'outline'}>
              {connections > 0 ? 'Done' : 'To do'}
            </Badge>
            <Item.Indicator />
          </Item.Actions>
        </Item>
      </Item.Group>

      <Card>
        <Stack gap={4}>
          <Card.Header>
            <Card.Title>MCP endpoint</Card.Title>
            <Card.Description>
              Point an MCP client at this URL and send an API key in the Authorization header.
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <Stack gap={3}>
              <InputGroup label="MCP server URL" readOnly>
                <InputGroup.Addon>
                  <CopyButton
                    value={mcpUrl}
                    label="Copy URL"
                    copiedLabel="URL copied"
                    showLabel={false}
                    variant="ghost"
                    size="icon-small"
                  />
                </InputGroup.Addon>
                <InputGroup.Input value={mcpUrl} className="harbor-break" />
              </InputGroup>
              <Text size="small" mono tone="muted">
                Authorization: Bearer &lt;API key&gt;
              </Text>
            </Stack>
          </Card.Content>
        </Stack>
      </Card>
    </Stack>
  )
}
