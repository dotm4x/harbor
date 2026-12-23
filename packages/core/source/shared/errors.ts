export type HarborErrorCode =
  | 'auth'
  | 'conflict'
  | 'configuration'
  | 'forbidden'
  | 'not_found'
  | 'rate_limited'
  | 'upstream'
  | 'validation'

const statusByCode: { [code in HarborErrorCode]: number } = {
  auth: 401,
  conflict: 409,
  configuration: 500,
  forbidden: 403,
  not_found: 404,
  rate_limited: 429,
  upstream: 502,
  validation: 400,
}

export class HarborError extends Error {
  public readonly code: HarborErrorCode
  public readonly status: number

  public constructor(code: HarborErrorCode, message: string) {
    super(message)
    this.name = 'HarborError'
    this.code = code
    this.status = statusByCode[code]
  }
}

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
