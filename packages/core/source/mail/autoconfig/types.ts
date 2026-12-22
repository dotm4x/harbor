export type DetectionSource = 'autoconfig' | 'guess' | 'ispdb' | 'mx-ispdb' | 'srv'

export interface DetectedServer {
  host: string
  port: number
  secure: boolean
  username: string
}

export interface DetectedMailConfig {
  imap: DetectedServer
  provider: string | null
  smtp: DetectedServer
  source: DetectionSource
}

export interface ThunderbirdConfig {
  imap: DetectedServer
  provider: string | null
  smtp: DetectedServer
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>
