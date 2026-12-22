import type { AuditEntry, AuditRepository } from '@harbor/core'

interface AuditRow {
  account_id: string | null
  action: string
  actor: string
  detail: string | null
  id: string
  occurred_at: string
  summary: string
}

function toEntry(row: AuditRow): AuditEntry {
  return {
    accountId: row.account_id,
    action: row.action,
    actor: row.actor,
    detail: row.detail,
    id: row.id,
    occurredAt: row.occurred_at,
    summary: row.summary,
  }
}

export class SqlAuditRepository implements AuditRepository {
  private readonly _sql: SqlStorage

  public constructor(sql: SqlStorage) {
    this._sql = sql
  }

  public append(entry: AuditEntry): Promise<void> {
    this._sql.exec(
      `INSERT INTO audit_log (id, occurred_at, action, actor, account_id, summary, detail)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      entry.id,
      entry.occurredAt,
      entry.action,
      entry.actor,
      entry.accountId,
      entry.summary,
      entry.detail,
    )
    return Promise.resolve()
  }

  public list(limit: number): Promise<AuditEntry[]> {
    const rows = this._sql
      .exec('SELECT * FROM audit_log ORDER BY occurred_at DESC LIMIT ?', limit)
      .toArray()
    return Promise.resolve(rows.map((row) => toEntry(row as unknown as AuditRow)))
  }
}
