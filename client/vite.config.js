import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Keep auth cookies same-origin while forwarding API requests to the gateway.
      proxy: { '/api': env.VITE_BACKEND_URL || 'http://localhost:8000' },
    },
  }
})
