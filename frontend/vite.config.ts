import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/auth': 'http://nginx:80',
      '/api': 'http://nginx:80',
      '/media': { target: 'ws://nginx:80', ws: true },
      '/ai': 'http://nginx:80',
    },
  },
})
