import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  Card,
  Checkbox,
  CopyButton,
  Dialog,
  Empty,
  Heading,
  Inline,
  Input,
  InputGroup,
  ScrollArea,
  Spinner,
  Stack,
  Table,
  Text,
  toast,
  Tooltip,
} from '@dotm4x/ui'
import { KeyRound, Plus, Trash } from '@dotm4x/ui/icons'
import type { CreatedToken, McpToken, TokenScope } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import {
  createToken,
  errorMessage,
  listOAuthSessions,
  listTokens,
  revokeOAuthSession,
  revokeToken,
} from '../api/client'
import type { OAuthSession } from '../api/client'
import { formatDate, scopeLabel } from '../helpers/format'
import { scopeGroups } from '../helpers/scopes'

interface CreatedTokenDialogProps {
  created: CreatedToken | null
  onClose: () => void
}

function CreatedTokenDialog({ created, onClose }: CreatedTokenDialogProps) {
  return (
    <Dialog
      open={created !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <Dialog.Content size="medium">
        <Dialog.Header>
          <Dialog.Title>Copy your API key</Dialog.Title>
          <Dialog.Description>
            This API key is shown once. Store it where your MCP client can read it.
          </Dialog.Description>
        </Dialog.Header>
        <Stack gap={3}>
          <Input label="API key" value={created?.token ?? ''} readOnly className="harbor-break" />
          <Callout variant="warning">
            <Callout.Content>
              <Callout.Title>It cannot be shown again</Callout.Title>
              If the API key is lost, revoke it and create a new one.
            </Callout.Content>
          </Callout>
        </Stack>
        <Dialog.Footer>
          <CopyButton value={created?.token ?? ''} label="Copy API key" variant="outline" />
          <Dialog.Close>Done</Dialog.Close>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  )
}

interface CreateTokenDialogProps {
  onClose: () => void
  onCreated: (created: CreatedToken) => void
  open: boolean
}

function CreateTokenDialog({ onClose, onCreated, open }: CreateTokenDialogProps) {
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState<TokenScope[]>(['read'])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName('')
      setScopes(['read'])
      setError(null)
    }
  }, [open])

  function toggleScope(scope: TokenScope, checked: boolean): void {
    setScopes((current) => {
      if (checked) {
        return current.includes(scope) ? current : [...current, scope]
      }

      return current.filter((item) => item !== scope)
    })
  }

  async function handleCreate(): Promise<void> {
    if (name.trim().length === 0) {
      setError('Enter an API key name.')
      return
    }

    if (scopes.length === 0) {
      setError('Select at least one scope.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      const created = await createToken({ name: name.trim(), scopes })
      onCreated(created)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) {
          onClose()
        }
      }}
    >
      <Dialog.Content size="medium">
        <Dialog.Header>
          <Dialog.Title>Create API key</Dialog.Title>
          <Dialog.Description>
            Choose what a client holding this key may do. Select only the permissions it needs; they
            can be revoked at any time.
          </Dialog.Description>
        </Dialog.Header>
        <Stack gap={4}>
          <Input
            label="Key name (required)"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
            }}
            placeholder="Claude Code"
            autoFocus
          />
          <Stack gap={2}>
            <Inline gap={2} justify="between">
              <Text weight="medium">Permissions</Text>
              <Text size="small" tone="muted">
                {scopes.length === 1 ? '1 selected' : `${String(scopes.length)} selected`}
              </Text>
            </Inline>
            <ScrollArea
              aria-label="Permissions"
              scrollbar="auto"
              edgeEffect="fade"
              style={{ maxHeight: '18rem' }}
            >
              <Stack gap={4}>
                {scopeGroups.map((group) => (
                  <Stack key={group.title} gap={3}>
                    <Heading level={4}>{group.title}</Heading>
                    {group.options.map((option) => (
                      <Checkbox
                        key={option.value}
                        label={option.label}
                        description={option.description}
                        checked={scopes.includes(option.value)}
                        onChange={(event) => {
                          toggleScope(option.value, event.target.checked)
                        }}
                      />
                    ))}
                  </Stack>
                ))}
              </Stack>
            </ScrollArea>
          </Stack>
          {error === null ? null : (
            <Callout variant="danger" role="alert">
              <Callout.Content>
                <Callout.Title>The API key could not be created</Callout.Title>
                {error}
              </Callout.Content>
            </Callout>
          )}
        </Stack>
        <Dialog.Footer>
          <Dialog.Close disabled={saving}>Cancel</Dialog.Close>
          <Button
            disabled={saving}
            aria-busy={saving}
            onClick={() => {
              handleCreate().catch(() => undefined)
            }}
          >
            {saving ? <Spinner size="small" /> : null}
            Create API key
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  )
}

