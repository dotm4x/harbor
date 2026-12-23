const knownClientNames: { [key: string]: string } = {
  '5ire': '5ire',
  aider: 'Aider',
  'amazon q': 'Amazon Q',
  antigravity: 'Google Antigravity',
  bolt: 'Bolt',
  chatbox: 'Chatbox',
  chatgpt: 'ChatGPT',
  'chatgpt desktop': 'ChatGPT',
  'cherry studio': 'Cherry Studio',
  claude: 'Claude',
  'claude code': 'Claude Code',
  'claude desktop': 'Claude Desktop',
  cline: 'Cline',
  codeium: 'Windsurf',
  codex: 'Codex',
  continue: 'Continue',
  copilot: 'GitHub Copilot',
  cursor: 'Cursor',
  'cursor ide': 'Cursor',
  devin: 'Devin',
  droid: 'Droid',
  'factory droid': 'Droid',
  gemini: 'Gemini',
  'gemini cli': 'Gemini CLI',
  'github copilot': 'GitHub Copilot',
  goose: 'Goose',
  'google antigravity': 'Google Antigravity',
  jan: 'Jan',
  kilo: 'Kilo Code',
  'kilo code': 'Kilo Code',
  kiro: 'Kiro',
  'lm studio': 'LM Studio',
  librechat: 'LibreChat',
  lovable: 'Lovable',
  mcp: 'MCP client',
  'mcp inspector': 'MCP Inspector',
  'mcp remote': 'MCP Remote',
  opencode: 'OpenCode',
  'open webui': 'Open WebUI',
  'openai codex': 'Codex',
  raycast: 'Raycast',
  replit: 'Replit',
  'roo code': 'Roo Code',
  roocode: 'Roo Code',
  trae: 'Trae',
  v0: 'v0',
  vscode: 'Visual Studio Code',
  'vs code': 'Visual Studio Code',
  warp: 'Warp',
  windsurf: 'Windsurf',
  witsy: 'Witsy',
  zed: 'Zed',
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
}

export function formatClientName(raw: string): string {
  const trimmed = raw.trim()

  if (trimmed.length === 0) {
    return 'MCP client'
  }

  const known = knownClientNames[normalizeKey(trimmed)]

  if (known !== undefined) {
    return known
  }

  if (/[A-Z]/.test(trimmed)) {
    return trimmed
  }

  return trimmed
    .split(' ')
    .map((word) => (word.length === 0 ? word : `${word.charAt(0).toUpperCase()}${word.slice(1)}`))
    .join(' ')
}
