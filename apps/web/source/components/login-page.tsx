import { Button, Callout, Card, Center, Heading, Input, Spinner, Stack, Text } from '@dotm4x/ui'
import { type ReactElement, useState } from 'react'

import { ApiError, login } from '../api/client'

export interface LoginPageProps {
  onAuthenticated: () => void
}

export function LoginPage({ onAuthenticated }: LoginPageProps): ReactElement {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(): Promise<void> {
    setSubmitting(true)
    setError(null)

    try {
      await login(password)
      onAuthenticated()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Sign in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Center className="harbor-login">
      <Card className="harbor-login-card">
        <Card.Content>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              handleSubmit().catch(() => undefined)
            }}
          >
            <Stack gap={4}>
              <Stack gap={1}>
                <Heading level={1} size="large">
                  Harbor
                </Heading>
                <Text tone="muted">Every mailbox. One interface.</Text>
              </Stack>
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                }}
                autoComplete="current-password"
                required
              />
              {error === null ? null : (
                <Callout variant="danger" role="alert">
                  <Callout.Content>
                    <Callout.Title>Sign in failed</Callout.Title>
                    {error}
                  </Callout.Content>
                </Callout>
              )}
              <Button type="submit" disabled={submitting} aria-busy={submitting}>
                {submitting ? <Spinner size="small" /> : null}
                Sign in
              </Button>
            </Stack>
          </form>
        </Card.Content>
      </Card>
    </Center>
  )
}
