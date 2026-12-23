import { describe, expect, it } from 'vitest'

import {
  constantTimeEqual,
  CredentialVault,
  deriveKeys,
  hashToken,
  SessionSigner,
  verifyPassword,
} from '../source/index'

describe('security primitives', () => {
  it('encrypts and decrypts credentials bound to their account id', async () => {
    const keys = await deriveKeys('a-very-long-secret-for-tests')
    const vault = new CredentialVault(keys.vaultKey)
    const encrypted = await vault.encrypt('app-password', 'account-1')

    expect(encrypted).not.toContain('app-password')
    await expect(vault.decrypt(encrypted, 'account-1')).resolves.toBe('app-password')
    await expect(vault.decrypt(encrypted, 'account-2')).rejects.toThrow(/decrypted/)
  })

  it('fails decryption when the secret changes', async () => {
    const first = await deriveKeys('a-very-long-secret-for-tests')
    const second = await deriveKeys('another-long-secret-for-tests')
    const encrypted = await new CredentialVault(first.vaultKey).encrypt('secret', 'account-1')
    const otherVault = new CredentialVault(second.vaultKey)

    await expect(otherVault.decrypt(encrypted, 'account-1')).rejects.toThrow(/decrypted/)
  })

  it('verifies passwords and tokens in constant time', async () => {
    await expect(verifyPassword('correct', 'correct')).resolves.toBe(true)
    await expect(verifyPassword('wrong', 'correct')).resolves.toBe(false)
    await expect(verifyPassword('anything', '')).resolves.toBe(false)
    expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true)
    expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false)
    expect(await hashToken('token')).toHaveLength(64)
  })

  it('creates and verifies expiring session tokens', async () => {
    const keys = await deriveKeys('a-very-long-secret-for-tests')
    const signer = new SessionSigner(keys.sessionKey)
    const now = new Date('2026-01-01T00:00:00Z')
    const token = await signer.create(now, 60)

    await expect(signer.verify(token, now)).resolves.toBe(true)
    await expect(signer.verify(token, new Date('2026-01-01T00:01:01Z'))).resolves.toBe(false)
    await expect(signer.verify(`${token}tampered`, now)).resolves.toBe(false)
    await expect(signer.verify('not-a-token', now)).resolves.toBe(false)
  })
})
