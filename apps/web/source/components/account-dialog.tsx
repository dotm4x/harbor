import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  Dialog,
  Heading,
  Inline,
  Input,
  Item,
  PasswordInput,
  Spinner,
  Stack,
  Switch,
  Text,
} from '@dotm4x/ui'
import type {
  AccountView,
  ConnectionTestResult,
  CreateAccountInput,
  DetectedMailConfig,
} from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import {
  ApiError,
  createAccount,
  deleteAccount,
  detectMailSettings,
  errorMessage,
  setDefaultAccount,
  testConnection,
  updateAccount,
} from '../api/client'

export interface AccountDialogProps {
  account: AccountView | null
  hasDefault: boolean
  isDefault: boolean
  onClose: () => void
  onSaved: (message: string) => void
  open: boolean
}

interface FormState {
  active: boolean
  email: string
  imapHost: string
  imapPort: string
  imapSecure: boolean
  imapUsername: string
  name: string
  password: string
  smtpHost: string
  smtpPort: string
  smtpSecure: boolean
  smtpUsername: string
}

function initialState(account: AccountView | null): FormState {
  if (account === null) {
    return {
      active: true,
      email: '',
      imapHost: '',
      imapPort: '993',
      imapSecure: true,
      imapUsername: '',
      name: '',
      password: '',
      smtpHost: '',
      smtpPort: '465',
      smtpSecure: true,
      smtpUsername: '',
    }
  }

  return {
    active: account.active,
    email: account.email,
    imapHost: account.imap.host,
    imapPort: String(account.imap.port),
    imapSecure: account.imap.secure,
    imapUsername: account.imap.username,
    name: account.fromName.length > 0 ? account.fromName : account.label,
    password: '',
    smtpHost: account.smtp.host,
    smtpPort: String(account.smtp.port),
    smtpSecure: account.smtp.secure,
    smtpUsername: account.smtp.username,
  }
}

function describeService(name: string, check: { error: string | null; ok: boolean }): string {
  return check.ok ? `${name}: connected` : `${name}: ${check.error ?? 'failed'}`
}

function securityLabel(secure: boolean): string {
  return secure ? 'TLS' : 'STARTTLS'
}

interface ServerSummaryProps {
  server: { host: string; port: number; secure: boolean; username: string }
}

