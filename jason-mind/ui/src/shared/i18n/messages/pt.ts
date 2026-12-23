/**
 * Glossário (D-204): ficam em inglês os termos do domínio BDI e das funcionalidades (Belief, Intention, Event, Goal, Plan,
 * Intended Means, Reasoning, Step, Step by Step, watch point, Timeline, Console, chat) e os nomes de agentes, código, logs e mensagens dos agentes.
 * Traduzem-se: cycle → ciclo, agent → agente, message → mensagem, life cycle → ciclo de vida, settings → configurações, prune → poda.
 */
import allagents from './allagents'
import chat from './chat'
import common from './common'
import extra from './extra'
import features from './features'
import feedback from './feedback'
import feedbackpreview from './feedbackpreview'
import inspector from './inspector'
import layout from './layout'
import legend from './legend'
import lifecycle from './lifecycle'
import lifewindow from './lifewindow'
import reasoning from './reasoning'
import settings from './settings'
import step from './step'
import timeline from './timeline'
import tour from './tour'
import welcome from './welcome'

export const pt = { ...allagents.pt, ...chat.pt, ...common.pt, ...extra.pt, ...features.pt, ...feedback.pt, ...feedbackpreview.pt, ...inspector.pt, ...layout.pt, ...legend.pt, ...lifecycle.pt, ...lifewindow.pt, ...reasoning.pt, ...settings.pt, ...step.pt, ...timeline.pt, ...tour.pt, ...welcome.pt }
