import { AlertDialog, Button, Container, Heading, Inline, Stack, Text, Tooltip } from '@dotm4x/ui'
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
            <AlertDialog>
              <Tooltip content="Sign out">
                <AlertDialog.Trigger>
                  <Button variant="ghost" size="icon" aria-label="Sign out">
                    <LogOut aria-hidden="true" />
                  </Button>
                </AlertDialog.Trigger>
              </Tooltip>
              <AlertDialog.Content>
                <AlertDialog.Header>
                  <AlertDialog.Title>Sign out?</AlertDialog.Title>
                  <AlertDialog.Description>
                    Signing in again is needed to use Harbor.
                  </AlertDialog.Description>
                </AlertDialog.Header>
                <AlertDialog.Footer>
                  <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
                  <AlertDialog.Action onClick={onLogout}>Sign out</AlertDialog.Action>
                </AlertDialog.Footer>
              </AlertDialog.Content>
            </AlertDialog>
          </Inline>
        </Container>
      </header>
      <Container size="large" className="harbor-page">
        {children}
      </Container>
    </Stack>
  )
}
