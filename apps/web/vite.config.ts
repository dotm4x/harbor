import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/.well-known': 'http://localhost:8787',
      '/api': 'http://localhost:8787',
      '/mcp': 'http://localhost:8787',
      '/oauth': 'http://localhost:8787',
    },
  },
})
