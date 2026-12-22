import { Center, Spinner, toast } from '@dotm4x/ui'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, getSession, logout } from './api/client'
import { AppShell, type PageId } from './components/app-shell'
import { LoginPage } from './components/login-page'
import { AccountsPage } from './pages/accounts-page'
import { ActivityPage } from './pages/activity-page'
import { TokensPage } from './pages/tokens-page'

type SessionState = 'authenticated' | 'anonymous' | 'checking'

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
      page={page}
      onNavigate={setPage}
      onLogout={() => {
        handleLogout().catch(() => undefined)
      }}
    >
      {page === 'accounts' ? <AccountsPage /> : null}
      {page === 'tokens' ? <TokensPage /> : null}
      {page === 'activity' ? <ActivityPage /> : null}
    </AppShell>
  )
}