function ServerSummary({ server }: ServerSummaryProps): ReactElement {
  return (
    <Item.Group variant="boxed">
      <Item>
        <Item.Content>
          <Item.Title>Server</Item.Title>
          <Item.Description>{server.host}</Item.Description>
        </Item.Content>
      </Item>
      <Item>
        <Item.Content>
          <Item.Title>Username</Item.Title>
          <Item.Description>{server.username}</Item.Description>
        </Item.Content>
      </Item>
      <Item>
        <Item.Content>
          <Item.Title>Port</Item.Title>
          <Item.Description>
            {String(server.port)} · {securityLabel(server.secure)}
          </Item.Description>
        </Item.Content>
      </Item>
    </Item.Group>
  )
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isAuthError(message: string): boolean {
  return /auth|credential|invalid login|535\b|5\.7\.8|AUTHENTICATIONFAILED/i.test(message)
}

export function AccountDialog({
  account,
  hasDefault,
  isDefault,
  onClose,
  onSaved,
  open,
}: AccountDialogProps): ReactElement {
  const [form, setForm] = useState<FormState>(() => initialState(account))
  const [manual, setManual] = useState(account !== null)
  const [makeDefault, setMakeDefault] = useState(account === null ? !hasDefault : isDefault)
  const [detecting, setDetecting] = useState(false)
  const [detectionAttempted, setDetectionAttempted] = useState(false)
  const [detected, setDetected] = useState<DetectedMailConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null)

  useEffect(() => {
    if (open) {
      setForm(initialState(account))
      setManual(account !== null)
      setMakeDefault(account === null ? !hasDefault : isDefault)
      setDetecting(false)
      setDetectionAttempted(false)
      setDetected(null)
      setError(null)
      setTestResult(null)
    }
  }, [account, hasDefault, isDefault, open])

  useEffect(() => {
    if (manual) {
      setDetecting(false)
      return () => undefined
    }

    const email = form.email.trim()

    if (!emailPattern.test(email)) {
      setDetected(null)
      setDetectionAttempted(false)
      setDetecting(false)
      return () => undefined
    }

    let active = true
    setDetecting(true)
    setDetectionAttempted(false)

    const timer = setTimeout(() => {
      detectMailSettings(email)
        .then((response) => {
          if (!active) {
            return
          }

          setDetecting(false)
          setDetectionAttempted(true)
          setDetected(response.config)

          if (response.config !== null) {
            setForm((current) => ({
              ...current,
              imapHost: response.config?.imap.host ?? current.imapHost,
              imapPort: String(response.config?.imap.port ?? current.imapPort),
              imapSecure: response.config?.imap.secure ?? current.imapSecure,
              imapUsername: response.config?.imap.username ?? current.imapUsername,
              smtpHost: response.config?.smtp.host ?? current.smtpHost,
              smtpPort: String(response.config?.smtp.port ?? current.smtpPort),
              smtpSecure: response.config?.smtp.secure ?? current.smtpSecure,
              smtpUsername: response.config?.smtp.username ?? current.smtpUsername,
            }))
          }
        })
        .catch(() => {
          if (active) {
            setDetecting(false)
            setDetectionAttempted(true)
            setDetected(null)
          }
        })
    }, 450)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [form.email, manual])

  function update<K extends keyof FormState>(key: K, value: FormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function payload(): Omit<CreateAccountInput, 'password'> {
    const email = form.email.trim()
    const name = form.name.trim()
    const imapUsername = form.imapUsername.trim().length > 0 ? form.imapUsername.trim() : email
    const smtpUsername = form.smtpUsername.trim().length > 0 ? form.smtpUsername.trim() : email

    return {
      active: form.active,
      email,
      fromName: name,
      imap: {
        host: form.imapHost.trim(),
        port: Number(form.imapPort),
        secure: form.imapSecure,
        username: imapUsername,
      },
      label: name,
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
        const created = await createAccount({ ...base, password: form.password })

        if (makeDefault) {
          await setDefaultAccount(created.account.id)
        }

        onSaved('Mailbox added.')
      } else {
        await updateAccount(account.id, {
          ...base,
          ...(form.password.length > 0 ? { password: form.password } : {}),
        })

        if (makeDefault !== isDefault) {
          await setDefaultAccount(makeDefault ? account.id : null)
        }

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

  async function handleDelete(): Promise<void> {
    if (account === null) {
      return
    }

    try {
      await deleteAccount(account.id)
      onSaved('Mailbox removed.')
    } catch (caught) {
      setError(errorMessage(caught))
    }
  }

  const busy = saving || testing
  const authFailure =
    testResult !== null &&
    [testResult.imap, testResult.smtp].some(
      (check) => !check.ok && check.error !== null && isAuthError(check.error),
    )
  const emailValid = emailPattern.test(form.email.trim())
  const showManualFields = manual || (detectionAttempted && detected === null)
  const showDetected = !manual && detected !== null && !detecting
  const statusBadge = showDetected ? (
    <Badge variant="success">Auto-detected</Badge>
  ) : (
    <Badge variant="outline">Manual</Badge>
  )

  let detectionStatus: ReactElement | null = null

  if (detecting) {
    detectionStatus = (
      <Inline gap={2}>
        <Spinner size="small" />
        <Text size="small" tone="muted">
          Detecting mail settings…
        </Text>
      </Inline>
    )
  } else if (!manual && detectionAttempted && detected === null) {
    detectionStatus = (
      <Callout variant="warning">
        <Callout.Content>
          <Callout.Title>Mail settings were not auto-detected</Callout.Title>
          Enter the IMAP and SMTP servers manually below.
        </Callout.Content>
      </Callout>
    )
  } else if (showDetected) {
    detectionStatus = (
      <Text size="small" tone="muted">
        {detected.provider ?? 'Provider'} · settings detected from your email address.
      </Text>
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) {
          onClose()
        }
      }}
    >
      <Dialog.Content size="medium">
        <Dialog.Header>
          <Dialog.Title>Email</Dialog.Title>
          <Dialog.Description>
            {account === null ? 'Connect to an email account' : 'Update this email account'}
          </Dialog.Description>
        </Dialog.Header>
        <Stack gap={4}>
          <Stack gap={3}>
            <Input
              label="Name"
              value={form.name}
              onChange={(event) => {
                update('name', event.target.value)
              }}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(event) => {
                update('email', event.target.value)
              }}
              autoComplete="email"
              required
              error={
                form.email.length > 0 && !emailValid ? 'Enter a valid email address.' : undefined
              }
            />
            <PasswordInput
              label="Password"
              value={form.password}
              onChange={(event) => {
                update('password', event.target.value)
              }}
              autoComplete="new-password"
              required={account === null}
              description={
                account === null
                  ? 'Most providers require an app password when two-factor authentication is enabled.'
                  : 'Leave empty to keep the saved password.'
              }
            />
          </Stack>

          <Text size="small" tone="muted">
            IMAP and SMTP details will be auto-detected from your service provider when possible.
          </Text>

          <Switch
            label="Auto-detect server settings"
            description="Turn off to enter the IMAP and SMTP servers manually."
            checked={!manual}
            onChange={(event) => {
              setManual(!event.target.checked)
            }}
          />

          {detectionStatus}

          {showDetected ? (
            <Stack gap={4}>
              <Stack gap={2}>
                <Inline gap={2} justify="between">
                  <Heading level={3} size="small">
                    IMAP settings
                  </Heading>
                  {statusBadge}
                </Inline>
                <ServerSummary server={detected.imap} />
              </Stack>
              <Stack gap={2}>
                <Inline gap={2} justify="between">
                  <Heading level={3} size="small">
                    SMTP settings
                  </Heading>
                  {statusBadge}
                </Inline>
                <ServerSummary server={detected.smtp} />
              </Stack>
            </Stack>
          ) : null}

          {showManualFields ? (
            <Stack gap={4}>
              <Stack gap={3}>
                <Heading level={3} size="small">
                  IMAP settings
                </Heading>
                <Input
                  label="Server (required)"
                  value={form.imapHost}
                  onChange={(event) => {
                    update('imapHost', event.target.value)
                  }}
                  required
                />
                <Input
                  label="Username"
                  value={form.imapUsername}
                  placeholder={form.email}
                  onChange={(event) => {
                    update('imapUsername', event.target.value)
                  }}
                  description="Defaults to the email address."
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
              </Stack>
              <Stack gap={3}>
                <Heading level={3} size="small">
                  SMTP settings
                </Heading>
                <Input
                  label="Server (required)"
                  value={form.smtpHost}
                  onChange={(event) => {
                    update('smtpHost', event.target.value)
                  }}
                  required
                />
                <Input
                  label="Username"
                  value={form.smtpUsername}
                  placeholder={form.email}
                  onChange={(event) => {
                    update('smtpUsername', event.target.value)
                  }}
                  description="Defaults to the email address."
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
              </Stack>
            </Stack>
          ) : null}

          <Stack gap={3}>
            <Switch
              label="Default sender"
              description="Use this account when a tool does not name one."
              checked={makeDefault}
              onChange={(event) => {
                setMakeDefault(event.target.checked)
              }}
            />
            {account === null ? null : (
              <Switch
                label="Account active"
                description="Inactive accounts are skipped by the mail tools."
                checked={form.active}
                onChange={(event) => {
                  update('active', event.target.checked)
                }}
              />
            )}
          </Stack>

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
                  {authFailure ? (
                    <Text size="small">
                      Check that IMAP and SMTP access are enabled in the provider, that the password
                      is an app password when two-factor authentication is on, and that the server
                      names match the account. Zoho accounts on a custom domain usually need
                      imappro.zoho.com and smtppro.zoho.com.
                    </Text>
                  ) : null}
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
        <Dialog.Footer>
          {account === null ? null : (
            <AlertDialog>
              <AlertDialog.Trigger>
                <Button variant="danger" size="small" disabled={busy}>
                  Remove
                </Button>
              </AlertDialog.Trigger>
              <AlertDialog.Content>
                <AlertDialog.Header>
                  <AlertDialog.Title>Remove {account.email}?</AlertDialog.Title>
                  <AlertDialog.Description>
                    The account configuration and its encrypted password are deleted from Harbor.
                    Mail on the provider is not touched.
                  </AlertDialog.Description>
                </AlertDialog.Header>
                <AlertDialog.Footer>
                  <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
                  <AlertDialog.Action
                    variant="danger"
                    onClick={() => {
                      handleDelete().catch(() => undefined)
                    }}
                  >
                    Remove mailbox
                  </AlertDialog.Action>
                </AlertDialog.Footer>
              </AlertDialog.Content>
            </AlertDialog>
          )}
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
            {account === null ? 'Connect account' : 'Save changes'}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  )
}