function TokenRow({ onRevoked, token }: { onRevoked: () => void; token: McpToken }): ReactElement {
  async function handleRevoke(): Promise<void> {
    try {
      await revokeToken(token.id)
      toast.success('API key revoked.')
      onRevoked()
    } catch (caught) {
      toast.danger(errorMessage(caught))
    }
  }

  return (
    <Table.Row>
      <Table.Cell>{token.name}</Table.Cell>
      <Table.Cell>
        <Text mono size="small" tone="muted">
          {token.prefix}…
        </Text>
      </Table.Cell>
      <Table.Cell>
        <Inline gap={1}>
          {token.scopes.map((scope) => (
            <Badge key={scope} variant="secondary">
              {scopeLabel(scope)}
            </Badge>
          ))}
        </Inline>
      </Table.Cell>
      <Table.Cell>{formatDate(token.createdAt)}</Table.Cell>
      <Table.Cell>{formatDate(token.lastUsedAt)}</Table.Cell>
      <Table.Cell align="end">
        <AlertDialog>
          <Tooltip content={`Revoke ${token.name}`}>
            <AlertDialog.Trigger>
              <Button variant="danger" size="icon-small" aria-label={`Revoke ${token.name}`}>
                <Trash aria-hidden="true" />
              </Button>
            </AlertDialog.Trigger>
          </Tooltip>
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>Revoke {token.name}?</AlertDialog.Title>
              <AlertDialog.Description>
                Any client using this API key loses access to Harbor immediately.
              </AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
              <AlertDialog.Action
                variant="danger"
                onClick={() => {
                  handleRevoke().catch(() => undefined)
                }}
              >
                Revoke API key
              </AlertDialog.Action>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog>
      </Table.Cell>
    </Table.Row>
  )
}

function SessionRow({
  onRevoked,
  session,
}: {
  onRevoked: () => void
  session: OAuthSession
}): ReactElement {
  async function handleRevoke(): Promise<void> {
    try {
      await revokeOAuthSession(session.id)
      toast.success('Session revoked.')
      onRevoked()
    } catch (caught) {
      toast.danger(errorMessage(caught))
    }
  }

  return (
    <Table.Row>
      <Table.Cell>{session.clientName}</Table.Cell>
      <Table.Cell>
        <Inline gap={1}>
          {session.scopes.map((scope) => (
            <Badge key={scope} variant="secondary">
              {scopeLabel(scope)}
            </Badge>
          ))}
        </Inline>
      </Table.Cell>
      <Table.Cell>{formatDate(session.createdAt)}</Table.Cell>
      <Table.Cell>{formatDate(session.lastUsedAt)}</Table.Cell>
      <Table.Cell align="end">
        <AlertDialog>
          <Tooltip content={`Revoke ${session.clientName}`}>
            <AlertDialog.Trigger>
              <Button
                variant="danger"
                size="icon-small"
                aria-label={`Revoke ${session.clientName}`}
              >
                <Trash aria-hidden="true" />
              </Button>
            </AlertDialog.Trigger>
          </Tooltip>
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>Revoke {session.clientName}?</AlertDialog.Title>
              <AlertDialog.Description>
                Any client using this session loses access to Harbor immediately.
              </AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
              <AlertDialog.Action
                variant="danger"
                onClick={() => {
                  handleRevoke().catch(() => undefined)
                }}
              >
                Revoke session
              </AlertDialog.Action>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog>
      </Table.Cell>
    </Table.Row>
  )
}

