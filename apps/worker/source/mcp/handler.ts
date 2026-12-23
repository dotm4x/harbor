import { createMcpHandler } from '@modelcontextprotocol/server'

import { authenticateBearer } from '../api/helpers'
import type { HarborServices } from '../services'

import { createHarborMcpServer } from './server'

export async function handleMcpRequest(
  request: Request,
  services: HarborServices,
): Promise<Response> {
  const token = await authenticateBearer(request, services)

  if (token === null) {
    const origin = new URL(request.url).origin
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      headers: {
        'content-type': 'application/json',
        'www-authenticate': `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
      },
      status: 401,
    })
  }

  const handler = createMcpHandler(() => createHarborMcpServer(services, token))
  return handler.fetch(request)
}
