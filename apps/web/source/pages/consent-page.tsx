import {
  Avatar,
  Button,
  Callout,
  Card,
  Center,
  Heading,
  Inline,
  PasswordInput,
  Spinner,
  Stack,
  Text,
} from '@dotm4x/ui'
import type { TokenScope } from '@harbor/core'
import { type ReactElement, useEffect, useState } from 'react'

import { decideOAuthConsent, errorMessage, getOAuthConsent, getSession, login } from '../api/client'
import type { OAuthConsentInfo } from '../api/client'
import { PermissionsPicker } from '../components/permissions-picker'
import { clientIcon } from '../helpers/client-icon'

export function ConsentPage(): ReactElement {
  const [id] = useState(() => new URLSearchParams(window.location.search).get('id'))
  const [info, setInfo] = useState<OAuthConsentInfo | null>(null)
  const [authenticated, setAuthenticated] = useState(false)
  const [selectedScopes, setSelectedScopes] = useState<TokenScope[]>([])
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (id === null) {
      setError('The authorization request is missing an id.')
      setLoading(false)
      return () => undefined
    }

    let active = true

    Promise.all([getOAuthConsent(id), getSession()])
      .then(([consent, session]) => {
        if (active) {
          setInfo(consent)
          setSelectedScopes(consent.scopes)
          setAuthenticated(session.authenticated)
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
  }, [id])

  async function handleLogin(): Promise<void> {
    setBusy(true)
    setError(null)

    try {
      await login(password)
      setAuthenticated(true)
      setPassword('')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function handleDecision(decision: 'approve' | 'deny'): Promise<void> {
    if (id === null) {
      return
    }

    if (decision === 'approve' && selectedScopes.length === 0) {
      setError('Select at least one permission.')
      return
    }

    setBusy(true)
    setError(null)

    try {
      const response = await decideOAuthConsent(
        id,
        decision,
        decision === 'approve' ? selectedScopes : undefined,
      )
      window.location.assign(response.redirectUrl)
    } catch (caught) {
      setError(errorMessage(caught))
      setBusy(false)
    }
  }

  return (
    <Center className="harbor-login">
      <Card className="harbor-consent-card">
        <Card.Content>
          <Stack gap={4}>
            <Stack gap={1}>
              <Heading level={1} size="medium">
                Harbor
              </Heading>
              <Text tone="muted">Authorize an MCP client</Text>
            </Stack>

            {loading ? <Spinner label="Loading authorization request" /> : null}

            {error === null ? null : (
              <Callout variant="danger" role="alert">
                <Callout.Content>
                  <Callout.Title>Authorization could not continue</Callout.Title>
                  {error}
                </Callout.Content>
              </Callout>
            )}

            {!loading && info !== null ? (
              <Inline gap={3} align="center">
                <Avatar size="large">
                  {info.logoUrl === null ? null : (
                    <Avatar.Image src={info.logoUrl} alt={info.clientName} />
                  )}
                  <Avatar.Fallback>{clientIcon(info.clientName)}</Avatar.Fallback>
                </Avatar>
                <Stack gap={1}>
                  <Heading level={2} size="medium">
                    {info.clientName}
                  </Heading>
                  <Text size="small" tone="muted">
                    Will return to {info.redirectHost}
                  </Text>
                </Stack>
              </Inline>
            ) : null}

            {!loading && info !== null && !authenticated ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  handleLogin().catch(() => undefined)
                }}
              >
                <Stack gap={3}>
                  <Text>Sign in to review this request.</Text>
                  <PasswordInput
                    label="Password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                    }}
                    autoComplete="current-password"
                    required
                  />
                  <Button type="submit" disabled={busy} aria-busy={busy}>
                    {busy ? <Spinner size="small" /> : null}
                    Sign in
                  </Button>
                </Stack>
              </form>
            ) : null}

            {!loading && info !== null && authenticated ? (
              <Stack gap={4}>
                <Text tone="muted">This client wants to access your Harbor instance.</Text>
                <PermissionsPicker
                  title="Permissions"
                  allowedScopes={info.scopes}
                  scopes={selectedScopes}
                  onChange={setSelectedScopes}
                />
                <Inline gap={2} justify="end">
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      handleDecision('deny').catch(() => undefined)
                    }}
                  >
                    Deny
                  </Button>
                  <Button
                    disabled={busy}
                    aria-busy={busy}
                    onClick={() => {
                      handleDecision('approve').catch(() => undefined)
                    }}
                  >
                    {busy ? <Spinner size="small" /> : null}
                    Allow access
                  </Button>
                </Inline>
              </Stack>
            ) : null}
          </Stack>
        </Card.Content>
      </Card>
    </Center>
  )
}
