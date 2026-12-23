import { HarborDO } from './durable-object/harbor-do'
import type { Env } from './env'

export { HarborDO }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (
      url.pathname === '/mcp' ||
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/oauth/') ||
      url.pathname.startsWith('/.well-known/')
    ) {
      const stub = env.HARBOR.get(env.HARBOR.idFromName('harbor'))
      return stub.fetch(request)
    }

    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
