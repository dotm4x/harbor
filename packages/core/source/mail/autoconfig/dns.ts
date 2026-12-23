import type { FetchLike } from './types'

const dohEndpoint = 'https://cloudflare-dns.com/dns-query'

interface DohAnswer {
  data?: string
  type?: number
}

interface DohResponse {
  Answer?: DohAnswer[]
}

async function queryDoh(
  name: string,
  type: 'A' | 'AAAA' | 'MX' | 'SRV',
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<DohAnswer[]> {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    const url = `${dohEndpoint}?name=${encodeURIComponent(name)}&type=${type}`
    const response = await fetchImpl(url, {
      headers: { accept: 'application/dns-json' },
      signal: controller.signal,
    })

    if (!response.ok) {
      return []
    }

    const body = (await response.json()) as DohResponse
    return Array.isArray(body.Answer) ? body.Answer : []
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

function cleanHost(value: string): string {
  return value.trim().replace(/\.$/, '').toLowerCase()
}

export async function resolveMx(
  domain: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<string[]> {
  const answers = await queryDoh(domain, 'MX', fetchImpl, timeoutMs)
  const records = answers
    .filter((answer) => typeof answer.data === 'string')
    .map((answer) => {
      const parts = (answer.data ?? '').trim().split(/\s+/)
      return { host: cleanHost(parts[parts.length - 1] ?? ''), preference: Number(parts[0] ?? 0) }
    })
    .filter((record) => record.host.length > 0)
    .sort((left, right) => left.preference - right.preference)
  return [...new Set(records.map((record) => record.host))]
}

export interface SrvRecord {
  port: number
  target: string
}

export async function resolveSrv(
  domain: string,
  service: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<SrvRecord | null> {
  const answers = await queryDoh(`_${service}._tcp.${domain}`, 'SRV', fetchImpl, timeoutMs)
  const records = answers
    .filter((answer) => typeof answer.data === 'string')
    .map((answer) => {
      const parts = (answer.data ?? '').trim().split(/\s+/)
      return {
        port: Number(parts[2] ?? 0),
        priority: Number(parts[0] ?? 0),
        target: cleanHost(parts[3] ?? ''),
        weight: Number(parts[1] ?? 0),
      }
    })
    .filter((record) => record.target.length > 0 && record.port > 0)
    .sort((left, right) => left.priority - right.priority || right.weight - left.weight)

  const first = records[0]
  return first === undefined ? null : { port: first.port, target: first.target }
}

export async function hostResolves(
  host: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<boolean> {
  const [ipv4, ipv6] = await Promise.all([
    queryDoh(host, 'A', fetchImpl, timeoutMs),
    queryDoh(host, 'AAAA', fetchImpl, timeoutMs),
  ])
  return [...ipv4, ...ipv6].some((answer) => answer.type === 1 || answer.type === 28)
}
