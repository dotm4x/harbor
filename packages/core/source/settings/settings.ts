export interface Settings {
  defaultAccountId: string | null
}

export interface SettingsRepository {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
}
