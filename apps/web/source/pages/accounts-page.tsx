import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  Card,
  Empty,
  Heading,
  Inline,
  Spinner,
  Stack,
  Text,
  toast,
} from '@dotm4x/ui'
import { Mail } from '@dotm4x/ui/icons'
import type { AccountView } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { deleteAccount, errorMessage, listAccounts, setDefaultAccount } from '../api/client'
import { AccountDialog } from '../components/account-dialog'

function serverSummary(host: string, port: number, secure: boolean): string {
  return `${host}:${String(port)} (${secure ? 'TLS' : 'STARTTLS'})`
}

interface AccountCardProps {
  account: AccountView
  defaultAccountId: string | null
  onChanged: () => void
  onEdit: (account: AccountView) => void
}

function AccountCard({ account, defaultAccountId, onChanged, onEdit }: AccountCardProps) {
  const isDefault = account.id === defaultAccountId

  async function handleMakeDefault(): Promise<void> {
    try {
      await setDefaultAccount(account.id)
      toast.success('Default sender updated.')
      onChanged()
    } catch (caught) {
      toast.danger(errorMessage(caught))
    }
  }

  async function handleDelete(): Promise<void> {
    try {
      await deleteAccount(account.id)
      toast.success('Mailbox removed.')
      onChanged()
    } catch (caught) {
      toast.danger(errorMessage(caught))
    }
  }

  return (
    <Card>
      <Stack gap={4}>
        <Card.Header>
          <Inline gap={2} justify="between">
            <Stack gap={1}>
              <Card.Title>{account.label.length > 0 ? account.label : account.email}</Card.Title>
              <Card.Description>{account.email}</Card.Description>
            </Stack>
            <Inline gap={1}>
              {isDefault ? <Badge variant="success">Default sender</Badge> : null}
              <Badge variant={account.active ? 'secondary' : 'outline'}>
                {account.active ? 'Active' : 'Inactive'}
              </Badge>
            </Inline>
          </Inline>
        </Card.Header>
        <Card.Content>
          <Stack gap={1}>
            <Text size="small">
              <Text weight="medium">IMAP</Text>{' '}
              {serverSummary(account.imap.host, account.imap.port, account.imap.secure)}
            </Text>
            <Text size="small">
              <Text weight="medium">SMTP</Text>{' '}
              {serverSummary(account.smtp.host, account.smtp.port, account.smtp.secure)}
            </Text>
            <Text size="small" tone="muted">
              {account.hasPassword ? 'Password saved and encrypted.' : 'No password saved.'}
            </Text>
          </Stack>
        </Card.Content>
        <Card.Footer>
          <Inline gap={2}>
            {isDefault ? null : (
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  handleMakeDefault().catch(() => undefined)
                }}
              >
                Set as default
              </Button>
            )}
            <Button
              variant="outline"
              size="small"
              onClick={() => {
                onEdit(account)
              }}
            >
              Edit
            </Button>
            <AlertDialog>
              <AlertDialog.Trigger>
                <Button variant="danger" size="small">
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
          </Inline>
        </Card.Footer>
      </Stack>
    </Card>
  )
}

export function AccountsPage(): ReactElement {
  const [accounts, setAccounts] = useState<AccountView[]>([])
  const [defaultAccountId, setDefaultAccountId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AccountView | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true

    listAccounts()
      .then((response) => {
        if (active) {
          setAccounts(response.accounts)
          setDefaultAccountId(response.defaultAccountId)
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

  function openCreate(): void {
    setEditing(null)
    setDialogOpen(true)
  }

  function openEdit(account: AccountView): void {
    setEditing(account)
    setDialogOpen(true)
  }

  let content: ReactElement

  if (loading) {
    content = <Spinner label="Loading mailboxes" />
  } else if (accounts.length === 0) {
    content = (
      <Empty variant="outline">
        <Empty.Header>
          <Empty.Media variant="icon">
            <Mail aria-hidden="true" />
          </Empty.Media>
          <Empty.Title>No mailboxes yet</Empty.Title>
          <Empty.Description>Add an IMAP and SMTP account to start using Harbor.</Empty.Description>
        </Empty.Header>
        <Empty.Content>
          <Button
            onClick={() => {
              openCreate()
            }}
          >
            Add mailbox
          </Button>
        </Empty.Content>
      </Empty>
    )
  } else {
    content = (
      <Stack gap={4}>
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            defaultAccountId={defaultAccountId}
            onChanged={refresh}
            onEdit={openEdit}
          />
        ))}
      </Stack>
    )
  }

  return (
    <Stack gap={5}>
      <Inline gap={4} justify="between">
        <Stack gap={1}>
          <Heading level={2}>Mailboxes</Heading>
          <Text tone="muted">Connect the mail accounts Harbor reads from and sends through.</Text>
        </Stack>
        <Button
          onClick={() => {
            openCreate()
          }}
        >
          Add mailbox
        </Button>
      </Inline>

      {error === null ? null : (
        <Callout variant="danger" role="alert">
          <Callout.Content>
            <Callout.Title>Mailboxes could not be loaded</Callout.Title>
            {error}
          </Callout.Content>
        </Callout>
      )}

      {content}

      <AccountDialog
        account={editing}
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false)
        }}
        onSaved={(message) => {
          setDialogOpen(false)
          toast.success(message)
          refresh()
        }}
      />
    </Stack>
  )
}
