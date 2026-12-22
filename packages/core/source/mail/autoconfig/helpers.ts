import type { ThunderbirdConfig } from './types'

export const harborConfigAliases: { [mxHost: string]: string[] } = {
  'aspmx.l.google.com': ['gmail.com'],
  'gmail-smtp-in.l.google.com': ['gmail.com'],
  'mail.protection.outlook.com': ['outlook.com', 'hotmail.com'],
  'mx.zoho.com': ['zoho.com'],
  'mx2.zoho.com': ['zoho.com'],
  'mx3.zoho.com': ['zoho.com'],
  'mxa.mailgun.org': [],
  'mxb.mailgun.org': [],
}

const consumerZohoDomain = /(^|\.)(zoho|zohomail)\.(com|eu|in|com\.au|jp|ca|sa)$/

function proHost(host: string): string {
  if (host.startsWith('imap.zoho.')) {
    return host.replace('imap.zoho.', 'imappro.zoho.')
  }

  if (host.startsWith('smtp.zoho.')) {
    return host.replace('smtp.zoho.', 'smtppro.zoho.')
  }

  return host
}

export function applyDomainOverrides(domain: string, config: ThunderbirdConfig): ThunderbirdConfig {
  if (consumerZohoDomain.test(domain)) {
    return config
  }

  return {
    ...config,
    imap: { ...config.imap, host: proHost(config.imap.host) },
    smtp: { ...config.smtp, host: proHost(config.smtp.host) },
  }
}
