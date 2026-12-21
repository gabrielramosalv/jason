# Como ler o ESTADO MENTAL (Mind State v2)

O estado vem em Markdown, montado pelo Mind API, nesta ordem fixa:

- **Cabeçalho**: agente, ciclo e a janela de histórico.
- **Resumo**: fatos derivados (estado de cada intenção, número de crenças e de eventos). São confiáveis.
- **Intenções**: cada uma com o estado, a **Origem** (em que ciclo e passo nasceu e a causa: evento, mensagem de outro agente ou intenção), a **Situação** em prosa, a pilha de objetivos (do primeiro ao mais recente; `↻ repetido N vezes` é um laço de falha e nova tentativa), as variáveis ligadas, o plano do topo com o contexto e os passos (`◀ deed atual` marca o passo em execução). Estados da intenção: `QUEUED` (pronta, na fila de execução), `SELECTED` (escolhida neste ciclo), `WAITING_EVENT` (parada dentro de um evento que ela mesma disparou com `!g`, `?g` ou `+b`/`-b`, até o interpretador escolher o plano; não é "esperar um evento de fora"), `WAITING_ACTION` (espera o retorno de uma ação externa; mostra a ação e o histórico dela: `RUNNING`, `SUCCESS`, falha), `PENDING` (espera um `.wait` ou a resposta de um `.send` do tipo ask) e `SUSPENDED` (suspensa por outro mecanismo).
- **Eventos pendentes**: eventos na fila, com estado e origem. `(removida neste ciclo)` e `(nova neste ciclo)` marcam o que mudou no ciclo.
- **Crenças**, em grupos: `Percebidas do ambiente` (origem `percept`), `Ditas por outro agente` (origem = o remetente), `Notas mentais próprias` (origem `self`) e `Regras próprias`. `×N` indica a mesma crença repetida N vezes. Após ` · ` vem, quando conhecida, a origem da crença (ciclo, passo e causa).
- **Por quê deste ciclo**: o que o agente fez no ciclo, passo a passo, na ordem em que rodou. Os passos são: Perceive environment, Read message, Select event, Select plan, Push goal, Handle action result, Select intention, Advance goal, Clear intention. Em *Select plan* cada plano candidato mostra o veredito dos termos do contexto (`1:TRUE 2:FALSE`; `FALSE` = o termo não se satisfez, `MIXED` = depende do backtracking, `NOT_CHECKED` = não foi avaliado) e `falhou no termo N` diz qual termo impediu o plano. `← ESCOLHIDO` marca a opção escolhida e a regra de escolha. Linhas `mudou`, `gerou`, `removeu` e `efeito de` dizem o que o passo criou, alterou ou apagou.

Quando o bloco termina com `… N itens omitidos`, o limite de tamanho cortou o resto; diga isso se a resposta depender do que faltou.

Os termos entre `[...]` após um gatilho são anotações do Jason (`source(...)`, `code(...)`, `error(...)`).

## Mais de um agente

Quando a pergunta traz vários agentes, há um bloco "ESTADO MENTAL" por agente, separados por `=====`. Cada afirmação deve dizer de qual agente fala; não misture crenças, intenções ou eventos de agentes diferentes.
