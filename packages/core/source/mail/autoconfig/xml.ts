import type { DetectedServer, ThunderbirdConfig } from './types'

function readTag(block: string, tag: string): string | null {
  const match = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(block)
  return match?.[1]?.trim() ?? null
}

function applyUsername(template: string | null, email: string): string {
  const localPart = email.slice(0, email.indexOf('@'))

  if (template === null || template.length === 0) {
    return email
  }

  return template
    .replaceAll('%EMAILADDRESS%', email)
    .replaceAll('%EMAILLOCALPART%', localPart)
    .replaceAll('%EMAILDOMAIN%', email.slice(email.indexOf('@') + 1))
}

function parseServer(block: string, email: string): DetectedServer | null {
  const host = readTag(block, 'hostname')
  const portText = readTag(block, 'port')
  const socketType = readTag(block, 'socketType')?.toUpperCase() ?? 'SSL'
  const username = readTag(block, 'username')

  if (host === null || host.length === 0) {
    return null
  }

  const port = portText === null ? Number.NaN : Number.parseInt(portText, 10)

  if (Number.isNaN(port)) {
    return null
  }

  return {
    host,
    port,
    secure: socketType === 'SSL',
    username: applyUsername(username, email),
  }
}

function serverBlocks(xml: string, element: string, type: string): string[] {
  const pattern = new RegExp(
    `<${element}\\b[^>]*\\btype=["']${type}["'][^>]*>([\\s\\S]*?)</${element}>`,
    'gi',
  )
  return [...xml.matchAll(pattern)].map((match) => match[1] ?? '')
}

export function parseThunderbirdConfig(xml: string, email: string): ThunderbirdConfig | null {
  const imap = serverBlocks(xml, 'incomingServer', 'imap')
    .map((block) => parseServer(block, email))
    .find((server): server is DetectedServer => server !== null)

  if (imap === undefined) {
    return null
  }

  const smtpServers = serverBlocks(xml, 'outgoingServer', 'smtp')
    .map((block) => parseServer(block, email))
    .filter((server): server is DetectedServer => server !== null)
  const smtp = smtpServers.find((server) => server.secure) ?? smtpServers[0]

  if (smtp === undefined) {
    return null
  }

  return {
    imap,
    provider: readTag(xml, 'displayName'),
    smtp,
  }
}
