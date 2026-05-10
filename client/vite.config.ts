import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

const DEFAULT_API_PROXY_TARGET = 'http://localhost:8787'
const proxyTarget = process.env.RSLNT_PROXY_TARGET || DEFAULT_API_PROXY_TARGET

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    open: true,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
        secure: proxyTarget.startsWith('https://'),
        rewrite: (value) => value.replace(/^\/api/, ''),
      },
    },
  },
})
