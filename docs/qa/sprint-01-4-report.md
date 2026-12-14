# Proposta Clara — Sprint 01.4 | Correções finais de confiabilidade

Data da validação: 13/12/2026  
Status: pronta para decisão do Product Owner. Não foi feito push, merge ou publicação.

## Resumo

A Sprint 01.4 preservou o IndexedDB e corrigiu as pendências de fallback, backups, dados legados, rascunhos, falhas transitórias e evidências de cálculo. O produto continua sem backend, login ou sincronização.

## PC-020 — Persistência em memória

Implementado em `src/persistence.ts` e `src/main.tsx`:

- O fallback em memória consulta o legado disponível antes de iniciar o estado.
- O aplicativo identifica o modo temporário de memória e mostra aviso persistente.
- Commits em memória retornam `durable: false`; a interface não exibe confirmação de salvamento permanente.
- O backup comum continua disponível.
- A ausência de falsa confirmação foi coberta por teste unitário e fluxo E2E de falha transitória.

## PC-021 — Backups compatíveis

- Backup restaurável normal não inclui `legacyRaw` desnecessariamente.
- Logotipo repetido entre proposta e perfil é deduplicado quando é o mesmo conteúdo.
- A exportação mede o tamanho real e recusa arquivos acima de 5 MB sem descartar registros.
- Limites de 5.000 propostas, clientes e serviços continuam sendo aplicados na importação.
- Arquivos especiais de recuperação preservam dados legados brutos e são identificados como `kind: recovery`; o produto não os restaura automaticamente.
- O fluxo E2E exporta, importa e restaura uma base com 100 propostas e logotipo, abaixo do limite de 5 MB.

## PC-022 — Legado corrompido

- `loadLegacyData` verifica objetos e listas antes de acessar propriedades.
- Entradas nulas ou incompatíveis não impedem a inicialização.
- A origem bruta permanece preservada para recuperação manual.
- Campos ausentes de propostas antigas são normalizados com compatibilidade; registros estruturalmente inválidos deixam a sessão bloqueada para novas gravações, sem limpeza automática.
- O cenário com histórico contendo `null` foi validado pelo Playwright.

## PC-023 — Rascunhos e demonstração

- A validação de armazenamento agora verifica integridade estrutural, não se uma proposta em edição já está pronta para envio.
- Rascunhos incompletos podem ser persistidos e reabertos.
- PDF, WhatsApp e status comercial continuam exigindo `validateReadyForShare`.
- Quantidade inválida, item sem descrição, valor negativo e desconto incoerente continuam bloqueados na etapa comercial.
- Restaurar a demonstração exige confirmação quando o editor contém proposta real; o histórico real é preservado e não é substituído.
- A demonstração mantém identidade própria e não altera propostas salvas.

## PC-024 — Recuperação após falha

- Falhas de conflito ou corrupção bloqueiam a gravação até resolução explícita.
- Falhas transitórias de indisponibilidade, cota ou serialização mantêm o estado em memória e permitem nova tentativa em uma alteração posterior.
- O estado persistido anterior não é substituído quando a transação falha.
- Mensagens de sucesso somente aparecem depois da conclusão da transação.

## PC-025 — Testes reais de persistência

Os testes Playwright exercitam o IndexedDB real e cobrem:

- migração do localStorage e recarga;
- rascunho incompleto após recarga;
- conflito efetivo entre abas;
- falha de escrita simulada durante transação e nova tentativa;
- legado corrompido sem falha de inicialização;
- backup grande com logotipo, importação e restauração;
- separação entre demonstração e proposta real;
- funcionamento offline após o primeiro acesso;
- PDFs de 1, 10 e 50 itens.

O teste unitário do repositório em memória cobre ausência de confirmação durável e rejeição de estado estruturalmente inválido.

## PC-026 — Dependências

Foi feita uma atualização isolada do toolchain, com análise antes da aplicação. `vitest` foi atualizado de 2.x para 5.1.2; os testes unitários permaneceram compatíveis e passaram.

Resultado final de auditoria:

- `npm audit`: 3 vulnerabilidades moderadas, 0 altas e 0 críticas.
- `npm audit --omit=dev`: 0 vulnerabilidades.
- As 3 moderadas são transitivas de desenvolvimento em `workbox-build`, `glob` e `minimatch`.
- A correção disponível exige atualização major do Workbox/PWA ou mudanças amplas fora do escopo; o dry-run não apresentou correção segura incremental.
- `npm audit fix --force` não foi usado.
- O risco é restrito ao toolchain local/build; o runtime publicado não carrega essas dependências.

Mitigação: manter o servidor de desenvolvimento local, não expor Vite/Vitest publicamente, revisar Workbox/PWA em etapa isolada e reexecutar a suíte antes da próxima publicação.

## Evidência PDF e cálculos

Foi gerada evidência com:

- logotipo personalizado;
- 3 itens com valores positivos;
- quantidades 2, 3 e 1;
- subtotal conhecido de R$ 451,00;
- desconto de R$ 25,00;
- total conhecido de R$ 426,00.

O mesmo subtotal, desconto e total foi verificado no editor, na prévia, no PDF renderizado e na mensagem de WhatsApp por testes de domínio e Playwright. Foram renderizadas e inspecionadas 7 páginas: 1, 2 e 4 páginas nos cenários de 1, 10 e 50 itens. Não foram encontrados cortes, sobreposições, elementos da interface ou falhas de paginação.

Backlog registrado para sprint futura: contraste/fundo de impressão e identificação explícita das páginas.

## Validação final

| Verificação | Resultado |
| --- | --- |
| `npm test` | 24 testes unitários aprovados |
| `npm run test:e2e` | 18 testes aprovados |
| `npm run lint` | aprovado |
| `npm run typecheck` | aprovado |
| `npm run build` | aprovado; PWA gerada |
| `npm audit` | 3 moderadas transitivas de desenvolvimento; 0 altas/críticas |
| `npm audit --omit=dev` | 0 vulnerabilidades |
| `git diff --check` | aprovado |
| offline | aprovado pelo Playwright |
| PDFs | 7 páginas renderizadas, inspeção visual aprovada |

## Arquivos modificados

- `src/persistence.ts`
- `src/persistence.test.ts`
- `src/backup.ts`
- `src/backup.test.ts`
- `src/domain.test.ts`
- `src/main.tsx`
- `tests/e2e/proposta-clara.spec.ts`
- `README.md`
- `commercial/delivery/README.md`
- `eslint.config.js`
- `package.json` e `package-lock.json`
- `.gitignore`

## Limitações conhecidas

- A aplicação continua local-first; não há sincronização entre dispositivos, autenticação ou recuperação remota.
- Falha física do dispositivo, limpeza completa do perfil do navegador e perda de acesso ao arquivo de backup exigem recuperação externa.
- A unicidade de números é local ao dispositivo.
- As 3 vulnerabilidades moderadas restantes pertencem somente ao toolchain de desenvolvimento/build.

## Pacote de entrega

O pacote inclui código-fonte, testes, configurações, lockfile, documentação, PDFs e evidências. Não inclui `node_modules`, `dist`, credenciais, segredos ou dados reais de clientes.

`artifacts/qa/proposta-clara-sprint-01-4.zip`

