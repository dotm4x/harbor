import { Button, Container, Heading, Inline, Stack, Text } from '@dotm4x/ui'
import { LogOut } from '@dotm4x/ui/icons'
import type { ReactElement, ReactNode } from 'react'

export interface AppShellProps {
  children: ReactNode
  onLogout: () => void
}

export function AppShell({ children, onLogout }: AppShellProps): ReactElement {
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
            <Button variant="ghost" size="small" onClick={onLogout}>
              <LogOut aria-hidden="true" />
              Sign out
            </Button>
          </Inline>
        </Container>
      </header>
      <Container size="large" className="harbor-page">
        {children}
      </Container>
    </Stack>
  )
}
