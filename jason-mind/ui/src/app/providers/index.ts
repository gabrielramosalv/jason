import type { App } from 'vue'
import { createPinia } from 'pinia'
import router from '@/router'
import { t } from '@/shared/i18n'

export function registerProviders(app: App) {
  app.use(createPinia())
  app.use(router)
  app.config.globalProperties.$t = t
}
