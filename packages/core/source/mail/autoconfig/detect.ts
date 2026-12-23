import { hostResolves, resolveMx, resolveSrv } from './dns'
import { applyDomainOverrides, harborConfigAliases } from './helpers'
import type { DetectedMailConfig, DetectedServer, FetchLike } from './types'
import { parseThunderbirdConfig } from './xml'

const ispdbBaseUrl = 'https://autoconfig.thunderbird.net/v1.1/'
const defaultTimeoutMs = 3000
const maxXmlLength = 200_000

export interface DetectOptions {
  fetchImpl?: FetchLike
  timeoutMs?: number
}

async function fetchConfigXml(
  url: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<string | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetchImpl(url, {
      headers: { accept: 'application/xml, text/xml;q=0.9, */*;q=0.1' },
      signal: controller.signal,
    })

    if (!response.ok) {
      return null
    }

    const text = await response.text()

    if (text.length === 0 || text.length > maxXmlLength) {
      return null
    }

    return text
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function tryIspdb(
  domain: string,
  email: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<{ provider: string | null; imap: DetectedServer; smtp: DetectedServer } | null> {
  const xml = await fetchConfigXml(
    `${ispdbBaseUrl}${encodeURIComponent(domain)}`,
    fetchImpl,
    timeoutMs,
  )

  if (xml === null) {
    return null
  }

  return parseThunderbirdConfig(xml, email)
}

function providerDomains(mxHost: string): string[] {
  const labels = mxHost.split('.')
  const parent = labels.length > 2 ? labels.slice(-2).join('.') : mxHost
  const candidates = [mxHost, parent, ...(harborConfigAliases[mxHost] ?? [])]
  return [...new Set(candidates)]
}

function mailDomain(email: string): string {
  return email.slice(email.lastIndexOf('@') + 1).toLowerCase()
}

export async function detectMailConfig(
  email: string,
  options: DetectOptions = {},
): Promise<DetectedMailConfig | null> {
  const normalizedEmail = email.trim().toLowerCase()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return null
  }

  const domain = mailDomain(normalizedEmail)
  const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis)
  const timeoutMs = options.timeoutMs ?? defaultTimeoutMs

  const direct = await tryIspdb(domain, normalizedEmail, fetchImpl, timeoutMs)

  if (direct !== null) {
    return { ...applyDomainOverrides(domain, direct), source: 'ispdb' }
  }

  const mxHosts = await resolveMx(domain, fetchImpl, timeoutMs)
  const tried = new Set<string>([domain])

  for (const mxHost of mxHosts) {
    for (const candidate of providerDomains(mxHost)) {
      if (tried.has(candidate)) {
        continue
      }

      tried.add(candidate)
      const fromProvider = await tryIspdb(candidate, normalizedEmail, fetchImpl, timeoutMs)

      if (fromProvider !== null) {
        return { ...applyDomainOverrides(domain, fromProvider), source: 'mx-ispdb' }
      }
    }
  }

  for (const url of [
    `https://autoconfig.${domain}/mail/config-v1.1.xml?emailaddress=${encodeURIComponent(normalizedEmail)}`,
    `https://${domain}/.well-known/autoconfig/mail/config-v1.1.xml?emailaddress=${encodeURIComponent(normalizedEmail)}`,
  ]) {
    const xml = await fetchConfigXml(url, fetchImpl, timeoutMs)

    if (xml !== null) {
      const parsed = parseThunderbirdConfig(xml, normalizedEmail)

      if (parsed !== null) {
        return { ...parsed, source: 'autoconfig' }
      }
    }
  }

  const [imaps, imap, submissions, submission] = await Promise.all([
    resolveSrv(domain, 'imaps', fetchImpl, timeoutMs),
    resolveSrv(domain, 'imap', fetchImpl, timeoutMs),
    resolveSrv(domain, 'submissions', fetchImpl, timeoutMs),
    resolveSrv(domain, 'submission', fetchImpl, timeoutMs),
  ])
  const imapRecord = imaps ?? imap
  const smtpRecord = submissions ?? submission

  if (imapRecord !== null && smtpRecord !== null) {
    return {
      imap: {
        host: imapRecord.target,
        port: imapRecord.port,
        secure: imaps !== null,
        username: normalizedEmail,
      },
      provider: null,
      smtp: {
        host: smtpRecord.target,
        port: smtpRecord.port,
        secure: submissions !== null,
        username: normalizedEmail,
      },
      source: 'srv',
    }
  }

  const imapHost = await firstResolvingHost(
    [`imap.${domain}`, `mail.${domain}`],
    fetchImpl,
    timeoutMs,
  )
  const smtpHost = await firstResolvingHost(
    [`smtp.${domain}`, `mail.${domain}`],
    fetchImpl,
    timeoutMs,
  )

  if (imapHost !== null && smtpHost !== null) {
    return {
      imap: { host: imapHost, port: 993, secure: true, username: normalizedEmail },
      provider: null,
      smtp: { host: smtpHost, port: 465, secure: true, username: normalizedEmail },
      source: 'guess',
    }
  }

  return null
}

async function firstResolvingHost(
  candidates: string[],
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<string | null> {
  const results = await Promise.all(
    candidates.map(async (host) => ({
      host,
      present: await hostResolves(host, fetchImpl, timeoutMs),
    })),
  )
  return results.find((result) => result.present)?.host ?? null
}
