import type { McpToken } from '@harbor/core'
import { McpServer } from '@modelcontextprotocol/server'

import type { HarborServices } from '../services'

import { registerTools } from './tools'

export function createHarborMcpServer(services: HarborServices, token: McpToken): McpServer {
  const server = new McpServer({ name: 'harbor', version: '0.1.0' })
  registerTools(server, services, token)
  return server
}
