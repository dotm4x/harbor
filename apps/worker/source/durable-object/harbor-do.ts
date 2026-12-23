import { DurableObject } from 'cloudflare:workers'

import { createApiApp } from '../api/app'
import type { Env } from '../env'
import { createServices, type HarborServices } from '../services'

import { applyMigrations } from './migrations'

export class HarborDO extends DurableObject<Env> {
  private readonly _app: ReturnType<typeof createApiApp>
  private readonly _sql: SqlStorage
  private _services: Promise<HarborServices> | undefined

  public constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this._sql = ctx.storage.sql
    applyMigrations(this._sql)
    this._app = createApiApp({ getServices: () => this._getServices() })
  }

  public async fetch(request: Request): Promise<Response> {
    return this._app.fetch(request, this.env)
  }

  private _getServices(): Promise<HarborServices> {
    this._services ??= createServices(this.env, this._sql)
    return this._services
  }
}
