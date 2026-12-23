import { Center, Spinner, Tabs, toast } from '@dotm4x/ui'
import { Home, KeyRound, Mail, Settings } from '@dotm4x/ui/icons'
import { type ReactElement, useEffect, useState } from 'react'

import { errorMessage, getSession, logout } from './api/client'
import { AppShell } from './components/app-shell'
import { LoginPage } from './components/login-page'
import type { PageId } from './helpers/pages'
import { applyThemeMode, initialThemeMode, type ThemeMode } from './helpers/theme'
import { AccountsPage } from './pages/accounts-page'
import { ApiKeysPage } from './pages/api-keys-page'
import { OverviewPage } from './pages/overview-page'
import { SettingsPage } from './pages/settings-page'

type SessionState = 'authenticated' | 'anonymous' | 'checking'

function isPageId(value: string | null): value is PageId {
  return (
    value === 'overview' || value === 'mailboxes' || value === 'api-keys' || value === 'settings'
  )
}

export function App(): ReactElement {
  const [session, setSession] = useState<SessionState>('checking')
  const [page, setPage] = useState<PageId>('overview')
  const [theme, setTheme] = useState<ThemeMode>(() => initialThemeMode())

  useEffect(() => {
    applyThemeMode(theme)
  }, [theme])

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
          setPage('overview')
          setSession('authenticated')
        }}
      />
    )
  }

  return (
    <AppShell
      theme={theme}
      onThemeChange={setTheme}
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
          <Tabs.Trigger value="overview">
            <Home aria-hidden="true" />
            Overview
          </Tabs.Trigger>
          <Tabs.Trigger value="mailboxes">
            <Mail aria-hidden="true" />
            Mailboxes
          </Tabs.Trigger>
          <Tabs.Trigger value="api-keys">
            <KeyRound aria-hidden="true" />
            API Keys
          </Tabs.Trigger>
          <Tabs.Trigger value="settings">
            <Settings aria-hidden="true" />
            Settings
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="overview">
          <OverviewPage onNavigate={setPage} />
        </Tabs.Content>
        <Tabs.Content value="mailboxes">
          <AccountsPage />
        </Tabs.Content>
        <Tabs.Content value="api-keys">
          <ApiKeysPage />
        </Tabs.Content>
        <Tabs.Content value="settings">
          <SettingsPage />
        </Tabs.Content>
      </Tabs>
    </AppShell>
  )
}
