import { HarborError } from '../shared/errors'
import {
  concatBytes,
  decodeUtf8,
  encodeUtf8,
  fromBase64Url,
  toBase64Url,
} from '../shared/helpers/encoding'

const vaultVersion = 'v1.'

export class CredentialVault {
  private readonly _key: CryptoKey

  public constructor(key: CryptoKey) {
    this._key = key
  }

  public async encrypt(plaintext: string, aad: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: encodeUtf8(aad) },
      this._key,
      encodeUtf8(plaintext),
    )
    return `${vaultVersion}${toBase64Url(concatBytes(iv, new Uint8Array(ciphertext)))}`
  }

  public async decrypt(payload: string, aad: string): Promise<string> {
    if (!payload.startsWith(vaultVersion)) {
      throw new HarborError('configuration', 'Stored credentials use an unsupported format.')
    }

    const bytes = fromBase64Url(payload.slice(vaultVersion.length))
    const iv = bytes.slice(0, 12)
    const body = bytes.slice(12)

    try {
      const plaintext = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: encodeUtf8(aad) },
        this._key,
        body,
      )
      return decodeUtf8(new Uint8Array(plaintext))
    } catch {
      throw new HarborError(
        'configuration',
        'Stored credentials could not be decrypted. Check HARBOR_SECRET.',
      )
    }
  }
}
