# Proposta Clara — Sprint 02 | Relatório de homologação

Data: 13/12/2026  
Status: pronta para aprovação final do Product Owner. Não houve push, merge, alteração externa ou publicação.

## Resumo da entrega

O Proposta Clara evoluiu de editor local de propostas para uma ferramenta simples de acompanhamento comercial, sem backend, login ou sincronização. A implementação preserva React, TypeScript, Vite, IndexedDB, PWA, o formato de backups e os dados existentes.

## Resultado por requisito

### PC-028 — Capacidade e recuperação de backups

Implementado aviso preventivo a partir de aproximadamente 4 MB, sem descartar registros. O backup restaurável continua limitado a 5 MB e 5.000 propostas, clientes e serviços por categoria. Quando o limite é excedido, a exportação comum é recusada e a interface oferece **Recuperação**, que preserva a sessão integral e os dados legados brutos para análise manual. Arquivos de recuperação não são restaurados automaticamente.

### PC-029 — Preservação da identidade visual

O logotipo usado em cada proposta permanece no próprio registro, mesmo quando coincide com o logotipo do perfil. Backups novos preservam essa referência; backups antigos que removeram a cópia podem reconstruí-la a partir do perfil do próprio backup. Alterar o perfil depois da restauração não altera propostas históricas já salvas.

### PC-030 — Consistência dos itens comerciais

Finalização, PDF e WhatsApp agora exigem descrição em qualquer item que tenha quantidade ou valor. Itens gratuitos são permitidos quando descritos e aparecem como “Grátis”. A prévia do documento mostra somente itens descritos, mantendo os mesmos itens e valores usados no cálculo e na mensagem.

### PC-031/PC-032 — Confirmação da restauração

`applyPendingImport` mantém a restauração pendente até a transação IndexedDB confirmar sucesso durável. Falhas de cota ou indisponibilidade deixam o modal aberto, não exibem sucesso e permitem nova tentativa. O estado persistido anterior permanece intacto. O fluxo E2E simulou falha de escrita, recarregou a aplicação e confirmou que a proposta anterior continuava preservada.

### PC-034 — Dashboard comercial

Criada a **Visão geral**, com período completo, mês atual, mês anterior e últimos 30 dias. Exibe:

- propostas salvas;
- valor enviado;
- valor aprovado;
- valor aguardando resposta;
- propostas recusadas;
- taxa de aprovação;
- ticket médio aprovado;
- propostas vencidas que precisam de atenção.

Regras: somente registros salvos no histórico entram nos indicadores; a demonstração é excluída; registros são deduplicados por ID; rascunhos ficam fora dos valores comerciais; valor aprovado não é apresentado como dinheiro recebido.

### PC-035 — Central de propostas

O histórico foi evoluído para uma central com número, cliente, título, data de atualização, validade, valor e status. Foram adicionados busca, filtro por status, período, propostas vencidas e ordenação por atualização, valor ou validade. As ações de abrir, duplicar e excluir foram preservadas.

### PC-036 — Ciclo de vida comercial

Mantidos os estados Rascunho, Enviada, Aprovada e Recusada. O vencimento é calculado, sem alterar automaticamente o status. Novas alterações de status registram `sentAt`, `approvedAt` ou `declinedAt`; registros legados sem datas continuam sem datas inventadas. A aprovação continua sendo uma marcação manual do usuário, não uma confirmação do cliente.

### PC-037 — Acompanhamento de clientes

A Visão geral lista propostas enviadas e vencidas que exigem atenção. Cada item permite abrir a proposta e copiar uma mensagem de acompanhamento para envio manual. Não existe envio automático.

### PC-038 — Experiência do usuário

A navegação principal agora diferencia Visão geral, Editor, Propostas, Clientes e serviços e Configurações. A tela de trabalho continua com edição e prévia simultâneas no desktop e fluxo empilhado no celular. O dashboard usa hierarquia compacta, sem gráficos decorativos ou dependências externas.

### PC-039 — Preparação comercial

Atualizados README, ficha comercial, estratégia de entrega e página de vendas estática. A comunicação agora inclui acompanhamento comercial e deixa explícitos os limites: dados locais, sem nuvem, sem sincronização, sem assinatura digital, sem cobrança e sem envio automático. O preço de R$ 39 continua apenas como hipótese comercial; nenhum cadastro externo foi alterado.

## Decisões arquiteturais

