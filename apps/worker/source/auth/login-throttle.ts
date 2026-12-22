export interface LoginCheck {
  allowed: boolean
  retryAfterSeconds: number
}

interface AuthStateRow {
  failed_attempts: number
  locked_until: string | null
}

const maxFailedAttempts = 5
const lockoutSeconds = 60

export class LoginThrottle {
  private readonly _sql: SqlStorage

  public constructor(sql: SqlStorage) {
    this._sql = sql
  }

  public check(now: Date): LoginCheck {
    const state = this._read()

    if (state.locked_until === null) {
      return { allowed: true, retryAfterSeconds: 0 }
    }

    const lockedUntil = Date.parse(state.locked_until)

    if (Number.isNaN(lockedUntil) || lockedUntil <= now.getTime()) {
      this._sql.exec('UPDATE auth_state SET locked_until = NULL WHERE id = 1')
      return { allowed: true, retryAfterSeconds: 0 }
    }

    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now.getTime()) / 1000)),
    }
  }

  public recordFailure(now: Date): void {
    const state = this._read()
    const failedAttempts = state.failed_attempts + 1

    if (failedAttempts >= maxFailedAttempts) {
      const lockedUntil = new Date(now.getTime() + lockoutSeconds * 1000).toISOString()
      this._sql.exec(
        'UPDATE auth_state SET failed_attempts = 0, locked_until = ? WHERE id = 1',
        lockedUntil,
      )
      return
    }

    this._sql.exec('UPDATE auth_state SET failed_attempts = ? WHERE id = 1', failedAttempts)
  }

  public reset(): void {
    this._sql.exec('UPDATE auth_state SET failed_attempts = 0, locked_until = NULL WHERE id = 1')
  }

  private _read(): AuthStateRow {
    const rows = this._sql
      .exec('SELECT failed_attempts, locked_until FROM auth_state WHERE id = 1')
      .toArray()

    if (rows.length === 0) {
      return { failed_attempts: 0, locked_until: null }
    }

    const row = rows[0] as unknown as AuthStateRow
    return { failed_attempts: row.failed_attempts, locked_until: row.locked_until }
  }
}
