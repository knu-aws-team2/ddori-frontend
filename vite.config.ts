/// <reference types="vitest/config" />
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

// public/mockServiceWorker.js 는 개발 서버에서만 쓴다. 운영 빌드(dist)에 복사된 것을 지운다.
function dropMockServiceWorker(): Plugin {
  let outDir = ''
  return {
    name: 'drop-mock-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      await rm(resolve(outDir, 'mockServiceWorker.js'), { force: true })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), dropMockServiceWorker()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      // 기본은 팀 배포 서버(AWS CloudFront → EC2). 로컬 backend 를 쓰려면 VITE_API_PROXY_TARGET=http://localhost:8080 으로 실행한다.
      '/api': {
        target:
          process.env.VITE_API_PROXY_TARGET ?? 'https://d26wvag35pe5uj.cloudfront.net',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setup-tests.ts'],
    // 여러 파일을 함께 돌리면 스트림과 재연결을 기다리는 테스트가 몇 초 걸린다. 기본 5초는 여유가 적다.
    testTimeout: 15_000,
  },
})
