import type { Account, AccountRepository } from '@harbor/core'

interface AccountRow {
  active: number
  created_at: string
  email: string
  from_name: string
  id: string
  imap_host: string
  imap_port: number
  imap_secure: number
  imap_username: string
  label: string
  smtp_host: string
  smtp_port: number
  smtp_secure: number
  smtp_username: string
  updated_at: string
}

interface SecretRow {
  encrypted: string
}

function toAccount(row: AccountRow): Account {
  return {
    active: row.active === 1,
    createdAt: row.created_at,
    email: row.email,
    fromName: row.from_name,
    id: row.id,
    imap: {
      host: row.imap_host,
      port: row.imap_port,
      secure: row.imap_secure === 1,
      username: row.imap_username,
    },
    label: row.label,
    smtp: {
      host: row.smtp_host,
      port: row.smtp_port,
      secure: row.smtp_secure === 1,
      username: row.smtp_username,
    },
    updatedAt: row.updated_at,
  }
}

export class SqlAccountRepository implements AccountRepository {
  private readonly _sql: SqlStorage

  public constructor(sql: SqlStorage) {
    this._sql = sql
  }

  public create(account: Account): Promise<void> {
    this._sql.exec(
      `INSERT INTO accounts (
        id, email, label, from_name,
        imap_host, imap_port, imap_secure, imap_username,
        smtp_host, smtp_port, smtp_secure, smtp_username,
        active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      account.id,
      account.email,
      account.label,
      account.fromName,
      account.imap.host,
      account.imap.port,
      account.imap.secure ? 1 : 0,
      account.imap.username,
      account.smtp.host,
      account.smtp.port,
      account.smtp.secure ? 1 : 0,
      account.smtp.username,
      account.active ? 1 : 0,
      account.createdAt,
      account.updatedAt,
    )
    return Promise.resolve()
  }

  public deleteSecret(accountId: string): Promise<void> {
    this._sql.exec('DELETE FROM account_secrets WHERE account_id = ?', accountId)
    return Promise.resolve()
  }

  public find(id: string): Promise<Account | null> {
    const rows = this._sql.exec('SELECT * FROM accounts WHERE id = ?', id).toArray()

    if (rows.length === 0) {
      return Promise.resolve(null)
    }

    return Promise.resolve(toAccount(rows[0] as unknown as AccountRow))
  }

  public list(): Promise<Account[]> {
    const rows = this._sql.exec('SELECT * FROM accounts ORDER BY created_at ASC').toArray()
    return Promise.resolve(rows.map((row) => toAccount(row as unknown as AccountRow)))
  }

  public readSecret(accountId: string): Promise<string | null> {
    const rows = this._sql
      .exec('SELECT encrypted FROM account_secrets WHERE account_id = ?', accountId)
      .toArray()

    if (rows.length === 0) {
      return Promise.resolve(null)
    }

    return Promise.resolve((rows[0] as unknown as SecretRow).encrypted)
  }

  public remove(id: string): Promise<void> {
    this._sql.exec('DELETE FROM accounts WHERE id = ?', id)
    return Promise.resolve()
  }

  public update(account: Account): Promise<void> {
    this._sql.exec(
      `UPDATE accounts SET
        email = ?, label = ?, from_name = ?,
        imap_host = ?, imap_port = ?, imap_secure = ?, imap_username = ?,
        smtp_host = ?, smtp_port = ?, smtp_secure = ?, smtp_username = ?,
        active = ?, updated_at = ?
      WHERE id = ?`,
      account.email,
      account.label,
      account.fromName,
      account.imap.host,
      account.imap.port,
      account.imap.secure ? 1 : 0,
      account.imap.username,
      account.smtp.host,
      account.smtp.port,
      account.smtp.secure ? 1 : 0,
      account.smtp.username,
      account.active ? 1 : 0,
      account.updatedAt,
      account.id,
    )
    return Promise.resolve()
  }

  public writeSecret(accountId: string, encrypted: string, updatedAt: string): Promise<void> {
    this._sql.exec(
      `INSERT INTO account_secrets (account_id, encrypted, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET encrypted = excluded.encrypted, updated_at = excluded.updated_at`,
      accountId,
      encrypted,
      updatedAt,
    )
    return Promise.resolve()
  }
}
