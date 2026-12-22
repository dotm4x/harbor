import { describe, expect, it } from 'vitest'

import { detectMailConfig, type FetchLike, parseThunderbirdConfig } from '../source/index'

const zohoXml = `<?xml version="1.0"?>
<clientConfig version="1.1">
  <emailProvider id="zoho.com">
    <domain>zoho.com</domain>
    <displayName>Zoho Mail - US</displayName>
    <incomingServer type="imap">
      <hostname>imap.zoho.com</hostname>
      <port>993</port>
      <socketType>SSL</socketType>
      <username>%EMAILADDRESS%</username>
      <authentication>password-cleartext</authentication>
    </incomingServer>
    <outgoingServer type="smtp">
      <hostname>smtp.zoho.com</hostname>
      <port>465</port>
      <socketType>SSL</socketType>
      <username>%EMAILADDRESS%</username>
    </outgoingServer>
    <outgoingServer type="smtp">
      <hostname>smtp.zoho.com</hostname>
      <port>587</port>
      <socketType>STARTTLS</socketType>
      <username>%EMAILADDRESS%</username>
    </outgoingServer>
  </emailProvider>
</clientConfig>`

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  })
}

function notFound(): Response {
  return new Response('Not Found', { status: 404 })
}

function fakeFetch(handler: (url: string) => Response | null): FetchLike {
  return (input) => {
    const response = handler(input)
    return Promise.resolve(response ?? notFound())
  }
}

describe('mail autoconfig', () => {
  it('parses Thunderbird autoconfig XML and fills the email placeholders', () => {
    const config = parseThunderbirdConfig(zohoXml, 'max@dotm4x.com')

    expect(config).not.toBeNull()
    expect(config?.provider).toBe('Zoho Mail - US')
    expect(config?.imap).toEqual({
      host: 'imap.zoho.com',
      port: 993,
      secure: true,
      username: 'max@dotm4x.com',
    })
    expect(config?.smtp).toEqual({
      host: 'smtp.zoho.com',
      port: 465,
      secure: true,
      username: 'max@dotm4x.com',
    })
  })

  it('detects a custom domain hosted at Zoho through its MX records', async () => {
    const fetchImpl = fakeFetch((url) => {
      if (url === 'https://autoconfig.thunderbird.net/v1.1/zoho.com') {
        return new Response(zohoXml, { status: 200 })
      }

      if (url.includes('type=MX')) {
        return jsonResponse({
          Answer: [
            { data: '10 mx.zoho.com.', type: 15 },
            { data: '20 mx2.zoho.com.', type: 15 },
          ],
        })
      }

      return null
    })

    const config = await detectMailConfig('max@dotm4x.com', { fetchImpl })

    expect(config?.source).toBe('mx-ispdb')
    expect(config?.imap.host).toBe('imappro.zoho.com')
    expect(config?.smtp.host).toBe('smtppro.zoho.com')
    expect(config?.imap.username).toBe('max@dotm4x.com')
  })

  it('uses SRV records when the domain publishes them', async () => {
    const fetchImpl = fakeFetch((url) => {
      if (url.includes('name=_imaps._tcp.example.org&type=SRV')) {
        return jsonResponse({ Answer: [{ data: '0 1 993 imap.example.org.', type: 33 }] })
      }

      if (url.includes('name=_submission._tcp.example.org&type=SRV')) {
        return jsonResponse({ Answer: [{ data: '0 1 587 smtp.example.org.', type: 33 }] })
      }

      return null
    })

    const config = await detectMailConfig('me@example.org', { fetchImpl })

    expect(config?.source).toBe('srv')
    expect(config?.imap).toEqual({
      host: 'imap.example.org',
      port: 993,
      secure: true,
      username: 'me@example.org',
    })
    expect(config?.smtp).toEqual({
      host: 'smtp.example.org',
      port: 587,
      secure: false,
      username: 'me@example.org',
    })
  })

  it('falls back to imap and smtp host names that resolve', async () => {
    const fetchImpl = fakeFetch((url) => {
      if (url.includes('name=imap.example.net&type=A')) {
        return jsonResponse({ Answer: [{ data: '203.0.113.10', type: 1 }] })
      }

      if (url.includes('name=smtp.example.net&type=A')) {
        return jsonResponse({ Answer: [{ data: '203.0.113.20', type: 1 }] })
      }

      return null
    })

    const config = await detectMailConfig('me@example.net', { fetchImpl })

    expect(config?.source).toBe('guess')
    expect(config?.imap.host).toBe('imap.example.net')
    expect(config?.smtp.host).toBe('smtp.example.net')
    expect(config?.smtp.port).toBe(465)
  })

  it('returns null for an invalid email address', async () => {
    const config = await detectMailConfig('not-an-email', { fetchImpl: fakeFetch(() => null) })
    expect(config).toBeNull()
  })
})
