import { Bot, Brain, Code, MousePointer2, Plug, Sparkles, SquareTerminal } from '@dotm4x/ui/icons'
import type { ReactElement } from 'react'

export function clientIcon(name: string): ReactElement {
  const key = name.toLowerCase()

  if (key === 'opencode') {
    return <SquareTerminal aria-hidden="true" />
  }

  if (key.includes('claude') || key.includes('anthropic')) {
    return <Sparkles aria-hidden="true" />
  }

  if (key.includes('codex') || key.includes('chatgpt') || key.includes('openai')) {
    return <Bot aria-hidden="true" />
  }

  if (key.includes('gemini') || key.includes('google')) {
    return <Brain aria-hidden="true" />
  }

  if (key.includes('cursor')) {
    return <MousePointer2 aria-hidden="true" />
  }

  if (
    key.includes('vs code') ||
    key.includes('visual studio') ||
    key.includes('copilot') ||
    key.includes('windsurf') ||
    key.includes('continue') ||
    key.includes('zed') ||
    key.includes('trae') ||
    key.includes('kiro')
  ) {
    return <Code aria-hidden="true" />
  }

  return <Plug aria-hidden="true" />
}
