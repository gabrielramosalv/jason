import { t } from '@/shared/i18n'
import type { IconName } from '@/shared/ui/icons'
import type { PanelKey } from './dock-tree'

export interface PanelMeta {
  title: string
  icon: IconName
  /** Nome do botão na barra lateral direita. */
  rail: string
}

/** Título, ícone e rótulo da barra lateral de cada painel. */
export const PANELS: Record<PanelKey, PanelMeta> = {
  code: { get title() { return t('panel.code') }, icon: 'panel-code', get rail() { return t('panel.code') } },
  bel: { get title() { return t('panel.bel') }, icon: 'belief', get rail() { return t('panel.bel') } },
  int: { get title() { return t('panel.int') }, icon: 'panel-intentions', get rail() { return t('panel.int') } },
  ev: { get title() { return t('panel.ev') }, icon: 'panel-events', get rail() { return t('panel.ev') } },
  reason: { get title() { return t('panel.reason') }, icon: 'reasoning', get rail() { return t('panel.reason') } },
  msgs: { get title() { return t('panel.msgs') }, icon: 'panel-messages', get rail() { return t('panel.msgs') } },
  console: { get title() { return t('panel.console') }, icon: 'console', get rail() { return t('panel.console') } },
  chat: { get title() { return t('panel.chat') }, icon: 'sparkle', get rail() { return t('panel.chat.rail') } },
  /** Só existe no "All agents"; não entra no dock nem na barra da visão do agente. */
  activity: { get title() { return t('panel.activity') }, icon: 'activity', get rail() { return t('panel.activity') } },
}

/** Ordem dos botões na barra lateral direita. */
export const RAIL_ORDER: PanelKey[] = ['chat', 'code', 'bel', 'int', 'ev', 'reason', 'msgs', 'console']
