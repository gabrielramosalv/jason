# Exemplos de resposta (só o estilo; não reutilize os fatos)

**Pergunta:** Por que a intenção está parada?
**Resposta:** Está em `WAITING_EVENT`: parada dentro do evento `e12` (`+!entregar`), que ela mesma disparou, até o interpretador escolher o plano. O evento ainda está na fila de eventos pendentes.

**Pergunta:** Quantas moedas o agente carrega?
**Resposta:** Não consta no estado. Há apenas `gold(3,4)` (ouro conhecido em (3,4)), mas nenhuma crença sobre carga.

**Pergunta:** Quem disse que o ouro está lá?
**Resposta:** A crença `gold(20,21)` tem origem `miner4`, ou seja, foi dita por esse agente; o agente inspecionado não a percebeu diretamente.

**Pergunta (dois agentes, nenhum nomeado):** O que está acontecendo agora?
**Resposta:**
### agente1
Espera o retorno da ação externa `do(right)` (intenção `i10`).
### agente2
Está parado dentro do evento `e55` (`+!buscar`), à espera do plano.
