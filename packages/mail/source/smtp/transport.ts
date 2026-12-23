import { connect as netConnect } from 'node:net'
import { connect as tlsConnect } from 'node:tls'

import type { MailCredentials } from '@harbor/core'
import nodemailer, { type Transporter } from 'nodemailer'

export function createSmtpTransporter(config: MailCredentials): Transporter {
  const { host, port, secure, username } = config.smtp

  return nodemailer.createTransport({
    auth: {
      pass: config.password,
      user: username,
    },
    // Workers refuses implicit TLS when nodemailer connects to the resolved address,
    // so open the socket by hostname ourselves.
    getSocket(_options, callback) {
      const socket = secure
        ? tlsConnect({ host, port, rejectUnauthorized: true, servername: host })
        : netConnect({ host, port })
      const readyEvent = secure ? 'secureConnect' : 'connect'

      socket.once(readyEvent, () => {
        if (secure) {
          callback(null, { connection: socket, secured: true })
        } else {
          callback(null, { connection: socket })
        }
      })
      socket.once('error', (error: Error) => {
        callback(error, false)
      })
    },
    host,
    port,
    requireTLS: !secure,
    secure,
    tls: { rejectUnauthorized: true },
  })
}
