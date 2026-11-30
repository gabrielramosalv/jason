import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Em desenvolvimento, o Vite encaminha /api ao Mind API (D-154). Em produção a UI e a API
// compartilham a origem, servidas pelo Peel Web.
const mindApi = process.env.MIND_API_URL ?? 'http://127.0.0.1:3272'
// A versão da UI é a do package.json, embutida no build para aparecer no Settings.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

export default defineConfig({
  define: { __MIND_UI_VERSION__: JSON.stringify(version) },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: mindApi, changeOrigin: false },
    },
  },
  plugins: [vue(), tailwindcss()],
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
