import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// API_URL lets you point the dev/preview proxy at a backend that isn't on localhost:8080.
const apiTarget = process.env.API_URL ?? 'http://localhost:8080'
const proxy = { '/api': { target: apiTarget, changeOrigin: true } }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // host: true listens on all interfaces so the app is reachable from other devices / port forwards.
  server: { host: true, port: 5173, proxy },
  preview: { host: true, port: 4173, proxy },
})
