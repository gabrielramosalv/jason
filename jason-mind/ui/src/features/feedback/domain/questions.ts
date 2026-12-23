import { t, type MessageKey } from '@/shared/i18n'

/** O roteiro de feedback: código, UX-Lite por funcionalidade, SUS e fim. */
export const FEATURES = [
  { key: 'general', label: 'Geral (o Mind Inspector como um todo)', get title() { return t('feedback.f.general.title') }, get about() { return t('feedback.f.general.about') } },
  { key: 'all-agents', label: 'Visão de todos os agentes (Agents view)', get title() { return t('feedback.f.all-agents.title') }, get about() { return t('feedback.f.all-agents.about') } },
  { key: 'cycle', label: 'Visão do ciclo (Agent view)', get title() { return t('feedback.f.cycle.title') }, get about() { return t('feedback.f.cycle.about') } },
  { key: 'timeline', label: 'Timeline', get title() { return t('feedback.f.timeline.title') }, get about() { return t('feedback.f.timeline.about') } },
  { key: 'bei', label: 'Crenças, intenções e eventos', get title() { return t('feedback.f.bei.title') }, get about() { return t('feedback.f.bei.about') } },
  { key: 'reasoning', label: 'Raciocínio', get title() { return t('feedback.f.reasoning.title') }, get about() { return t('feedback.f.reasoning.about') } },
  { key: 'lifecycle', label: 'Life cycle', get title() { return t('feedback.f.lifecycle.title') }, get about() { return t('feedback.f.lifecycle.about') } },
  { key: 'messages', label: 'Mensagens', get title() { return t('feedback.f.messages.title') }, get about() { return t('feedback.f.messages.about') } },
  { key: 'console', label: 'Console', get title() { return t('feedback.f.console.title') }, get about() { return t('feedback.f.console.about') } },
  { key: 'code', label: 'Código-fonte', get title() { return t('feedback.f.code.title') }, get about() { return t('feedback.f.code.about') } },
  { key: 'activity', label: 'Gráfico de atividade', get title() { return t('feedback.f.activity.title') }, get about() { return t('feedback.f.activity.about') } },
  { key: 'search', label: 'Busca', get title() { return t('feedback.f.search.title') }, get about() { return t('feedback.f.search.about') } },
]

export const UX_LITE = [
  { key: 'ease', get text() { return t('feedback.ux.ease') } },
  { key: 'usefulness', get text() { return t('feedback.ux.usefulness') } },
] as const

/** System Usability Scale (John Brooke); o texto em inglês é o original, o em português é atribuído a Tenório et al. (2011), PENDENTE de conferir com a publicação. */
export const SUS_COUNT = 10
export const susText = (index: number) => t(`feedback.sus.${index}` as MessageKey)

export const SCALE = [1, 2, 3, 4, 5]

/** Textos da caixa. */
export const TEXT = {
  get title() { return t('feedback.title') },
  get close() { return t('feedback.close') },
  get intro() { return t('feedback.intro') },
  get consent() { return t('feedback.consent') },
  get code() { return t('feedback.code') },
  get codeHint() { return t('feedback.codeHint') },
  get comment() { return t('feedback.comment') },
  get commentHint() { return t('feedback.commentHint') },
  get disagree() { return t('feedback.disagree') },
  get agree() { return t('feedback.agree') },
  get feature() { return t('feedback.feature') },
  get whole() { return t('feedback.whole') },
  get of() { return t('feedback.of') },
  get review() { return t('feedback.review') },
  get send() { return t('feedback.send') },
  get sending() { return t('feedback.sending') },
  get retry() { return t('feedback.retry') },
  get thanks() { return t('feedback.thanks') },
  get failed() { return t('feedback.failed') },
  get empty() { return t('feedback.empty') },
  get rated() { return t('feedback.rated') },
  get answered() { return t('feedback.answered') },
  get back() { return t('feedback.back') },
  get skip() { return t('feedback.skip') },
  get next() { return t('feedback.next') },
  get restart() { return t('feedback.restart') },
}
