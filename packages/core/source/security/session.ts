import { encodeUtf8, fromBase64Url, toBase64Url } from '../shared/helpers/encoding'

import { constantTimeEqual } from './password'

export class SessionSigner {
  private readonly _key: CryptoKey

  public constructor(key: CryptoKey) {
    this._key = key
  }

  public async create(now: Date, ttlSeconds: number): Promise<string> {
    const expiresAt = Math.floor(now.getTime() / 1000) + ttlSeconds
    const payload = String(expiresAt)
    const signature = await this._sign(payload)
    return `${payload}.${toBase64Url(signature)}`
  }

  public async verify(token: string, now: Date): Promise<boolean> {
    const separator = token.indexOf('.')

    if (separator <= 0) {
      return false
    }

    const payload = token.slice(0, separator)
    const signature = token.slice(separator + 1)
    const expiresAt = Number(payload)

    if (!Number.isInteger(expiresAt) || expiresAt <= Math.floor(now.getTime() / 1000)) {
      return false
    }

    let provided: Uint8Array

    try {
      provided = fromBase64Url(signature)
    } catch {
      return false
    }

    return constantTimeEqual(provided, await this._sign(payload))
  }

  private async _sign(payload: string): Promise<Uint8Array<ArrayBuffer>> {
    const signature = await crypto.subtle.sign('HMAC', this._key, encodeUtf8(payload))
    return new Uint8Array(signature)
  }
}
