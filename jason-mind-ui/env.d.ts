/// <reference types="vite/client" />

/** Versão da UI (o `version` do package.json), definida em tempo de build pelo Vite. */
declare const __MIND_UI_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
