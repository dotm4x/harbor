import { describe, expect, it } from 'vitest'

import { formatClientName } from '../source/index'

describe('OAuth client display names', () => {
  it('uses known names for popular agents and clients', () => {
    expect(formatClientName('opencode')).toBe('OpenCode')
    expect(formatClientName('claude-code')).toBe('Claude Code')
    expect(formatClientName('CURSOR')).toBe('Cursor')
    expect(formatClientName('mcp-remote')).toBe('MCP Remote')
    expect(formatClientName('visual studio code')).toBe('Visual Studio Code')
  })

  it('capitalizes unknown lowercase names and preserves mixed-case names', () => {
    expect(formatClientName('my custom agent')).toBe('My Custom Agent')
    expect(formatClientName('Acme Agent')).toBe('Acme Agent')
    expect(formatClientName('')).toBe('MCP client')
  })
})
