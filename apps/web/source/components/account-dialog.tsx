import {
  Button,
  Callout,
  Dialog,
  Heading,
  Input,
  Select,
  Spinner,
  Stack,
  Switch,
  Text,
} from '@dotm4x/ui'
import type { AccountView, ConnectionTestResult, CreateAccountInput } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { ApiError, createAccount, errorMessage, testConnection, updateAccount } from '../api/client'
import { findPreset, mailPresets } from '../helpers/presets'

export interface AccountDialogProps {
  account: AccountView | null
  onClose: () => void
  onSaved: (message: string) => void
  open: boolean
}

interface FormState {
  active: boolean
  email: string
  fromName: string
  imapHost: string
  imapPort: string
  imapSecure: boolean
  imapUsername: string
  label: string
  password: string
  preset: string
  smtpHost: string
  smtpPort: string
  smtpSecure: boolean
  smtpUsername: string
}

function initialState(account: AccountView | null): FormState {
  if (account === null) {
    const preset = mailPresets[0]

    return {
      active: true,
      email: '',
      fromName: '',
      imapHost: preset?.imapHost ?? '',
      imapPort: String(preset?.imapPort ?? 993),
      imapSecure: preset?.imapSecure ?? true,
      imapUsername: '',
      label: '',
      password: '',
      preset: preset?.id ?? 'custom',
      smtpHost: preset?.smtpHost ?? '',
      smtpPort: String(preset?.smtpPort ?? 465),
      smtpSecure: preset?.smtpSecure ?? true,
      smtpUsername: '',
    }
  }

  return {
    active: account.active,
    email: account.email,
    fromName: account.fromName,
    imapHost: account.imap.host,
    imapPort: String(account.imap.port),
    imapSecure: account.imap.secure,
    imapUsername: account.imap.username,
    label: account.label,
    password: '',
    preset: 'custom',
    smtpHost: account.smtp.host,
    smtpPort: String(account.smtp.port),
    smtpSecure: account.smtp.secure,
    smtpUsername: account.smtp.username,
  }
}

function describeService(name: string, check: { error: string | null; ok: boolean }): string {
  return check.ok ? `${name}: connected` : `${name}: ${check.error ?? 'failed'}`
}

