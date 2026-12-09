---
target: Ghosthunt usabilidade para primeiro relatorio elegivel
total_score: 22
p0_count: 0
p1_count: 3
timestamp: 2026-11-24T14-15-23Z
slug: dashboard-src-bounty
---
# Ghosthunt: usabilidade para chegar ao primeiro relatório elegível

Revisão de 24/11/2026. Alvo: `dashboard/src/bounty`, login e navegação do build local existente. Objetivo: reduzir o trabalho entre escolher um programa e documentar uma vulnerabilidade reproduzível. Revisão de interface e fluxo, sem iniciar scans, validar credenciais encontradas, alterar permissões ou enviar relatórios.

O Ghosthunt já organiza execução, escopo e revisão de relatórios. A maior oportunidade é transformar o histórico de ferramentas em uma fila pequena de verificações com próximo passo claro. O estado atual do workspace tem 3 programas, 31 execuções, 0 achados e 0 evidências registradas. Uma investigação do Omarchy contém 40 sinais. Isso demonstra coleta e triagem inicial; não demonstra 40 vulnerabilidades nem receita.

## Avaliação de usabilidade

Pontuação heurística subjetiva, de 0 a 4 por dimensão. Não é uma certificação de segurança nem uma previsão de ganho.

| Heurística | Nota | Evidência principal |
|---|---:|---|
| Visibilidade do estado | 2 | Rede bloqueada e botão de investigação habilitado simultaneamente. |
| Correspondência com a tarefa | 2 | Vocabulário de execução e etapas domina a decisão sobre qual hipótese provar. |
| Controle e liberdade | 3 | Filtros, saídas e navegação disponíveis; troca do programa muda de página inesperadamente. |
| Consistência | 3 | Componentes e identidade coerentes; preparo histórico compete com estado atual. |
| Prevenção de erros | 3 | Escopo e aprovação presentes; relatório incompleto bloqueia exportação final. |
| Reconhecimento em vez de memorização | 2 | Sinais, hipóteses, terminal e evidências exigem localizar contextos diferentes. |
| Eficiência | 1 | Sem fila priorizada de validação nem comparação suficiente entre oportunidades. |
| Clareza e economia visual | 2 | Página do Omarchy chega a 11.238 px no celular; histórico e controles ocupam o fluxo. |
| Recuperação de erros | 2 | Docker parado é informado, mas a recuperação fica distribuída por outras telas. |
| Ajuda contextual | 2 | Há explicações de escopo e relatório; login não orienta onde obter a chave ou iniciar o serviço. |
| **Total** | **22/40** | **Utilizável, com melhorias relevantes no fluxo principal.** |

## Identidade e detector

O visual hacker foi solicitado e deve ser preservado. Não há motivo para substituir a identidade por outro tema. A densidade, o tamanho de textos auxiliares e a hierarquia de ações merecem ajuste.

O detector local encontrou somente 2 avisos cosméticos da regra `side-tab`, em `dashboard/src/bounty/bounty.css:1712` e `:1713`: bordas laterais de 3 px nas etapas em execução ou com falha. São estados deliberados, de baixo impacto; a revisão funcional encontrou problemas muito mais importantes. O detector não mede elegibilidade financeira, correção da triagem nem clareza do fluxo completo.

## O que funciona

- Interface consistente em desktop e celular. Nenhum erro JavaScript nas 16 capturas iniciais e nenhuma rolagem horizontal nas vistas móveis verificadas.
- Escopo, exclusões, avaliação e aprovação aparecem explicitamente, com separação entre observação e vulnerabilidade confirmada.
- A revisão de relatório tem prévia renderizada, pendências de evidência e reprodução e controle de versão. Em uma hipótese fictícia criada somente na cópia temporária, 7 pendências foram mostradas e o download final permaneceu desabilitado.

## Prioridades

### P1: levar os sinais até uma próxima validação concreta

**Evidência:** 40 sinais em uma investigação, nenhum achado registrado. A ação `Documentar hipótese desta etapa` existe e foi localizada, mas fica no conteúdo da etapa, dentro de uma área com 678 px visíveis e 4.074 px de conteúdo após a expansão examinada. A tela de achados vazia manda escolher um programa, mesmo com pesquisa já realizada.

Parte dos sinais é reconhecimento lexical, por exemplo presença de `sudo` ou `authorized_keys` em scripts de configuração. Esses trechos, isoladamente, não demonstram uma falha. O contador não deve ser a medida principal de progresso.

**Ajuste:** uma fila de sinais para revisar, agrupada por hipótese e arquivo, com origem, justificativa, próxima verificação e ações `Descartar`, `Investigar` e `Registrar hipótese`. A tela vazia deve oferecer `Revisar sinais existentes`. Manter o vínculo com etapa, saída e versão do código. Não converter sinais automaticamente em achados validados.

**Workflow sugerido:** `impeccable shape` para a fila e `impeccable distill` para simplificar a operação.

### P1: mostrar um único estado atual e uma recuperação direta

**Evidência:** servidor original parado na entrada da revisão; no runtime consultado, Docker parado, VPN pendente e Burp offline. O botão `Iniciar investigação por etapas` permanece habilitado. A situação atual difere da verificação de prontidão da semana anterior. O inventário mostra zero quando não consegue consultar Docker, o que pode parecer desinstalação. Um preparo histórico do Omarchy ainda aparece como instalado.