- Mantido o snapshot transacional completo no IndexedDB.
- Métricas centralizadas em `src/domain.ts`, usando centavos e as regras de cálculo existentes.
- O dashboard recebe apenas o histórico salvo; o editor atual não contamina indicadores antes de ser salvo.
- Datas opcionais preservam compatibilidade com registros antigos.
- O logotipo histórico fica no registro da proposta para evitar alterações retroativas de identidade.
- A recuperação integral é deliberadamente separada do backup restaurável para não mascarar arquivos acima do limite.
- Nenhuma dependência paga, backend, autenticação ou serviço externo foi adicionado.

## Migração e compatibilidade

Backups das versões anteriores continuam aceitos. Campos novos de ciclo comercial permanecem opcionais. A migração do localStorage continua idempotente e não apaga a origem. O normalizador reconstrói campos ausentes sem inventar datas históricas.

## Evidências visuais

Capturas produzidas pelo Playwright:

- `artifacts/qa/sprint-02/sprint-02-dashboard-desktop.png`
- `artifacts/qa/sprint-02/sprint-02-dashboard-mobile.png`
- `artifacts/qa/sprint-02/viewport-1366x768.png`
- `artifacts/qa/sprint-02/viewport-390x844.png`

A inspeção visual confirmou hierarquia, contraste, ausência de rolagem horizontal, cards legíveis e dashboard funcional em desktop e mobile.

PDFs de evidência:

- `artifacts/qa/sprint-02/proposta-1-item.pdf` — 1 página.
- `artifacts/qa/sprint-02/proposta-10-itens.pdf` — 2 páginas.
- `artifacts/qa/sprint-02/proposta-50-itens.pdf` — 4 páginas.

As 7 páginas foram renderizadas com PyMuPDF e inspecionadas. Todas preservaram logotipo, itens, subtotal de R$ 451,00, desconto de R$ 25,00 e total de R$ 426,00, sem cortes, sobreposições ou elementos da interface.

## Validação final

| Verificação | Resultado |
| --- | --- |
| `npm test` | 27 testes unitários aprovados |
| `npm run test:e2e` | 20 testes aprovados |
| `npm run lint` | aprovado |
| `npm run typecheck` | aprovado |
| `npm run build` | aprovado; PWA gerada |
| `npm audit` | 3 moderadas transitivas de desenvolvimento; 0 altas/críticas |
| `npm audit --omit=dev` | 0 vulnerabilidades |
| `git diff --check` | aprovado |
| offline | aprovado pelo Playwright |
| PDF estrutural/visual | aprovado; 7 páginas renderizadas |

As três vulnerabilidades moderadas permanecem em `workbox-build`/`glob`/`minimatch`, somente no toolchain de desenvolvimento. Não foi usado `npm audit fix --force`; o risco residual e a justificativa permanecem documentados na Sprint 01.4.

## Arquivos principais alterados

- `src/domain.ts`, `src/domain.test.ts`
- `src/main.tsx`, `src/index.css`
- `src/backup.ts`, `src/backup.test.ts`
- `tests/e2e/proposta-clara.spec.ts`
- `README.md`
- `commercial/product-sheet.md`
- `commercial/delivery/README.md`
- `commercial/sales-page/index.html`

## Homologação pelo PO

1. Execute `npm install` e `npm run dev`.
2. Abra **Visão geral** e confira o estado vazio ou os indicadores após salvar propostas fictícias.
3. Abra **Propostas** e teste busca, status, período, ordenação e filtro **Vencidas**.
4. Marque uma proposta como Enviada, Aprovada ou Recusada e confira a atualização dos indicadores.
5. Teste um item gratuito descrito e um item sem descrição antes de finalizar.
6. Exporte e importe um backup; confirme a transação antes da restauração.
7. Teste a instalação/offline pelo navegador e revise as capturas em `artifacts/qa/sprint-02/`.

## Riscos restantes

- Continua sendo uma aplicação local-first, sem recuperação remota ou sincronização entre dispositivos.
- Limpar os dados do navegador sem backup pode remover os registros.
- A unicidade de números continua limitada ao dispositivo.
- A identidade do cliente e a aprovação continuam sendo informadas manualmente.
- As três vulnerabilidades moderadas de desenvolvimento dependem de futura atualização coordenada do Workbox/PWA.

## Pacote de entrega

`artifacts/qa/proposta-clara-sprint-02.zip`

O pacote inclui código, testes, documentação, lockfile, evidências, screenshots e PDFs. Não inclui `node_modules`, `dist`, credenciais, segredos ou dados reais de clientes.
