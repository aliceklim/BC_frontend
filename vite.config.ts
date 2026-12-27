import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Everything for the backend goes through the gateway, which also handles login and logout.
// Without changeOrigin, the gateway sees this address, so Keycloak sends the user back here.
const gateway = { target: 'http://localhost:8080', changeOrigin: false }

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': gateway,
      '/auth': gateway,
      '/oauth2': gateway,
      '/login/oauth2': gateway,
      '/logout': gateway,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    restoreMocks: true,
    unstubGlobals: true,
  },
})
