import { Center, Spinner, Tabs, toast } from '@dotm4x/ui'
import { Activity, KeyRound, Mail } from '@dotm4x/ui/icons'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, getSession, logout } from './api/client'
import { AppShell } from './components/app-shell'
import { LoginPage } from './components/login-page'
import { AccountsPage } from './pages/accounts-page'
import { ActivityPage } from './pages/activity-page'
import { TokensPage } from './pages/tokens-page'

type SessionState = 'authenticated' | 'anonymous' | 'checking'
type PageId = 'accounts' | 'activity' | 'tokens'

function isPageId(value: string | null): value is PageId {
  return value === 'accounts' || value === 'tokens' || value === 'activity'
}

export function App(): ReactElement {
  const [session, setSession] = useState<SessionState>('checking')
  const [page, setPage] = useState<PageId>('accounts')

  useEffect(() => {
    let active = true

    getSession()
      .then((response) => {
        if (active) {
          setSession(response.authenticated ? 'authenticated' : 'anonymous')
        }
      })
      .catch(() => {
        if (active) {
          setSession('anonymous')
        }
      })

    return () => {
      active = false
    }
  }, [])

  async function handleLogout(): Promise<void> {
    try {
      await logout()
      setSession('anonymous')
    } catch (caught) {
      toast.danger(errorMessage(caught))
    }
  }

  if (session === 'checking') {
    return (
      <Center className="harbor-login">
        <Spinner label="Loading Harbor" />
      </Center>
    )
  }

  if (session === 'anonymous') {
    return (
      <LoginPage
        onAuthenticated={() => {
          setPage('accounts')
          setSession('authenticated')
        }}
      />
    )
  }

  return (
    <AppShell
      onLogout={() => {
        handleLogout().catch(() => undefined)
      }}
    >
      <Tabs
        value={page}
        onValueChange={(value) => {
          if (isPageId(value)) {
            setPage(value)
          }
        }}
      >
        <Tabs.List aria-label="Harbor sections">
          <Tabs.Trigger value="accounts">
            <Mail aria-hidden="true" />
            Mailboxes
          </Tabs.Trigger>
          <Tabs.Trigger value="tokens">
            <KeyRound aria-hidden="true" />
            MCP tokens
          </Tabs.Trigger>
          <Tabs.Trigger value="activity">
            <Activity aria-hidden="true" />
            Activity
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="accounts">
          <AccountsPage />
        </Tabs.Content>
        <Tabs.Content value="tokens">
          <TokensPage />
        </Tabs.Content>
        <Tabs.Content value="activity">
          <ActivityPage />
        </Tabs.Content>
      </Tabs>
    </AppShell>
  )
}
