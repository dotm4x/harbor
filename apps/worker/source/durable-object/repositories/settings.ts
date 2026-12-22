import type { SettingsRepository } from '@harbor/core'

interface SettingRow {
  value: string
}

export class SqlSettingsRepository implements SettingsRepository {
  private readonly _sql: SqlStorage

  public constructor(sql: SqlStorage) {
    this._sql = sql
  }

  public get(key: string): Promise<string | null> {
    const rows = this._sql.exec('SELECT value FROM settings WHERE key = ?', key).toArray()

    if (rows.length === 0) {
      return Promise.resolve(null)
    }

    return Promise.resolve((rows[0] as unknown as SettingRow).value)
  }

  public set(key: string, value: string): Promise<void> {
    this._sql.exec(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      key,
      value,
    )
    return Promise.resolve()
  }
}
