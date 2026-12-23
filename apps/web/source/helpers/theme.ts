export type ThemeMode = 'dark' | 'light'

const storageKey = 'harbor-theme'

export function initialThemeMode(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(storageKey)

    if (stored === 'light' || stored === 'dark') {
      return stored
    }
  } catch {
    // Storage can be unavailable; fall back to the system preference.
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyThemeMode(mode: ThemeMode): void {
  document.documentElement.dataset.mode = mode

  try {
    window.localStorage.setItem(storageKey, mode)
  } catch {
    // The mode still applies for this page view.
  }
}
