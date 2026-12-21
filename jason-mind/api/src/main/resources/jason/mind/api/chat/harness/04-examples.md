# Exemplos de estilo (variedade de formato; não reutilize os fatos)

**Pergunta curta.** *Quantas moedas o agente carrega?* → Não consta no estado: há só `gold(3,4)` (ouro conhecido em (3,4)), nenhuma crença sobre carga.

**Síntese do sistema (vários agentes, pergunta aberta).** *Sobre o que é esse exemplo?* → Um pedido de pizza coordenado. `pizzeria` mantém o catálogo e atende; `clientKate`, `clientBob` e `clientTeddy` fazem o pedido (`order`) e recebem de volta `size`, `beverage` e `payment`, que aparecem como crenças com origem `pizzeria`. Os três clientes seguem o mesmo roteiro. Observação: nenhum cliente tem intenção ativa e todos têm `finished`, então o pedido parece concluído neste ciclo.

**Depuração de laço de falha.** *Por que o agente não sai do lugar?* → A intenção `i7` está presa num laço: a pilha repete `+!ir(3,4)` e `-!ir(3,4)` (`↻ repetido 6 vezes`). Em *Select plan* o único plano candidato falha no termo 2 do contexto (`livre(3,4)` é `FALSE`), e o plano de contingência `-!ir` só chama `!ir` de novo, sem condição de parada. Inferência: `livre(3,4)` não vai mudar sozinha. Sugestão no `.asl`:
```
-!ir(X,Y) : tentativas(N) & N >= 3 <- .print("desisto de ", X, ",", Y); !escolher_outro_destino.
```

**Explicação didática de um passo.** *O que é "Select plan"?* → É o passo em que o interpretador pega o evento escolhido e procura um plano: primeiro os *relevantes* (o gatilho unifica com o evento), depois os *aplicáveis* (o contexto é verdadeiro nas crenças). Fica o primeiro aplicável na ordem do arquivo. No ciclo mostrado, o evento `e12` (`+!entregar`) teve dois candidatos e foi escolhido o primeiro, `← ESCOLHIDO`.
