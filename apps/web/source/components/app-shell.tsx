import { Button, Container, Heading, Inline, Spacer, Stack, Text } from '@dotm4x/ui'
import { Activity, KeyRound, Mail } from '@dotm4x/ui/icons'
import type { ReactElement, ReactNode } from 'react'

export type PageId = 'accounts' | 'activity' | 'tokens'

export interface AppShellProps {
  children: ReactNode
  onLogout: () => void
  onNavigate: (page: PageId) => void
  page: PageId
}

const navigation: { icon: ReactNode; id: PageId; label: string }[] = [
  { icon: <Mail aria-hidden="true" />, id: 'accounts', label: 'Mailboxes' },
  { icon: <KeyRound aria-hidden="true" />, id: 'tokens', label: 'MCP tokens' },
  { icon: <Activity aria-hidden="true" />, id: 'activity', label: 'Activity' },
]

export function AppShell({ children, onLogout, onNavigate, page }: AppShellProps): ReactElement {
  return (
    <Stack className="harbor-shell" gap={0}>
      <header className="harbor-header">
        <Container size="large">
          <Inline gap={4} justify="between">
            <Stack gap={1}>
              <Heading level={1} size="medium">
                Harbor
              </Heading>
              <Text tone="muted" size="small">
                Every mailbox. One interface.
              </Text>
            </Stack>
            <Inline gap={1}>
              {navigation.map((item) => (
                <Button
                  key={item.id}
                  variant={page === item.id ? 'secondary' : 'ghost'}
                  size="small"
                  onClick={() => {
                    onNavigate(item.id)
                  }}
                >
                  {item.icon}
                  {item.label}
                </Button>
              ))}
              <Spacer />
              <Button variant="ghost" size="small" onClick={onLogout}>
                Sign out
              </Button>
            </Inline>
          </Inline>
        </Container>
      </header>
      <Container size="large" className="harbor-page">
        {children}
      </Container>
    </Stack>
  )
}
