import {
  Button,
  Callout,
  Card,
  CopyButton,
  Heading,
  Input,
  InputGroup,
  Select,
  Spinner,
  Stack,
  Text,
  toast,
} from '@dotm4x/ui'
import type { AccountView } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, getSettings, listAccounts, updateSettings } from '../api/client'

const limitOptions = ['10', '20', '50', '100']
const noAccount = 'none'

export function SettingsPage(): ReactElement {
  const [accounts, setAccounts] = useState<AccountView[]>([])
  const [defaultAccountId, setDefaultAccountId] = useState(noAccount)
  const [defaultFolder, setDefaultFolder] = useState('INBOX')
  const [defaultLimit, setDefaultLimit] = useState('20')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const mcpUrl = `${window.location.origin}/mcp`

  useEffect(() => {
    let active = true

    Promise.all([getSettings(), listAccounts()])
      .then(([settingsResponse, accountsResponse]) => {
        if (active) {
          const settings = settingsResponse.settings
          setAccounts(accountsResponse.accounts)
          setDefaultAccountId(settings.defaultAccountId ?? noAccount)
          setDefaultFolder(settings.defaultFolder)
          setDefaultLimit(String(settings.defaultLimit))
          setLoadError(null)
          setLoading(false)
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setLoadError(errorMessage(caught))
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  async function handleSave(): Promise<void> {
    setSaving(true)
    setError(null)

    try {
      const response = await updateSettings({
        defaultAccountId: defaultAccountId === noAccount ? null : defaultAccountId,
        defaultFolder: defaultFolder.trim(),
        defaultLimit: Number(defaultLimit),
      })
      setDefaultAccountId(response.settings.defaultAccountId ?? noAccount)
      setDefaultFolder(response.settings.defaultFolder)
      setDefaultLimit(String(response.settings.defaultLimit))
      toast.success('Settings saved.')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Stack gap={5}>
        <Heading level={2}>Settings</Heading>
        <Spinner label="Loading settings" />
      </Stack>
    )
  }

  if (loadError !== null) {
    return (
      <Stack gap={5}>
        <Heading level={2}>Settings</Heading>
        <Callout variant="danger" role="alert">
          <Callout.Content>
            <Callout.Title>Settings could not be loaded</Callout.Title>
            {loadError}
          </Callout.Content>
        </Callout>
      </Stack>
    )
  }

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={2}>Settings</Heading>
        <Text tone="muted">Defaults and connection details for this Harbor instance.</Text>
      </Stack>

      <Card>
        <Stack gap={4}>
          <Card.Header>
            <Card.Title>Mail defaults</Card.Title>
            <Card.Description>
              Used by MCP tools when a call does not specify an account, folder, or limit.
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <Stack gap={4}>
              <Select
                value={defaultAccountId}
                onValueChange={(value) => {
                  if (value !== null) {
                    setDefaultAccountId(value)
                  }
                }}
                disabled={saving}
              >
                <Select.Label>Default sender</Select.Label>
                <Select.Trigger>
                  <Select.Value placeholder="No default sender" />
                  <Select.Icon />
                </Select.Trigger>
                <Select.Content>
                  <Select.List>
                    <Select.Item value={noAccount}>No default sender</Select.Item>
                    {accounts.map((account) => (
                      <Select.Item key={account.id} value={account.id}>
                        {account.label.length > 0
                          ? `${account.label} (${account.email})`
                          : account.email}
                      </Select.Item>
                    ))}
                  </Select.List>
                </Select.Content>
              </Select>
              <Input
                label="Default folder"
                value={defaultFolder}
                onChange={(event) => {
                  setDefaultFolder(event.target.value)
                }}
                description="Folder used by list, search, read, and delete tools."
                disabled={saving}
                required
              />
              <Select
                value={defaultLimit}
                onValueChange={(value) => {
                  if (value !== null) {
                    setDefaultLimit(value)
                  }
                }}
                disabled={saving}
              >
                <Select.Label>Messages per page</Select.Label>
                <Select.Trigger>
                  <Select.Value placeholder="20" />
                  <Select.Icon />
                </Select.Trigger>
                <Select.Content>
                  <Select.List>
                    {limitOptions.map((option) => (
                      <Select.Item key={option} value={option}>
                        {option} messages
                      </Select.Item>
                    ))}
                  </Select.List>
                </Select.Content>
              </Select>
              {error === null ? null : (
                <Callout variant="danger" role="alert">
                  <Callout.Content>
                    <Callout.Title>Settings could not be saved</Callout.Title>
                    {error}
                  </Callout.Content>
                </Callout>
              )}
            </Stack>
          </Card.Content>
          <Card.Footer>
            <Button
              disabled={saving}
              aria-busy={saving}
              onClick={() => {
                handleSave().catch(() => undefined)
              }}
            >
              {saving ? <Spinner size="small" /> : null}
              Save changes
            </Button>
          </Card.Footer>
        </Stack>
      </Card>

      <Card>
        <Stack gap={4}>
          <Card.Header>
            <Card.Title>Instance</Card.Title>
            <Card.Description>Connection details and secrets of this deployment.</Card.Description>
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
              <Text size="small" tone="muted">
                The dashboard password and signing secret come from Worker secrets (HARBOR_PASSWORD
                and HARBOR_SECRET). Changing HARBOR_SECRET makes saved mailbox passwords unreadable
                and they must be saved again.
              </Text>
            </Stack>
          </Card.Content>
        </Stack>
      </Card>
    </Stack>
  )
}
