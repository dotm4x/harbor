export interface AuditEntry {
  accountId: string | null
  action: string
  actor: string
  detail: string | null
  id: string
  occurredAt: string
  summary: string
}

export interface AuditRecordInput {
  action: string
  actor: string
  summary: string
  accountId?: string | null
  detail?: string | null
}

export interface AuditRepository {
  append(entry: AuditEntry): Promise<void>
  list(limit: number): Promise<AuditEntry[]>
}

export class AuditService {
  private readonly _repository: AuditRepository

  public constructor(repository: AuditRepository) {
    this._repository = repository
  }

  public async record(input: AuditRecordInput): Promise<void> {
    await this._repository.append({
      accountId: input.accountId ?? null,
      action: input.action,
      actor: input.actor,
      detail: input.detail ?? null,
      id: crypto.randomUUID(),
      occurredAt: new Date().toISOString(),
      summary: input.summary,
    })
  }

  public async list(limit = 50): Promise<AuditEntry[]> {
    return this._repository.list(Math.min(Math.max(limit, 1), 200))
  }
}
