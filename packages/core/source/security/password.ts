import { toHex } from '../shared/helpers/encoding'

export async function sha256(value: string): Promise<Uint8Array<ArrayBuffer>> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return new Uint8Array(digest)
}

export function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false
  }

  let difference = 0

  for (let index = 0; index < left.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0)
  }

  return difference === 0
}

export async function verifyPassword(candidate: string, expected: string): Promise<boolean> {
  if (expected.length === 0) {
    return false
  }

  const [candidateHash, expectedHash] = await Promise.all([sha256(candidate), sha256(expected)])
  return constantTimeEqual(candidateHash, expectedHash)
}

export async function hashToken(token: string): Promise<string> {
  return toHex(await sha256(token))
}
