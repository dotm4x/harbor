import { HarborError } from '../shared/errors'
import { encodeUtf8 } from '../shared/helpers/encoding'

export interface HarborKeys {
  sessionKey: CryptoKey
  vaultKey: CryptoKey
}

async function deriveKeyBytes(secret: string, info: string): Promise<Uint8Array<ArrayBuffer>> {
  const baseKey = await crypto.subtle.importKey('raw', encodeUtf8(secret), 'HKDF', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encodeUtf8('harbor:v1'),
      info: encodeUtf8(info),
    },
    baseKey,
    256,
  )
  return new Uint8Array(bits)
}

export async function deriveKeys(secret: string): Promise<HarborKeys> {
  if (secret.trim().length < 16) {
    throw new HarborError('configuration', 'HARBOR_SECRET must be at least 16 characters long.')
  }

  const [vaultBytes, sessionBytes] = await Promise.all([
    deriveKeyBytes(secret, 'vault'),
    deriveKeyBytes(secret, 'session'),
  ])
  const [vaultKey, sessionKey] = await Promise.all([
    crypto.subtle.importKey('raw', vaultBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']),
    crypto.subtle.importKey('raw', sessionBytes, { name: 'HMAC', hash: 'SHA-256' }, false, [
      'sign',
    ]),
  ])
  return { sessionKey, vaultKey }
}
