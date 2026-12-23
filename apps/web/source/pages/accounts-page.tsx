import {
  Badge,
  Button,
  Callout,
  Heading,
  Inline,
  Item,
  Spinner,
  Stack,
  Text,
  toast,
  Tooltip,
} from '@dotm4x/ui'
import { Mail, Plus } from '@dotm4x/ui/icons'
import type { AccountView } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, listAccounts } from '../api/client'
import { AccountDialog } from '../components/account-dialog'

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
    content = <Spinner label="Loading accounts" />
  } else if (error !== null) {
    content = (
      <Callout variant="danger" role="alert">
        <Callout.Content>
          <Callout.Title>Accounts could not be loaded</Callout.Title>
          {error}
        </Callout.Content>
      </Callout>
    )
  } else {
    content = (
      <Stack gap={6}>
        {accounts.length === 0 ? (
          <Text tone="muted">No accounts connected yet.</Text>
        ) : (
          <Item.Group variant="boxed" title="Your accounts">
            {accounts.map((account) => (
              <Item
                key={account.id}
                render={
                  <button
                    type="button"
                    onClick={() => {
                      openEdit(account)
                    }}
                  />
                }
              >
                <Item.Media>
                  <Mail aria-hidden="true" />
                </Item.Media>
                <Item.Content>
                  <Item.Title>
                    {account.label.length > 0 ? account.label : account.email}
                  </Item.Title>
                  <Item.Description>{account.email}</Item.Description>
                </Item.Content>
                <Item.Actions>
                  {account.id === defaultAccountId ? (
                    <Badge variant="success">Default</Badge>
                  ) : null}
                  {account.active ? null : <Badge variant="outline">Inactive</Badge>}
                  <Item.Indicator />
                </Item.Actions>
              </Item>
            ))}
          </Item.Group>
        )}

        <Item.Group variant="boxed" title="Connect an account">
          <Item
            render={
              <button
                type="button"
                onClick={() => {
                  openCreate()
                }}
              />
            }
          >
            <Item.Media>
              <Mail aria-hidden="true" />
            </Item.Media>
            <Item.Content>
              <Item.Title>Email server</Item.Title>
              <Item.Description>IMAP and SMTP</Item.Description>
            </Item.Content>
            <Item.Actions>
              <Item.Indicator />
            </Item.Actions>
          </Item>
        </Item.Group>
      </Stack>
    )
  }

  return (
    <Stack gap={5}>
      <Inline gap={4} justify="between">
        <Stack gap={1}>
          <Heading level={2}>Mailboxes</Heading>
          <Text tone="muted">Connect the email accounts Harbor reads from and sends through.</Text>
        </Stack>
        <Tooltip content="Add mailbox">
          <Button
            size="icon"
            aria-label="Add mailbox"
            onClick={() => {
              openCreate()
            }}
          >
            <Plus aria-hidden="true" />
          </Button>
        </Tooltip>
      </Inline>

      {content}

      <AccountDialog
        account={editing}
        hasDefault={defaultAccountId !== null}
        isDefault={editing !== null && editing.id === defaultAccountId}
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