**Ajuste:** separar `instalado na última conferência` de `verificado agora`; apresentar uma única próxima ação de recuperação. Informar que iniciar o preparo só prepara o ambiente e quando há execução de alvo. A investigação deve antecipar quais etapas ficarão bloqueadas ou indisponíveis. Preservar os bloqueios reais do backend.

**Workflow sugerido:** `impeccable harden` e `impeccable clarify` no preparo e nos estados de execução.

### P1: dar suporte à escolha de um programa economicamente elegível

**Evidência:** catálogo importado mostrou 218 entradas com os filtros de recompensa e recebimento de relatórios ativos. A lista compara nome e quantidade de ativos, sem faixas estruturadas, requisitos de acesso ou termos de elegibilidade. Os três programas pessoais não têm condições de recompensa documentadas no campo específico. A lógica de recomendação em `src/bounty/assessment.ts:56` pode priorizar quando há bounty e automação, mesmo com termos financeiros ainda pendentes. O objetivo salvo `Todo sistema` foi aprovado.

**Ajuste:** comparar uma lista curta por ativo elegível, fonte e data da política, condição de recompensa, acesso disponível, adequação ao método e esforço inicial. Marcar informação ausente como desconhecida. Exigir um objetivo verificável com ativo, fluxo e impacto que se pretende testar. Uma recomendação pode ser de compatibilidade ou prontidão, sem sugerir retorno financeiro calculado a partir de um checkbox.

**Workflow sugerido:** `impeccable shape` para seleção focada e `impeccable clarify` para a avaliação.

### P2: preservar o contexto ao trocar de programa

**Evidência:** trocar o seletor `Programa da execução` abre `/programs/:id#assessment`, inclusive para um programa com plano aprovado. Isso foi reproduzido no navegador.

**Ajuste:** manter o programa selecionado na área de execução; abrir a avaliação por ação explícita ou quando houver uma pendência que impeça a tarefa. Preservar o alvo somente se continuar elegível para o novo programa.

**Workflow sugerido:** `impeccable polish` na seleção e navegação.

### P2: encurtar a página da pesquisa

**Evidência:** a página do Omarchy mede 6.887 px no desktop e 11.238 px no celular. Combina escopo, avaliação aprovada, operação, registro de hipótese, todas as execuções e assistente. No Command center, a tabela de ferramentas começa por volta de 2.001 px. A pesquisa tem rolagem interna adicional nas etapas.

**Ajuste:** destacar tarefa atual, próximos sinais e estado do ambiente. Recolher avaliação já aprovada e histórico completo; separar preparação, resultados e relatório por áreas previsíveis. Manter atalhos para terminal e escopo. Preservar recursos e navegação aceitos.

**Workflow sugerido:** `impeccable layout` e `impeccable distill`.

## Percurso e perfis

O início oferece uma operação visualmente pronta, mas o ambiente está bloqueado. O meio destaca 21 etapas e contadores, exigindo interpretar muitas saídas. O fim retorna a uma lista vazia de achados. A transição que falta é de um sinal escolhido para uma pergunta de validação, com resultado esperado e evidência a registrar.

- **Pesquisador experiente:** a troca de programa desvia para avaliação; os resultados exigem rolagem aninhada antes da ação de documentar.
- **Primeiro uso:** a tela pede uma chave sem orientar a localização ou inicialização; o catálogo não ajuda a reduzir 218 entradas a uma escolha fundamentada.
- **Uso móvel:** não houve overflow horizontal nas vistas verificadas, mas a página é longa e Escape não fecha o menu aberto.

## Observações menores e limites

O texto `Investigar o alvo completo` sugere uma abrangência maior que a revisão de código disponível: `repository-review.ts` seleciona uma amostra limitada a 20 arquivos. A cobertura efetiva deve ser visível no resumo. A resposta antiga da IA aparece como texto Markdown bruto e informa truncamento; deve ser fácil distinguir sugestão, evidência e conclusão.

A revisão do relatório usou dados sintéticos somente na cópia descartável. Não testei envio ao HackerOne, aprovação real de uma vulnerabilidade, pagamento, queda de VPN nesta sessão ou funcionamento atual dos 50 executáveis. Não foram iniciadas análises contra alvos. O problema observado nos botões é de clareza e recuperação; não prova bypass dos controles do backend.

## Caminho recomendado para a primeira tentativa de receita

1. Selecionar um único programa e ativo com recompensa e elegibilidade verificadas na política atual.
2. Definir uma investigação pequena, com acesso disponível, hipótese e limite inicial de tempo.
3. Revisar os sinais existentes e descartar observações sem caminho de impacto demonstrável.
4. Produzir uma reprodução independente e as evidências necessárias antes do relatório.
5. Revisar, exportar e enviar manualmente. Registrar resposta, tempo gasto e qualquer pagamento efetivamente recebido.

O HackerOne orienta relatórios com passos reproduzíveis e explicação de impacto. O código de conduta atual também exige validar as saídas de IA e respeitar as regras de cada programa. Fontes: [Quality Reports](https://docs.hackerone.com/en/articles/8475116-quality-reports) e [Code of Conduct](https://www.hackerone.com/policies/code-of-conduct).

## Decisão para a próxima etapa

Recomendação: corrigir primeiro triagem dos sinais, recuperação do ambiente e avaliação focada. Alternativa: selecionar primeiro um programa e usar uma sessão acompanhada para medir os atritos antes de implementar. Preservar a identidade hacker em ambas.
