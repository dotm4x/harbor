export interface Migration {
  id: string
  statements: string[]
}

const migrations: Migration[] = [
  {
    id: '0001_initial',
    statements: [
      `CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        from_name TEXT NOT NULL DEFAULT '',
        imap_host TEXT NOT NULL,
        imap_port INTEGER NOT NULL,
        imap_secure INTEGER NOT NULL,
        imap_username TEXT NOT NULL,
        smtp_host TEXT NOT NULL,
        smtp_port INTEGER NOT NULL,
        smtp_secure INTEGER NOT NULL,
        smtp_username TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS account_secrets (
        account_id TEXT PRIMARY KEY,
        encrypted TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS mcp_tokens (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        prefix TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        scopes TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_used_at TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS audit_log (
        id TEXT PRIMARY KEY,
        occurred_at TEXT NOT NULL,
        action TEXT NOT NULL,
        actor TEXT NOT NULL,
        account_id TEXT,
        summary TEXT NOT NULL,
        detail TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS audit_log_occurred_at ON audit_log (occurred_at DESC)`,
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS auth_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TEXT
      )`,
      `INSERT OR IGNORE INTO auth_state (id, failed_attempts, locked_until) VALUES (1, 0, NULL)`,
    ],
  },
]

export function applyMigrations(sql: SqlStorage): void {
  sql.exec(`CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`)
  const applied = new Set(
    sql
      .exec('SELECT id FROM _migrations')
      .toArray()
      .map((row) => (row as unknown as { id: string }).id),
  )

  for (const migration of migrations) {
    if (applied.has(migration.id)) {
      continue
    }

    for (const statement of migration.statements) {
      sql.exec(statement)
    }

    sql.exec(
      'INSERT INTO _migrations (id, applied_at) VALUES (?, ?)',
      migration.id,
      new Date().toISOString(),
    )
  }
}