export function AccountDialog({
  account,
  onClose,
  onSaved,
  open,
}: AccountDialogProps): ReactElement {
  const [form, setForm] = useState<FormState>(() => initialState(account))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null)

  useEffect(() => {
    if (open) {
      setForm(initialState(account))
      setError(null)
      setTestResult(null)
    }
  }, [account, open])

  function update<K extends keyof FormState>(key: K, value: FormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function applyPreset(id: string | null): void {
    if (id === null) {
      return
    }

    const preset = findPreset(id)

    if (preset === undefined) {
      update('preset', id)
      return
    }

    setForm((current) => ({
      ...current,
      imapHost: preset.imapHost,
      imapPort: String(preset.imapPort),
      imapSecure: preset.imapSecure,
      preset: preset.id,
      smtpHost: preset.smtpHost,
      smtpPort: String(preset.smtpPort),
      smtpSecure: preset.smtpSecure,
    }))
  }

  function payload(): Omit<CreateAccountInput, 'password'> {
    const email = form.email.trim()
    const imapUsername = form.imapUsername.trim().length > 0 ? form.imapUsername.trim() : email
    const smtpUsername = form.smtpUsername.trim().length > 0 ? form.smtpUsername.trim() : email

    return {
      active: form.active,
      email,
      fromName: form.fromName.trim(),
      imap: {
        host: form.imapHost.trim(),
        port: Number(form.imapPort),
        secure: form.imapSecure,
        username: imapUsername,
      },
      label: form.label.trim(),
      smtp: {
        host: form.smtpHost.trim(),
        port: Number(form.smtpPort),
        secure: form.smtpSecure,
        username: smtpUsername,
      },
    }
  }

  async function handleSave(): Promise<void> {
    setSaving(true)
    setError(null)

    try {
      const base = payload()

      if (account === null) {
        await createAccount({ ...base, password: form.password })
        onSaved('Mailbox added.')
      } else {
        await updateAccount(account.id, {
          ...base,
          ...(form.password.length > 0 ? { password: form.password } : {}),
        })
        onSaved('Mailbox updated.')
      }
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  async function handleTest(): Promise<void> {
    setTesting(true)
    setError(null)
    setTestResult(null)

    try {
      const base = payload()
      const response = await testConnection({
        email: base.email,
        imap: base.imap,
        smtp: base.smtp,
        ...(form.password.length > 0 ? { password: form.password } : {}),
        ...(account === null ? {} : { accountId: account.id }),
      })
      setTestResult(response.result)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : errorMessage(caught))
    } finally {
      setTesting(false)
    }
  }

  const busy = saving || testing
  const title = account === null ? 'Add mailbox' : 'Edit mailbox'
  const description =
    account === null
      ? 'Connect an IMAP and SMTP account. The password is encrypted before it is stored.'
      : 'Update the account settings. Leave the password empty to keep the saved one.'

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) {
          onClose()
        }
      }}
    >
      <Dialog.Content size="large">
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
        </Dialog.Header>
        <Stack gap={5}>
          <Stack gap={3}>
            <Heading level={3} size="small">
              Account
            </Heading>
            <Select value={form.preset} onValueChange={applyPreset} disabled={busy}>
              <Select.Label>Provider preset</Select.Label>
              <Select.Trigger>
                <Select.Value placeholder="Choose a provider" />
                <Select.Icon />
              </Select.Trigger>
              <Select.Content>
                <Select.List>
                  {mailPresets.map((preset) => (
                    <Select.Item key={preset.id} value={preset.id}>
                      {preset.label}
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Content>
            </Select>
            <Input
              label="Email address (required)"
              type="email"
              value={form.email}
              onChange={(event) => {
                update('email', event.target.value)
              }}
              autoComplete="email"
              required
            />
            <Input
              label="Name"
              value={form.label}
              onChange={(event) => {
                update('label', event.target.value)
              }}
              description="Shown in the dashboard and to agents."
            />
            <Input
              label="Sender name"
              value={form.fromName}
              onChange={(event) => {
                update('fromName', event.target.value)
              }}
            />
            <Input
              label="Password or app password (required)"
              type="password"
              value={form.password}
              onChange={(event) => {
                update('password', event.target.value)
              }}
              autoComplete="new-password"
              description={
                account === null
                  ? 'Most providers require an app password when two-factor authentication is enabled.'
                  : 'Leave empty to keep the saved password.'
              }
              required={account === null}
            />
          </Stack>

          <Stack gap={3} className="harbor-section">
            <Heading level={3} size="small">
              Incoming mail (IMAP)
            </Heading>
            <Input
              label="Host (required)"
              value={form.imapHost}
              onChange={(event) => {
                update('imapHost', event.target.value)
              }}
              required
            />
            <Input
              label="Port (required)"
              type="number"
              value={form.imapPort}
              onChange={(event) => {
                update('imapPort', event.target.value)
              }}
              required
            />
            <Switch
              label="Use implicit TLS"
              description="On for port 993. Off to use STARTTLS on port 143."
              checked={form.imapSecure}
              onChange={(event) => {
                update('imapSecure', event.target.checked)
              }}
            />
            <Input
              label="IMAP username"
              value={form.imapUsername}
              placeholder={form.email}
              onChange={(event) => {
                update('imapUsername', event.target.value)
              }}
              description="Defaults to the email address."
            />
          </Stack>

          <Stack gap={3} className="harbor-section">
            <Heading level={3} size="small">
              Outgoing mail (SMTP)
            </Heading>
            <Input
              label="Host (required)"
              value={form.smtpHost}
              onChange={(event) => {
                update('smtpHost', event.target.value)
              }}
              required
            />
            <Input
              label="Port (required)"
              type="number"
              value={form.smtpPort}
              onChange={(event) => {
                update('smtpPort', event.target.value)
              }}
              required
            />
            <Switch
              label="Use implicit TLS"
              description="On for port 465. Off to use STARTTLS on port 587."
              checked={form.smtpSecure}
              onChange={(event) => {
                update('smtpSecure', event.target.checked)
              }}
            />
            <Input
              label="SMTP username"
              value={form.smtpUsername}
              placeholder={form.email}
              onChange={(event) => {
                update('smtpUsername', event.target.value)
              }}
              description="Defaults to the email address."
            />
          </Stack>

          <Stack gap={3} className="harbor-section">
            <Switch
              label="Account active"
              description="Inactive accounts are skipped by the mail tools."
              checked={form.active}
              onChange={(event) => {
                update('active', event.target.checked)
              }}
            />
            {testResult === null ? null : (
              <Callout variant={testResult.imap.ok && testResult.smtp.ok ? 'success' : 'danger'}>
                <Callout.Content>
                  <Callout.Title>
                    {testResult.imap.ok && testResult.smtp.ok
                      ? 'Connection works'
                      : 'Connection failed'}
                  </Callout.Title>
                  <Stack gap={1}>
                    <Text>{describeService('IMAP', testResult.imap)}</Text>
                    <Text>{describeService('SMTP', testResult.smtp)}</Text>
                  </Stack>
                </Callout.Content>
              </Callout>
            )}
            {error === null ? null : (
              <Callout variant="danger" role="alert">
                <Callout.Content>
                  <Callout.Title>The mailbox could not be saved</Callout.Title>
                  {error}
                </Callout.Content>
              </Callout>
            )}
          </Stack>
        </Stack>
        <Dialog.Footer>
          <Dialog.Close disabled={busy}>Cancel</Dialog.Close>
          <Button
            variant="outline"
            disabled={busy}
            aria-busy={testing}
            onClick={() => {
              handleTest().catch(() => undefined)
            }}
          >
            {testing ? <Spinner size="small" /> : null}
            Test connection
          </Button>
          <Button
            disabled={busy}
            aria-busy={saving}
            onClick={() => {
              handleSave().catch(() => undefined)
            }}
          >
            {saving ? <Spinner size="small" /> : null}
            {account === null ? 'Add mailbox' : 'Save changes'}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  )
}
