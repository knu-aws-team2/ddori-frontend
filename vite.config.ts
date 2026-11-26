/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      // 기본은 팀 배포 서버. 로컬 backend 를 쓰려면 VITE_API_PROXY_TARGET=http://localhost:8080 으로 실행한다.
      '/api': {
        target:
          process.env.VITE_API_PROXY_TARGET ?? 'https://ddori-backend.fly.dev',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setup-tests.ts'],
  },
})