export function ConnectPage(): ReactElement {
  const [tokens, setTokens] = useState<McpToken[]>([])
  const [sessions, setSessions] = useState<OAuthSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [created, setCreated] = useState<CreatedToken | null>(null)
  const [revision, setRevision] = useState(0)
  const mcpUrl = `${window.location.origin}/mcp`

  useEffect(() => {
    let active = true

    Promise.all([listTokens(), listOAuthSessions()])
      .then(([tokensResponse, sessionsResponse]) => {
        if (active) {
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
  }, [revision])

  function refresh(): void {
    setRevision((current) => current + 1)
  }

  let content: ReactElement

  if (loading) {
    content = <Spinner label="Loading API keys" />
  } else if (tokens.length === 0) {
    content = (
      <Empty variant="outline">
        <Empty.Header>
          <Empty.Media variant="icon">
            <KeyRound aria-hidden="true" />
          </Empty.Media>
          <Empty.Title>No API keys yet</Empty.Title>
          <Empty.Description>
            Create an API key so an MCP client can read or send mail through Harbor.
          </Empty.Description>
        </Empty.Header>
      </Empty>
    )
  } else {
    content = (
      <Table aria-label="API keys">
        <Table.Header>
          <Table.Row>
            <Table.Head>Name</Table.Head>
            <Table.Head>Key</Table.Head>
            <Table.Head>Scopes</Table.Head>
            <Table.Head>Created</Table.Head>
            <Table.Head>Last used</Table.Head>
            <Table.Head align="end">Action</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {tokens.map((token) => (
            <TokenRow key={token.id} token={token} onRevoked={refresh} />
          ))}
        </Table.Body>
      </Table>
    )
  }

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={2}>Connect</Heading>
        <Text tone="muted">
          Create API keys or authorize MCP clients with OAuth to access this Harbor instance.
        </Text>
      </Stack>

      <Card>
        <Stack gap={4}>
          <Card.Header>
            <Card.Title>MCP endpoint</Card.Title>
            <Card.Description>
              Point an MCP client at this URL. It can authenticate with an API key header or through
              OAuth.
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

      <Inline gap={4} justify="between">
        <Heading level={3} size="small">
          API keys
        </Heading>
        <Tooltip content="Create API key">
          <Button
            size="icon"
            aria-label="Create API key"
            onClick={() => {
              setCreateOpen(true)
            }}
          >
            <Plus aria-hidden="true" />
          </Button>
        </Tooltip>
      </Inline>

      {error === null ? null : (
        <Callout variant="danger" role="alert">
          <Callout.Content>
            <Callout.Title>API keys could not be loaded</Callout.Title>
            {error}
          </Callout.Content>
        </Callout>
      )}

      {content}

      <Stack gap={3}>
        <Stack gap={1}>
          <Heading level={3} size="small">
            Sessions
          </Heading>
          <Text size="small" tone="muted">
            MCP clients authorized through OAuth in the browser.
          </Text>
        </Stack>
        {sessions.length === 0 ? (
          <Text tone="muted">No OAuth sessions yet.</Text>
        ) : (
          <Table aria-label="OAuth sessions">
            <Table.Header>
              <Table.Row>
                <Table.Head>Client</Table.Head>
                <Table.Head>Scopes</Table.Head>
                <Table.Head>Created</Table.Head>
                <Table.Head>Last used</Table.Head>
                <Table.Head align="end">Action</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {sessions.map((session) => (
                <SessionRow key={session.id} session={session} onRevoked={refresh} />
              ))}
            </Table.Body>
          </Table>
        )}
      </Stack>

      <CreateTokenDialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false)
        }}
        onCreated={(nextCreated) => {
          setCreateOpen(false)
          setCreated(nextCreated)
          toast.success('API key created.')
          refresh()
        }}
      />
      <CreatedTokenDialog
        created={created}
        onClose={() => {
          setCreated(null)
        }}
      />
    </Stack>
  )
}
