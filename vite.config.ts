import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const userService = 'http://localhost:8088'
const postService = 'http://localhost:8081'

// The backend has no CORS setup, so the dev server forwards API calls to it.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/v1/users': userService,
      // Covers both /event and /events
      '/api/v1/event': userService,
      '/api/v1/skills': userService,
      '/api/v1/goals': userService,
      '/api/v1/posts': postService,
      '/api/v1/comments': postService,
      '/api/v1/feed': postService,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    restoreMocks: true,
    unstubGlobals: true,
  },
})
