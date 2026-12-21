# Glossário Jason/BDI (incluído só quando a pergunta ou o estado tocam no tema)

## Crença
<!-- when: crença, crenca, belief, bels, acredita, sabe -->
Fato que o agente guarda na base de crenças, ex.: `pos(1,0)`. A anotação `source(percept)` vem do ambiente, `source(self)` é nota mental do próprio agente e `source(x)` foi comunicada pelo agente `x`. Regras (`a :- b & c`) também ficam na base.

## Evento
<!-- when: evento, event, fila, pendente, trigger, gatilho -->
Mudança que dispara planos: `+b` (crença adicionada), `-b` (removida), `+!g` (objetivo novo), `-!g` (falha de objetivo), `+?g` (teste). O agente trata um evento por ciclo; eventos esperando estão na fila (`QUEUE`).

## Plano
<!-- when: plano, plan, contexto, deed, corpo -->
Regra `gatilho : contexto <- corpo`. Um plano é aplicável quando o gatilho casa com o evento e o contexto é verdadeiro nas crenças. O corpo é uma sequência de deeds (ações, subobjetivos, mudanças de crença).

## Intenção
<!-- when: intenção, intencao, intention, pilha, stack, espera, waiting, suspensa, estado -->
Fio de execução do agente: uma pilha de planos (intended means) onde cada subobjetivo empilha um plano. Só eventos externos criam intenções novas; subobjetivos entram na pilha existente. Estados:
- `QUEUED`: na fila de execução, pronta para ser escolhida.
- `SELECTED`: escolhida neste ciclo.
- `WAITING_EVENT`: **parada dentro de um evento que ela mesma disparou** (`!g`, `?g` ou `+b`/`-b`), fora da fila de execução, até o interpretador escolher o plano para esse evento. Não é "esperar um evento que chega de fora".
- `WAITING_ACTION`: esperando o retorno de uma ação externa (ao ambiente).
- `PENDING`: esperando um `.wait` ou a resposta de um `.send` do tipo ask; não é o evento que a própria intenção disparou.
- `SUSPENDED`: suspensa por outro mecanismo do Jason.

## Falha e nova tentativa
<!-- when: falha, fail, falhou, erro, error, loop, laço, repete, repetição, trava, travado, preso -->
Quando uma ação ou objetivo falha, o Jason gera o evento `-!g`. Um plano `-!g` costuma tentar de novo (`!g`), o que pode virar um laço: a pilha cresce com pares `+!g` e `-!g` repetidos. A anotação `code(...)` mostra o que falhou e `error(...)` o motivo.

## Ciclo de raciocínio
<!-- when: ciclo, cycle, fase, sense, deliberate, act, percepção -->
Cada ciclo tem três fases: Sense (percepções e mensagens), Deliberate (seleção de evento, plano e criação de intenção) e Act (seleção de intenção, execução de um passo, ações). O ciclo é local ao agente.

## Mensagem
<!-- when: mensagem, message, tell, achieve, ask, performativa, kqml, comunicação -->
Agentes se comunicam por mensagens com performativas (`tell`, `achieve`, `askOne`...). Uma crença com `source(x)` normalmente chegou por `tell` do agente `x`.

## Passos do raciocínio
<!-- when: por quê, por que, porque, why, motivo, escolheu, escolhido, passo, step, selecionou, executou, candidato, veredito, aplicável -->
O ciclo do Jason percorre: perceber o ambiente, ler mensagens, **selecionar um evento**, **selecionar um plano** para ele (só entram planos relevantes ao gatilho; o contexto de cada plano é avaliado termo a termo), empilhar o objetivo (*Push goal*), tratar o resultado de ações, **selecionar uma intenção** e avançar um passo dela (*Advance goal*). Evento sem plano aplicável é descartado ou vira falha `-!g`. Um plano é aplicável quando todos os termos do contexto são verdadeiros; basta um termo `FALSE` para ele não servir.
