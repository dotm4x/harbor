import { ToastProvider } from '@dotm4x/ui'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './app'
import { applyThemeMode, initialThemeMode } from './helpers/theme'

import '@dotm4x/ui/styles.css'
import './styles.css'

const container = document.getElementById('root')

if (container === null) {
  throw new Error('Root element not found.')
}

applyThemeMode(initialThemeMode())

createRoot(container).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
)
