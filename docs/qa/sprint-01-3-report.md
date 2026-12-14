# Proposta Clara — Sprint 01.3 | Encerramento técnico

Data da validação: 13/12/2026  
Status: pronta para avaliação do Product Owner. Nenhum push, merge ou publicação externa foi executado.

## Resumo executivo

A Sprint 01.3 reforça a integridade dos dados, a recuperação de backups, a numeração de propostas e a validação antes de compartilhar ou finalizar uma proposta. A aplicação continua local-first, sem backend, login ou sincronização em nuvem.

Resultados efetivamente obtidos:

- 20 testes unitários aprovados.
- 14 testes Playwright aprovados.
- Lint, typecheck, build e `git diff --check` aprovados.
- 7 páginas de PDF renderizadas e inspecionadas visualmente.
- Auditoria de produção sem vulnerabilidades (`npm audit --omit=dev`).
- Auditoria completa ainda aponta 9 vulnerabilidades transitivas de desenvolvimento; nenhuma dependência foi atualizada com `--force`.

## Requisitos da Sprint

### PC-011 e PC-012 — Persistência e integridade

Implementado em `src/persistence.ts`:

- IndexedDB como armazenamento principal, com um snapshot completo do estado.
- Gravação em uma única transação `readwrite`.
- Revisão otimista para rejeitar gravação atrasada de outra aba.
- `BroadcastChannel` para sinalizar alterações entre abas.
- Aviso persistente quando há falha, conflito ou estado ainda não confirmado.
- Exportação do estado em memória disponível quando a persistência está bloqueada.
- Restauração de backup substitui o estado por uma única transação.
- localStorage permanece somente como fonte de migração legada; a aplicação não grava novamente nele.

### PC-013 — Migração e corrupção

Implementado em `src/backup.ts` e `src/main.tsx`:

- Validação da forma bruta antes da normalização.
- Compatibilidade explícita com backups v1 e v2.
- Backup v3 exige campos e tipos válidos, inclusive `updatedAt`.
- Dados legados inválidos não são sobrescritos nem substituídos silenciosamente.
- Migração para IndexedDB é única, versionada e idempotente.
- Conteúdo bruto legado pode acompanhar a exportação para recuperação manual.

### PC-014 — Numeração

- A sequência considera propostas atuais, histórico e números já utilizados.
- Números repetidos em um backup são rejeitados.
- Conflitos entre backup e dados locais impedem a restauração até tratamento explícito.
- A aplicação não renumera nem reaproveita números silenciosamente.
- A unicidade é garantida no dispositivo; não há garantia global sem sincronização.

### PC-015 — Validação antes de compartilhar

`validateReadyForShare` é aplicado antes de:

- gerar/imprimir PDF;
- copiar a mensagem para WhatsApp;
- mudar a proposta para status final.

A validação exige dados do emissor, cliente, item descrito, quantidade e valor válidos.

### PC-016 — Backup e limites

- Importação informa versão, conteúdo e conflitos antes da restauração.
- Limites explícitos protegem a capacidade do dispositivo: 5 MB por backup e até 5.000 propostas, clientes e serviços.
- Falhas de leitura, escrita, cota e formato não são tratadas como sucesso.
- O fluxo real de exportação e importação foi coberto pelo Playwright.

### PC-017 — Valores

Editor, prévia, PDF e WhatsApp usam a mesma origem de cálculo e exibem subtotal, desconto e total. Foram adicionados testes de consistência do texto compartilhado e da validação de valores.

### PC-018 — Documentação

README, ficha comercial e instruções de entrega foram atualizados para descrever IndexedDB, ausência de sincronização, migração compatível, backup manual e limites reais do produto.

### PC-019 — Testes e recuperação

Os testes cobrem persistência transacional, revisão concorrente, migração legada, idempotência, corrupção, conflitos de numeração, backup, compartilhamento inválido, valores monetários, 100 propostas, offline e regressão visual dos PDFs. Falhas físicas de disco ou perda completa do perfil do navegador continuam fora do alcance de testes automatizados.

## Validação automatizada

| Verificação | Resultado |
| --- | --- |
| `npm test` | 20 aprovados |
| `npm run test:e2e` | 14 aprovados |
| `npm run lint` | aprovado |
| `npm run typecheck` | aprovado |
| `npm run build` | aprovado; PWA gerada |
| `git diff --check` | aprovado |
| `npm audit --omit=dev` | 0 vulnerabilidades |
| `npm audit` | 9 vulnerabilidades transitivas de desenvolvimento |

## Auditoria de dependências

O `npm audit` completo encontrou 6 vulnerabilidades moderadas, 1 alta e 2 críticas em dependências transitivas usadas no ambiente de desenvolvimento/build, incluindo Vite/Vitest, esbuild, tinypool, workbox-build, glob e minimatch. O `npm audit --omit=dev` não encontrou vulnerabilidades de produção.

Foi executado `npm audit fix` sem `--force`; não houve atualização segura que resolvesse o conjunto restante. O dry-run indicou que parte das correções exigiria mudança major do Vitest e alterações amplas em dependências de desenvolvimento. Como não há dependências vulneráveis no runtime de produção, a decisão foi preservar a compatibilidade e registrar o risco residual para uma atualização dedicada do toolchain.

## Validação visual dos PDFs

Foram renderizadas com PyMuPDF todas as páginas dos documentos de teste:

- `proposta-1-item.pdf`: 1 página.
- `proposta-10-itens.pdf`: 2 páginas.
- `proposta-50-itens.pdf`: 4 páginas.

A inspeção confirmou margens, quebras, paginação, legibilidade, logotipo, itens, subtotal, desconto, total, prazo, validade, pagamento e observações. Não foram encontrados cortes, sobreposições ou elementos da interface do aplicativo. As imagens renderizadas estão em `artifacts/qa/sprint-01/pdf-rendered/`.

## Arquivos principais alterados

- `src/persistence.ts` e `src/persistence.test.ts`
- `src/backup.ts` e `src/backup.test.ts`
- `src/domain.ts` e `src/domain.test.ts`
- `src/main.tsx`
- `src/index.css`
- `tests/e2e/proposta-clara.spec.ts`
- `README.md`
- `commercial/product-sheet.md`
- `commercial/delivery/README.md`
- `package.json` e `package-lock.json`

## Pacote de entrega

O ZIP atualizado contém código-fonte, testes, configurações, documentação, relatórios, evidências visuais e PDFs de teste. Não contém `node_modules`, `dist`, credenciais, segredos ou dados reais de clientes.

Arquivo: `artifacts/qa/proposta-clara-sprint-01-3.zip`

## Pendências e decisão do PO

- Aprovação final do Product Owner.
- Atualização futura do toolchain de desenvolvimento para eliminar o risco residual do `npm audit` sem usar `--force`.
- Para uma versão robusta com sincronização, múltiplos dispositivos e controle de acesso, será necessário um backend com autenticação, autorização, armazenamento remoto, trilha de auditoria e política de recuperação. Isso não faz parte desta Sprint.

