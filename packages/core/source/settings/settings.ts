export interface Settings {
  defaultAccountId: string | null
  defaultFolder: string
  defaultLimit: number
}

export interface SettingsUpdateInput {
  defaultAccountId?: string | null | undefined
  defaultFolder?: string | undefined
  defaultLimit?: number | undefined
}

export interface SettingsRepository {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
}

export const defaultSettings = {
  defaultFolder: 'INBOX',
  defaultLimit: 20,
} as const
