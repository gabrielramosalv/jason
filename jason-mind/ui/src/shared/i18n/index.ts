import { computed, ref } from 'vue'
import { en } from './messages/en'
import { pt } from './messages/pt'

export type Locale = 'pt' | 'en'

export const LOCALES: { value: Locale; label: string; tag: string }[] = [
  { value: 'pt', label: 'Português', tag: 'pt-BR' },
  { value: 'en', label: 'English', tag: 'en-US' },
]

const LANGUAGE_KEY = 'mind-ui.language'

type Catalog = typeof en
type Stripped<K> = K extends `${infer B}.${'one' | 'other'}` ? B : K
export type MessageKey = Stripped<keyof Catalog>
export type MessageParams = Record<string, string | number>

const catalogs: Record<Locale, Record<string, string>> = { en, pt }

/** Primeiro acesso: o idioma do navegador (português ou inglês); qualquer outro cai em inglês. */
function detect(): Locale {
  const saved = localStorage.getItem(LANGUAGE_KEY)
  if (saved === 'pt' || saved === 'en') return saved
  return (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en'
}

export const locale = ref<Locale>(detect())
export const localeTag = computed(() => LOCALES.find((l) => l.value === locale.value)!.tag)

function apply(next: Locale) {
  document.documentElement.lang = LOCALES.find((l) => l.value === next)!.tag
}
apply(locale.value)

export function setLocale(next: Locale) {
  locale.value = next
  localStorage.setItem(LANGUAGE_KEY, next)
  apply(next)
}

/**
 * Traduz uma chave no idioma atual, trocando `{nome}` pelos parâmetros. Com `count` nos parâmetros, usa a variante
 * `chave.one` ou `chave.other` conforme a regra de plural do idioma. Lê `locale`, então o que renderiza com `t` se atualiza ao trocar o idioma.
 */
export function t(key: MessageKey, params?: MessageParams): string {
  const catalog = catalogs[locale.value]
  let text: string | undefined
  if (params && typeof params.count === 'number') {
    const form = new Intl.PluralRules(localeTag.value).select(params.count) === 'one' ? 'one' : 'other'
    text = catalog[`${key}.${form}`]
  }
  text ??= catalog[key] ?? catalogs.en[key] ?? key
  return params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole)) : text
}

export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(localeTag.value, options).format(value)

const DATE_TIME: Intl.DateTimeFormatOptions = { dateStyle: 'short', timeStyle: 'medium' }
export const formatDateTime = (value: number | Date, options: Intl.DateTimeFormatOptions = DATE_TIME) => new Intl.DateTimeFormat(localeTag.value, options).format(value)
export const formatTime = (value: number | Date) => formatDateTime(value, { timeStyle: 'medium' })
export const formatDate = (value: number | Date) => formatDateTime(value, { dateStyle: 'short' })

/** Lista com "e" ou "and" conforme o idioma. */
export const formatList = (items: string[]) => new Intl.ListFormat(localeTag.value, { style: 'long', type: 'conjunction' }).format(items)

/** Valor de enum da API (`WAITING_ACTION`) em texto legível no idioma atual; sem tradução, o nome em minúsculas e sem sublinhados. */
export function enumLabel(value: string): string {
  const key = `enum.${value}`
  const text = catalogs[locale.value][key] ?? catalogs.en[key]
  return text ?? value.toLowerCase().replace(/_/g, ' ')
}
