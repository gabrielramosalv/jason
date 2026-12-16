/** O roteiro de feedback: código, UX-Lite por funcionalidade, SUS e fim. */
export const FEATURES = [
  { key: 'general', label: 'Geral (o Mind Inspector como um todo)', about: 'O Mind Inspector inteiro: navegação, visual e desempenho.' },
  { key: 'all-agents', label: 'Visão de todos os agentes (Agents view)', about: 'Os agentes juntos, o que cada um persegue e as mensagens entre eles.' },
  { key: 'cycle', label: 'Visão do ciclo (Agent view)', about: 'Um agente por vez, ciclo a ciclo.' },
  { key: 'timeline', label: 'Timeline', about: 'Cada crença, intenção e evento ao longo dos ciclos.' },
  { key: 'bei', label: 'Crenças, intenções e eventos', about: 'Os painéis Beliefs, Intentions e Events.' },
  { key: 'reasoning', label: 'Raciocínio', about: 'O encadeamento do que o agente decidiu e por quê.' },
  { key: 'lifecycle', label: 'Life cycle', about: 'A história de um item específico, do começo ao fim.' },
  { key: 'messages', label: 'Mensagens', about: 'As mensagens trocadas entre os agentes.' },
  { key: 'console', label: 'Console', about: 'O que os agentes imprimem.' },
  { key: 'code', label: 'Código-fonte', about: 'O programa do agente, com o que está em execução.' },
  { key: 'activity', label: 'Gráfico de atividade', about: 'Quanto aconteceu ao longo do tempo, por agente e por tipo.' },
  { key: 'search', label: 'Busca', about: 'A procura de um termo ou ação nos ciclos.' },
]

export const UX_LITE = [
  { key: 'ease', text: 'Esta funcionalidade é fácil de usar.' },
  { key: 'usefulness', text: 'Esta funcionalidade atende ao que eu preciso.' },
] as const

/**
 * System Usability Scale (John Brooke). Tradução para o português atribuída a Tenório et al. (2011), escrita de memória:
 * PENDENTE de conferir com a publicação antes de usar no TCC.
 */
export const SUS = [
  'Eu acho que gostaria de usar esse sistema com frequência.',
  'Eu acho o sistema desnecessariamente complexo.',
  'Eu achei o sistema fácil de usar.',
  'Eu acho que precisaria de ajuda de uma pessoa com conhecimentos técnicos para usar o sistema.',
  'Eu acho que as várias funções do sistema estão muito bem integradas.',
  'Eu acho que o sistema apresenta muita inconsistência.',
  'Eu imagino que as pessoas aprenderão como usar esse sistema rapidamente.',
  'Eu achei o sistema atrapalhado de usar.',
  'Eu me senti confiante ao usar o sistema.',
  'Eu precisei aprender várias coisas novas antes de conseguir usar o sistema.',
]

export const SCALE = [1, 2, 3, 4, 5]

/** Textos da caixa, juntos para a escolha de idioma ser feita num lugar só. */
export const TEXT = {
  title: 'Feedback',
  close: 'Fechar',
  intro: 'Primeiro você avalia as funcionalidades, uma por vez, e depois responde 10 afirmações sobre o Mind Inspector como um todo. Pode pular o que não usou.',
  consent: 'Serão enviados o que você preencher aqui, a versão do Mind e a data; nada do seu sistema multiagente.',
  code: 'Código de participação (opcional)',
  codeHint: 'Se você recebeu um código de participação, informe aqui.',
  comment: 'Comentário (opcional)',
  commentHint: 'O que ajudou? O que atrapalhou ou faltou?',
  disagree: 'Discordo totalmente',
  agree: 'Concordo totalmente',
  feature: 'Funcionalidade',
  whole: 'Sobre o Mind Inspector como um todo',
  of: 'de',
  review: 'Pronto para enviar',
  send: 'Enviar',
  sending: 'Enviando…',
  retry: 'Tentar de novo',
  thanks: 'Obrigado! Suas respostas foram enviadas.',
  failed: 'Não foi possível enviar. Confira a conexão e tente de novo; as respostas continuam aqui.',
  empty: 'Nada foi respondido, então não há o que enviar.',
  rated: 'Funcionalidades avaliadas',
  answered: 'Afirmações respondidas',
  back: 'Voltar',
  skip: 'Pular',
  next: 'Próximo',
  restart: 'Recomeçar',
}
