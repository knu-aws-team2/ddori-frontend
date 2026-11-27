/// <reference types="vitest/config" />
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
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

// 서비스 워커와 매니페스트는 운영 빌드에서만 만든다. 개발 서버는 MSW 워커를 쓰고, Vitest 에서는 건너뛴다.
const pwa = VitePWA({
  strategies: 'injectManifest',
  srcDir: 'src/sw',
  filename: 'sw.ts',
  injectRegister: false,
  devOptions: { enabled: false },
  manifest: {
    id: '/',
    name: '또리',
    short_name: '또리',
    description: '재난문자를 쉬운 말로 알려 주는 어린이 안전 앱',
    lang: 'ko',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: '#ffffff',
    background_color: '#ffffff',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  },
  // 아이콘은 injectManifest 의 globPatterns 가 이미 담는다. 중복 항목을 만들지 않는다.
  includeManifestIcons: false,
  injectManifest: {
    // 매니페스트는 플러그인이 따로 넣으므로 여기서 빼서 두 번 들어가지 않게 한다.
    globPatterns: ['**/*.{js,css,html,png,svg}'],
    // 해시 이름이라 HTTP 캐시가 1년 간다. 이미지와 관리자 화면은 precache 에서 빼서 SW 활성화를 빠르게 한다.
    // 지도(maplibre-gl, ShelterMap, HelpLocationMap 청크와 CSS)도 뺀다.
    // 워커(.mjs)와 타일이 없으면 오프라인에서 어차피 그리지 못한다(#86, #163).
    globIgnores: [
      'mockServiceWorker.js',
      'assets/*.png',
      'assets/Admin*.js',
      'assets/ShelterMap*',
      'assets/HelpLocationMap*',
      'assets/maplibre-gl*',
    ],
  },
})

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.VITEST ? [] : [pwa]),
    dropMockServiceWorker(),
  ],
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
          process.env.VITE_API_PROXY_TARGET ??
          'https://d26wvag35pe5uj.cloudfront.net',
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
