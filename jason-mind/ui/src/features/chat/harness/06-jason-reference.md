# Referência do Jason (incluída só quando a pergunta ou o estado tocam no tema)

Fontes oficiais: site do Jason (https://jason-lang.github.io/: documentação, FAQ e API Javadoc), a pasta `doc/` do repositório do Jason (annotations, performatives, patterns) e o livro *Programming Multi-Agent Systems in AgentSpeak using Jason* (Bordini, Hübner, Wooldridge, 2007).

## Visão geral do Jason e do BDI
<!-- when: * -->
**Jason** é uma plataforma (interpretador em Java) para programar agentes **BDI** na linguagem **AgentSpeak** (extensão do AgentSpeak(L)). Um programa de agente é um arquivo `.asl`; um sistema multiagente é descrito num `.mas2j`.
- **Crenças** (B): o que o agente sabe; vêm do ambiente (percepção), de outros agentes (mensagens) ou de notas do próprio agente.
- **Desejos** (D): estados que o agente quer atingir; em Jason, um objetivo `!g` ou um evento que dispara um plano.
- **Intenções** (I): os desejos a que o agente se comprometeu. Cada intenção é uma pilha de planos em execução.
- **Planos**: receitas `gatilho : contexto <- corpo` que o agente escolhe para reagir a eventos e atingir objetivos. O agente é **reativo** (responde a mudanças) e **proativo** (persegue objetivos). Em Jason o "raciocínio prático" é o ciclo de raciocínio: perceber, escolher evento, escolher plano, executar um passo de uma intenção.

## Sintaxe: crenças, regras, termos e variáveis
<!-- when: sintaxe, syntax, asl, escrever, escrevo, declarar, programa, código, codigo, variável, variavel, átomo, atomo, termo, lista, regra, negação, negacao, unificação, unificacao, string, literal -->
- **Átomos** começam em minúscula (`gold`, `miner1`); **variáveis** em maiúscula ou `_` (`X`, `Pos`); `_` sozinho é anônima. **Strings** entre aspas, **números** inteiros ou decimais, **listas** `[a,b,c]`, `[H|T]`.
- **Literal**: `functor(termos)[anotações]`, ex.: `pos(3,4)[source(percept)]`. **Negação forte** `~p(x)` (o agente acredita que `p(x)` é falso, mundo aberto); **negação por falha** `not p(x)` (não consta na base).
- **Crença inicial** termina com ponto: `gold(1,2).` **Regra** na base de crenças: `perto(X,Y) :- pos(AX,AY) & dist(AX,AY,X,Y,D) & D < 3.` Regras não geram eventos.
- **Operadores** em contextos e atribuições: `&` (e), `|` (ou), `not`, `==`, `\==`, `=` (unifica), `\=`, `<`, `>`, `<=`, `>=`, aritmética `+ - * / **`, `mod`, `div`. Atribuição no corpo: `X = Y + 1`.
- **Unificação**: casa estruturas e liga variáveis; as anotações do primeiro literal precisam ser subconjunto das do segundo. O Jason não faz checagem de consistência de crenças (aceita `p` e `~p` ao mesmo tempo).

## Planos: gatilho, contexto e corpo
<!-- when: plano, planos, plan, gatilho, trigger, contexto, corpo, body, rótulo, label, atomic, atômico, deed, escrever plano, biblioteca de planos -->
Forma: `@rotulo[anotações] gatilho : contexto <- corpo.` O rótulo e o contexto são opcionais (contexto omitido = `true`).
- **Gatilhos**: `+b` / `-b` (adição/remoção de crença), `+!g` / `-!g` (objetivo de realização novo / falha dele), `+?g` / `-?g` (objetivo de teste / falha dele).
- **Contexto**: fórmula lógica avaliada contra a base de crenças. O plano só é **aplicável** se o gatilho unifica com o evento (é *relevante*) **e** o contexto é consequência lógica das crenças.
- **Corpo**: sequência de *deeds* separados por `;`:
  - ação externa `mover(norte)` (executada no ambiente; a intenção espera o resultado, `WAITING_ACTION`);
  - ação interna `.print("oi")` (começa com ponto, executada pelo próprio agente);
  - `!g` (subobjetivo: empilha um plano na mesma intenção) e `!!g` (cria uma **nova intenção** em vez de empilhar);
  - `?g` (teste na base de crenças; se falha, tenta o evento `+?g`);
  - `+b` (nota mental: adiciona `b[source(self)]`), `-b` (remove), `-+b` (remove e adiciona);
  - atribuições e `if (c) { ... } else { ... }`, `while (c) { ... }`, `for (consulta) { ... }`.
- `@rotulo[atomic]` torna o plano atômico: a intenção só cede o turno ao terminar. A ordem dos planos no arquivo importa (ver "Seleção").
- Exemplo: `+!ir(X,Y) : pos(AX,AY) & AX < X <- mover(direita); !ir(X,Y).`

## Objetivos e seus estados
<!-- when: objetivo, goal, achievement, realização, realizacao, test goal, teste, estado do objetivo, drop, drop_intention, succeed_goal, fail_goal, resumed, suspended, executing, pending, finished -->
- **Objetivo de realização** `!g`: o agente quer tornar `g` verdadeiro; gera o evento `+!g`. **Objetivo de teste** `?g`: consulta a base; se não achar, gera `+?g` (um plano pode "resolver" a consulta).
- Estados de um objetivo (documentação do Jason): *pending* (evento ainda sem plano escolhido) → *executing* (há plano aplicável) ⇄ *waiting* (esperando ação ou `.wait`); *suspended* (`.suspend`) volta com `.resume`. Termina como *achieved* (plano terminou, ou `.succeed_goal`), *failed* (sem plano, falha de ação, `.fail_goal`) ou *dropped* (`.drop_intention`, `.drop_desire`). Um objetivo *failed* com plano `-!g` volta a executar.
- `.drop_intention(g)`, `.drop_desire(g)`, `.drop_event(e)`, `.drop_all_intentions`, `.drop_all_desires`, `.drop_all_events` descartam coisas; `.succeed_goal(g)` e `.fail_goal(g)` encerram um objetivo como sucesso ou falha.

## Anotações
<!-- when: anotação, anotacao, annotation, source, percept, annot, add_annot, anotar -->
Toda crença tem ao menos a anotação `source(...)`: `source(percept)` (veio do ambiente), `source(self)` (nota mental) ou `source(ag)` (o agente `ag` disse). Anotações são um **conjunto** (ordem não importa) e valem também em objetivos e planos. Na unificação `A = B`, as anotações de `A` devem ser subconjunto das de `B`: `p(t) = p(t)[a1]` unifica; `p(t)[a1] = p(t)` não. Um plano `+!g[a] <- ...` só é relevante para eventos que tenham (ao menos) a anotação `a`; um plano `+!g <- ...` atende `!g`, `!g[a]`, `!g[a,b]`. Ações: `.add_annot`, `.remove_source_annot`.

## Falha de plano e tipos de erro
<!-- when: falha, falhou, fail, erro, error, no_applicable, no_relevant, no_option, ia_failed, action_failed, constraint_failed, ask_failed, wrong_arguments, contingência, contingencia, error_msg, code_src, code_line, tratar falha, recuperar -->
Se uma ação falha, não há plano relevante/aplicável para um subobjetivo ou uma ação interna falha, o plano que estava no topo é **removido** e o Jason gera o evento `-!g` na mesma intenção. Se existe um plano `-!g` aplicável, ele é empilhado para "limpar" e (geralmente) tentar de novo (`!g`); como todos os planos são reavaliados, só os aplicáveis **agora** são considerados. Sem plano `-!g`, a intenção inteira é descartada e o console avisa. Falha dentro de um plano `-!g` propaga para baixo na pilha até um objetivo que tenha plano de contingência.
Todo evento de falha traz anotações: `error(<id>)`, `error_msg("...")`, `code(<deed que falhou>)`, `code_src("arquivo")`, `code_line(n)`. Ids de erro: `no_applicable` (há planos relevantes, nenhum aplicável), `no_relevant` (nenhum plano para o gatilho), `no_option` (a função de seleção de opção não escolheu nenhum), `constraint_failed`, `ia_failed` (ação interna falhou), `action_failed` (a ação no ambiente devolveu falha), `ask_failed` (ask sem resposta no prazo), `wrong_arguments`, `unknown`. Um plano pode tratar só um tipo: `-!g[error(no_applicable)] <- ...`. `.current_intention(I)` mostra a pilha da intenção atual.
Um plano `-!g : true <- !g.` sem condição de parada vira **laço de repetição**.

## Seleção: evento, plano, intenção, mensagem
<!-- when: seleção, selecao, selecionar, escolhe, escolher, escolhido, selectevent, selectoption, selectintention, selectmessage, fifo, ordem, prioridade, round robin, round-robin, agentclass, customizar -->
O ciclo tem funções de seleção que o programador pode sobrescrever em Java (`Agent.selectEvent`, `selectOption`, `selectIntention`, `selectMessage`, `selectAction`, via `agentClass` no `.mas2j`). Os padrões são:
- **Evento** (`SelEv`): o primeiro da fila (FIFO), um por ciclo; evento atômico tem prioridade.
- **Plano** (`SelAppl`/`FindOp`): o **primeiro plano, na ordem da biblioteca** (ordem do arquivo), cujo gatilho unifica e cujo contexto é verdadeiro. Por isso a ordem dos planos no `.asl` é a prioridade entre alternativas.
- **Intenção** (`SelInt`): revezamento (*round robin*) entre as intenções prontas, um passo cada vez.
- Se o interpretador usa o caminho padrão, as listas de planos relevantes e aplicáveis nem são montadas; um passo "só o primeiro serve" é normal.
Evento externo sem plano relevante é descartado (padrão `events=discard`), recolocado na fila (`requeue`) ou obtido de volta (`retrieve`), conforme a configuração.

## Ciclo de raciocínio em detalhe
<!-- when: * -->
O **ciclo de raciocínio** é o laço do interpretador; cada agente tem o seu (o número do ciclo é local, não se compara entre agentes). Em um ciclo, na ordem (nomes dos passos como o Mind Inspector os mostra):
1. **Perceive environment**: lê os percepts do ambiente e revisa a base de crenças. Percept novo vira `+b[source(percept)]` (gera evento `+b`); percept que sumiu vira `-b` (gera evento `-b`). Só acontece a cada `nrcbp` ciclos (padrão 1); nos outros o passo é pulado.
2. **Read message**: lê as mensagens recebidas e as trata conforme a performativa (`tell` vira crença com `source(remetente)`, `achieve` vira evento `+!g`, etc.).
3. **Select event**: escolhe **um** evento da fila (padrão: o primeiro, FIFO). Sem eventos, o ciclo segue direto para executar intenções. Se há uma intenção atômica em execução, nenhum evento novo é selecionado.
4. **Select plan**: para o evento escolhido, busca planos **relevantes** (gatilho unifica), filtra os **aplicáveis** (contexto verdadeiro nas crenças, avaliado termo a termo) e seleciona um (padrão: o primeiro, na ordem da biblioteca). Sem plano: evento externo é descartado (ou recolocado, conforme `events=`); falha de objetivo gera `-!g`; sem plano `-!g` a intenção é descartada com aviso.
5. **Push goal**: forma a intenção. Evento **externo** (percepção, mensagem, `!!g`) cria uma **nova intenção**; evento **interno** (`!g` ou `?g` do corpo de um plano) empilha o plano sobre a intenção que o disparou. A intenção que esperava esse evento (`WAITING_EVENT`) volta a poder executar.
6. **Handle action result**: trata o retorno de ações externas pendentes: sucesso libera a intenção (`WAITING_ACTION` sai da espera e avança); falha gera `-!g` para ela.
7. **Select intention**: escolhe **uma** intenção pronta para executar (padrão: revezamento, *round robin*).
8. **Advance goal**: executa **um passo** (um *deed*) da intenção escolhida: dispara uma ação externa (a intenção passa a `WAITING_ACTION`), roda uma ação interna, empilha um subobjetivo (a intenção passa a `WAITING_EVENT` até o interpretador escolher o plano dele), muda uma crença (gera evento) ou avança o ponteiro do corpo.
9. **Clear intention**: remove da pilha planos que terminaram e intenções vazias; quando o plano de baixo acaba, o objetivo está *achieved*.
Resumo mental: **eventos** (de percepção, mensagem ou objetivo) são o que **dispara** plano; **intenções** são o que **executa**. Cada ciclo trata um evento e avança um passo de uma intenção, por isso muitas coisas acontecem "no ciclo seguinte": a ação externa devolve o resultado no ciclo seguinte; o plano de um subobjetivo só é escolhido no próximo ciclo em que aquele evento for selecionado; eventos na fila esperam a vez.
Desvios comuns: ciclo sem evento (só avança intenção); ciclo sem intenção pronta (só trata evento); passo ocioso (nada a fazer naquela etapa); evento sem plano (descartado, vira falha ou é recolocado); ciclo com mais de uma iteração de uma fase quando `cyclesSense/cyclesDeliberate/cyclesAct` > 1 (configuração, padrão 1/1/1). As fases clássicas agrupam os passos: **Sense** (perceber e ler mensagens), **Deliberate** (selecionar evento, selecionar plano, empilhar), **Act** (tratar ação, selecionar intenção, avançar, limpar).
Para explicar "por que o agente fez X neste ciclo", siga a ordem: qual evento foi selecionado, qual plano foi escolhido e por quê (contexto verdadeiro, ordem na biblioteca), qual intenção avançou e qual deed executou.

## Ações internas mais usadas
<!-- when: ação interna, acao interna, internal action, ações internas, stdlib, biblioteca padrão, .print, .println, .wait, .findall, .member, .nth, .length, .concat, .random, .count, .time, .stopmas, .my_name, .setof, .sort, .delete, .at, .perceive, .create_agent, .kill_agent, .add_plan, .remove_plan, .intend, .desire, .belief, .abolish, .suspend, .resume, .eval, .term2string -->
Ações internas começam com ponto e rodam dentro do agente (se falham, geram falha `ia_failed`).
- **Saída**: `.print(...)` (sem quebra de linha), `.println(...)`, `.printf(...)`. **Identidade/tempo**: `.my_name(N)`, `.time(...)`, `.date(...)`, `.random(R)`, `.at("now +3 minutes", {+!g})` (agenda um evento; unidades `s`, `m`, `h`, `d`; sem unidade, ms).
- **Listas e termos**: `.length`, `.member(X,L)`, `.nth`, `.concat`, `.reverse`, `.sort`, `.sublist`, `.delete`, `.union`, `.intersection`, `.difference`, `.max`, `.min`, `.shuffle`, `.empty`, `.prefix`, `.suffix`, `.range(I,A,B)`, `.substring`, `.lower_case`, `.upper_case`, `.replace`, `.string`, `.term2string`, `.number`, `.atom`, `.ground`, `.literal`, `.structure`, `.list`, `.type`.
- **Consultas**: `.findall(Template,Consulta,Lista)`, `.setof`, `.count(Consulta,N)`, `.belief(b)`, `.desire(g)`, `.intend(g)`.
- **Crenças**: `.abolish(b)`, `.asserta`, `.assertz`, `.add_annot`, `.remove_source_annot`.
- **Intenções e objetivos**: `.suspend(g)`, `.resume(g)`, `.suspended(g,R)`, `.drop_intention(g)`, `.drop_desire(g)`, `.drop_event(e)`, `.drop_all_*`, `.fail_goal(g)`, `.succeed_goal(g)`, `.fail`, `.current_intention(I)`, `.intention(...)`. **Espera**: `.wait(1000)` (ms), `.wait({+b(1)})` (até o evento), `.wait(b(X) & X > 10)` (até a condição), `.wait({+!g}, 2000)` (evento ou 2 s; se estoura o prazo, a ação **falha**). A intenção que espera fica `PENDING`.
- **Meta-eventos de objetivo**: `.suspend`, `.succeed_goal` e `.fail_goal` produzem `^!G[state(suspended)]`, `^!G[state(finished)]` e `^!G[state(failed)]`. `.drop_intention` e `.drop_desire` **não geram evento**; `.drop_intention` sem argumento remove a intenção atual e `.suspend` sem argumento suspende a atual. `.desire(D)` é verdadeiro se há evento `+!D` ou um objetivo `D` em alguma intenção; `.intend(G)` se `+!G` aparece em um plano de alguma intenção.
- **Planos**: `.add_plan`, `.remove_plan`, `.plan_label`, `.relevant_plans`, `.relevant_rules`, `.list_plans`, `.list_rules`.
- **Comunicação e agentes**: `.send`, `.broadcast`, `.create_agent(nome, "arquivo.asl", [agentClass(...)])`, `.kill_agent`, `.clone`, `.save_agent`, `.all_names`, `.df_register`, `.df_search`, `.df_subscribe`. **Sistema**: `.stopMAS`, `.verbose`, `.include`, `.perceive`.
- O programador pode criar ações internas próprias em Java (classe que estende `DefaultInternalAction`).

## Comunicação: performativas e .send
<!-- when: comunicação, comunicacao, mensagem, message, .send, .broadcast, performativa, kqml, tell, untell, achieve, unachieve, askone, askall, askhow, tellhow, untellhow, signal, ask, enviar, receber, resposta -->
`.send(Destino, Performativa, Conteúdo)` (`Destino` pode ser lista; `.broadcast` envia a todos). Quem **envia** faz a ação; o efeito acontece no **receptor**, na fase de ler mensagens:
- `tell`: o receptor inclui o conteúdo na base com `source(remetente)` (`.send(a,tell,v(10))` de `b` vira `v(10)[source(b)]` em `a`). `untell`: retira essa crença.
- `achieve`: o receptor adota o conteúdo como **objetivo** `!g[source(remetente)]`. `unachieve`: o receptor larga esse objetivo.
- `askOne`/`askAll`: o remetente quer saber se o receptor acredita no conteúdo (uma ou todas as crenças que casam); o receptor responde com `tell` (ou `false`). Sem 4º argumento a pergunta é **assíncrona** (a resposta chega depois como crença `source(a)` e evento `+v(...)`). Com 4º argumento (`.send(a,askOne,v(X),R)`, e um 5º opcional com o prazo em ms) a chamada é **síncrona**: a intenção fica `PENDING` até a resposta chegar ou o prazo acabar (`ask_failed`). Assinatura: `.send(destino, performativa, conteúdo[, resposta, prazo])`.
- `askHow`/`tellHow`/`untellHow`: pedir, enviar ou apagar **planos** da biblioteca do receptor. O plano vai entre chaves: `.send(a, tellHow, {+!oi <- .print(oi).})` envia o plano; `.send(a, askHow, {+!g(_)}, P)` pede (síncrono) os planos de `a` para `+!g(_)` e `P` recebe a lista (depois, `.add_plan(P)`).
- `signal`: adiciona um evento `sinal[source(remetente)]` ao receptor; dois sinais iguais geram dois eventos (diferente de `tell`).
Uma crença `b[source(x)]` quer dizer "o agente `x` me disse `b`", não que o agente observou `b`. O tratamento padrão das performativas está num arquivo de planos do Jason (`kqmlPlans.asl`) que pode ser redefinido.

## Ambiente e ações externas
<!-- when: ambiente, environment, percepção do ambiente, percept, percepts, ação externa, acao externa, executeaction, addpercept, getpercepts, artefato, cartago, jacamo, simulação, simulacao, mundo -->
O **ambiente** é uma classe Java (`Environment`) à parte dos agentes. A cada ciclo de percepção o agente recebe a lista de percepts do ambiente (`getPercepts(agente)`): o que está na lista e não estava vira crença `source(percept)` (evento `+b`); o que sumiu vira evento `-b`. Percepções não são "mensagens": são o **estado completo** do que o ambiente mostra naquele momento. Uma **ação externa** (deed sem ponto) é entregue a `executeAction(agente, ação)`; devolve `true` ou `false` (falso gera `action_failed`) e o resultado só chega no ciclo seguinte, por isso a intenção fica em `WAITING_ACTION`. Ambientes mais ricos (artefatos CArtAgO, JaCaMo) são extensões; o Jason puro só tem essa interface.

## Projeto .mas2j e configurações
<!-- when: mas2j, projeto, executar, rodar, infraestrutura, infrastructure, jade, centralised, centralizado, saci, configuração, configuracao, settings, opções, opcoes, options, events=, intbels, verbose, agentclass, agentarchclass, qtd, instâncias, instancias -->
Um arquivo `.mas2j` define o sistema: `MAS nome { infrastructure: Centralised environment: MeuAmbiente agents: bob; alice [verbose=2] agentArchClass ...; alice #3; }`. Pontos comuns:
- **Infraestrutura**: `Centralised` (padrão, um processo), `Local`, `JADE`, entre outras; define como agentes e mensagens são entregues.
- **Agentes**: `nome [opções] arquivo.asl #n` cria `n` cópias; opções por agente incluem `verbose=n`, `tro=true|false` (otimização de chamada de cauda), `events=discard|requeue|retrieve` (o que fazer com evento sem plano), `intBels=sameFocus|newFocus` (um `+b` do corpo vai para a mesma intenção ou cria outra), `nrcbp=n` (ciclos entre percepções), `agentClass`/`agentArchClass` (classes Java próprias).
- **Controle de execução**: o MAS pode rodar de forma assíncrona (padrão), **síncrona** (passo a passo, com `ExecutionControl`) ou com pausas; um plano anotado com `[breakpoint]` pausa o modo síncrono.
- `{ include("arquivo.asl") }` inclui outro arquivo no agente; **namespaces** (`ns::crença`) e módulos organizam nomes.

## Padrões de programação e laços
<!-- when: padrão, padroes, pattern, loop, laço, laco, iterar, iteração, recursão, recursao, repetir, lista, percorrer, findall, contador, range -->
- **Recursão** sobre lista: `+!p([]). +!p([H|T]) <- faz(H); !p(T).`
- **`for`** itera sobre as **soluções de uma consulta**, não sobre uma coleção: `for (.member(M,L) & M \== a) { .print(M); }`. Contador: `for (.range(I,1,5)) { ... }`.
- **`while (cond) { ... }`** repete enquanto a condição for verdadeira.
- **Todas as soluções**: `.findall(X, consulta(X), L)`; **contar**: `.count(consulta, N)`.
- **Repetir um objetivo** até dar certo: um plano `-!g <- !g.` (cuidado: sem condição de parada vira laço).
- **Tentar de novo no máximo 3 vezes** (contador em nota mental):
  ```
  tentativas(g,0).
  +!g <- fazer_algo.
  -!g : tentativas(g,N) & N < 3 <- -+tentativas(g,N+1); !g.
  -!g : tentativas(g,N) & N >= 3 <- .print("desisti de g").
  ```
  O plano `-!g` roda quando `+!g` falha; a falha é reavaliada a cada tentativa. Sem o contador, `-!g <- !g.` repete para sempre.
- **Evitar repetir um plano que falhou**: guardar nota mental `+tentei(p)` e testar `not tentei(p)` no contexto.

## Mind Inspector (esta ferramenta)
<!-- when: mind inspector, mind, inspector, histórico, historico, history, mindinspector, depuração, depuracao, debug, ferramenta, timeline, linha do tempo, esta ferramenta, interface, painel, painéis, paineis, v2, mind api, por quê deste ciclo -->
O **Mind Inspector** é uma ferramenta de visualização e depuração para agentes Jason: registra o histórico do raciocínio de cada agente ciclo a ciclo (opção `[mindinspector="web(cycle,html,history)"]` no `.mas2j`) e o mostra numa interface web com painéis: código-fonte (com os planos e a linha do passo atual), intenções (pilha, estado, origem), eventos, crenças (com origem e mudanças), o **raciocínio do ciclo** (passos: selecionar evento, selecionar plano, empilhar objetivo, avançar objetivo, selecionar intenção...), console e mensagens, e uma linha do tempo. Dá para navegar para um ciclo passado e ver o estado e o raciocínio daquele ciclo. Este **chat** recebe, a cada pergunta, o estado mental do agente selecionado (montado pelo Mind API, no ciclo que a pessoa está olhando) e responde com base nele. O chat não executa nada nos agentes nem acessa a internet.
