# Proposta Clara — Sprint 01 | Relatório de homologação técnica

Data da homologação: 13/12/2026  
Escopo: Sprint 01 + correções comprovadas pela homologação 01.1  
Ambiente: build de produção servido localmente por Vite Preview, dados fictícios e contexto de navegador isolado.

## Resumo executivo

A Sprint 01 foi homologada localmente com sucesso. Os fluxos críticos de edição, persistência, histórico, numeração, backup/importação, impressão/PDF, responsividade e PWA offline foram exercitados sem uso de dados reais.

Resultado final:

- 16 testes unitários aprovados em 3 arquivos.
- 11 testes ponta a ponta aprovados em 1 arquivo Playwright.
- Lint aprovado.
- Typecheck aprovado.
- Build de produção aprovado com manifesto e service worker PWA.
- Auditoria de dependências de produção: 0 vulnerabilidades.
- Nenhum push, merge ou publicação externa foi realizado.

## Sprint 01.2 — encerramento técnico

### Auditoria de dependências

Foram executados os comandos completos, sem aplicar correção forçada:

- `npm audit`: encontrou 9 vulnerabilidades transitivas em ferramentas de desenvolvimento — 6 moderadas, 1 alta e 2 críticas.
- `npm audit --omit=dev`: 0 vulnerabilidades.

As ocorrências estão concentradas em `@vitest/mocker`, `vitest`, `vite`, `vite-node`, `esbuild`, `workbox-build`/`glob`/`minimatch` e `tinypool`. Os impactos descritos pelo relatório são leitura arbitrária/traversal e injeção de código nos mocks do Vitest, exposição de respostas pelo servidor de desenvolvimento do esbuild, problemas de cancelamento/padrões no glob/minimatch e poluição de protótipo com possibilidade de execução remota no tinypool.

O impacto real desta entrega está restrito ao ambiente local de testes e build: essas dependências ficam em `devDependencies` e não são incluídas no bundle de produção. O servidor de desenvolvimento usado na homologação ficou limitado a `127.0.0.1`. A auditoria de produção passou sem alertas. Não foi executado `npm audit fix --force`, pois o próprio npm indica upgrade major do Vitest para 5.1.2; não foi identificado update não disruptivo que removesse o conjunto crítico sem nova homologação. O risco residual permanece documentado e deve ser tratado em uma tarefa própria de atualização das ferramentas.

### Validação raster dos PDFs

Os três PDFs foram renderizados com PyMuPDF 2.2, instalado somente no ambiente de validação, sem adicioná-lo ao produto. Foram inspecionadas todas as 7 páginas renderizadas:

- `proposta-1-item.pdf`: 1 página.
- `proposta-10-itens.pdf`: 2 páginas.
- `proposta-50-itens.pdf`: 4 páginas.

A inspeção visual confirmou margens consistentes, ausência de cortes e sobreposições, paginação contínua, legibilidade, logotipo, subtotal/total, condições comerciais e observações. A interface do aplicativo não aparece no documento impresso. A extração de texto também não encontrou rótulos de interface como “Salvar proposta”, “Histórico”, “Backup”, “Importar” ou “Demonstração local”. Não foi necessário alterar o gerador de PDF.

As evidências raster estão em `artifacts/qa/sprint-01/pdf-rendered/`, com uma imagem por página.

### Validação final da Sprint 01.2

Os comandos abaixo foram executados novamente após a renderização e a revisão:

- testes unitários: aprovado — 16 testes em 3 arquivos;
- testes Playwright: aprovado — 11 testes;
- lint: aprovado;
- typecheck: aprovado;
- build de produção: aprovado;
- `git diff --check`: aprovado;
- `npm audit --omit=dev`: aprovado, 0 vulnerabilidades;
- `npm audit`: executado, com as 9 vulnerabilidades de ferramentas de desenvolvimento documentadas acima.

O pacote de homologação foi atualizado sem `node_modules`, `dist`, `.env`, credenciais, tokens, segredos, repositório Git ou dados reais de clientes. Nenhum push, merge ou publicação foi realizado. A decisão de aprovação definitiva permanece com o Product Owner.

## Problemas encontrados e classificação

### P1 — rolagem horizontal em telas de 320 px

O grid global do editor mantinha uma coluna mínima de 420 px depois das regras responsivas, provocando overflow em celulares estreitos. Corrigido com uma regra final para empilhar editor e prévia até 860 px.

### P2 — confirmação indevida ao iniciar uma proposta já salva

A aplicação considerava toda proposta não-demo como não salva. Isso fazia uma proposta já persistida pedir confirmação ao iniciar outra e podia interromper a sequência de numeração. Corrigido comparando o conteúdo atual com o registro correspondente no histórico, ignorando apenas `updatedAt`.

### P2 — separação entre Vitest e Playwright

O comando `npm test` inicialmente coletava o arquivo E2E como se fosse um teste Vitest. O script foi ajustado para excluir `tests/e2e/**`; o Playwright permanece disponível em `npm run test:e2e`.

### P2 — vulnerabilidades somente em dependências de desenvolvimento

`npm audit --omit=dev` encontrou 0 vulnerabilidades. A auditoria completa reportou 9 vulnerabilidades transitivas em Vitest/Vite/esbuild, Workbox/glob/minimatch e tinypool. A correção automática forçada exigiria upgrade major do Vitest e não foi aplicada sem avaliação de compatibilidade.

## Correções realizadas

- Adicionado Playwright com servidor de preview isolado na porta 4190.
- Criado `playwright.config.ts` com relatório HTML e artefatos de falha.
- Criados 11 cenários E2E com dados fictícios.
- Corrigido o overflow responsivo até 860 px.
- Corrigida a detecção de alterações não salvas.
- Ajustado o comando oficial de testes unitários.
- Ignorados no lint e no Git os artefatos gerados de QA.
- Geradas evidências para 320×568, 360×800, 390×844, 768×1024, 1366×768 e 1920×1080.
- Gerados PDFs de 1, 10 e 50 itens com descrição extensa.

## Evidências

Em `artifacts/qa/sprint-01/`:

- `viewport-320x568.png`
- `viewport-360x800.png`
- `viewport-390x844.png`
- `viewport-768x1024.png`
- `viewport-1366x768.png`
- `viewport-1920x1080.png`
- `pdf-print-1-item.png`
- `proposta-1-item.pdf` — 1 página, 1 item.
- `proposta-10-itens.pdf` — 2 páginas, 10 itens.
- `proposta-50-itens.pdf` — 4 páginas, 50 itens.
- `pdf-rendered/proposta-1-item-page-1.png`
- `pdf-rendered/proposta-10-itens-page-1.png` e `page-2.png`
- `pdf-rendered/proposta-50-itens-page-1.png` até `page-4.png`

As capturas confirmam a interface empilhada no mobile, a edição/prévia lado a lado no desktop, ausência de rolagem horizontal e ocultação da interface no modo de impressão.

## Cenários E2E aprovados

1. Primeiro acesso com demonstração.
2. Criação, edição e salvamento.
3. Duplicação.
4. Exclusão com cancelamento e confirmação.
5. Persistência após recarregamento.
6. Histórico com 100 propostas.
7. Numeração sem reutilização após exclusão.
8. Restauração da demonstração.
9. Biblioteca de clientes e serviços.
10. Exportação, importação cancelada e restauração de backup.
11. Arredondamento monetário.
12. Responsividade nas seis resoluções solicitadas.
13. Impressão/PDF com 1, 10 e 50 itens.
14. PWA com reabertura offline e persistência offline.

Os itens 1–11 estão agrupados na suíte de fluxos; os cenários de responsividade, PDF e PWA são testes adicionais no mesmo arquivo. A suíte executou 11 testes automatizados, cobrindo os 14 comportamentos acima por agrupamento.

## Integridade, segurança e privacidade

- Não foram usados dados reais de clientes.
- Não foram encontrados arquivos `.env`, chaves, tokens, certificados ou arquivos com nomes de segredo no conjunto preparado.
- Backups são validados antes da restauração e a aplicação não sinaliza sucesso quando a escrita falha.
- Falhas de armazenamento, dados corrompidos, backups legados/incompatíveis, limite de tamanho e conflitos entre abas continuam cobertos pelos testes unitários da Sprint 01.
- O armazenamento segue local-first; não há login, backend, sincronização ou armazenamento em nuvem.
- A aplicação continua adequada para demonstração e uso local, mas não deve ser apresentada como sistema multiusuário ou solução de armazenamento seguro em nuvem.

## Arquivos modificados ou criados

- `.gitignore`
- `README.md`
- `package.json`
- `package-lock.json`
- `playwright.config.ts`
- `src/main.tsx`
- `src/domain.ts`
- `src/domain.test.ts`
- `src/persistence.ts`
- `src/persistence.test.ts`
- `src/backup.ts`
- `src/backup.test.ts`
- `src/index.css`
- `tests/e2e/proposta-clara.spec.ts`
- `docs/qa/sprint-01-report.md`

## Riscos e limitações restantes

- `localStorage` continua sujeito a limpeza do navegador, troca de dispositivo, limitações de cota e ausência de sincronização.
- A restauração ainda depende do backup atual ser exportado antes da confirmação; uma falha física do dispositivo não é recuperável pela aplicação.
- O PDF é gerado pelo mecanismo de impressão do navegador; não existe motor PDF dedicado.
- Não há suíte E2E para navegadores além de Chromium.
- A auditoria completa mantém vulnerabilidades transitivas de ferramentas de desenvolvimento; a atualização deve ser feita em tarefa própria, com revisão de breaking changes e nova homologação.

## Recomendação ao Product Owner

A Sprint 01 está tecnicamente pronta para revisão do PO e para homologação visual independente. Não aprovar publicação comercial como produto robusto multiusuário sem uma próxima etapa com IndexedDB ou backend, autenticação, controle de acesso, sincronização, política de retenção e observabilidade.

Esta entrega permanece apenas local. O próximo passo autorizado pode ser revisão do relatório e, separadamente, decisão sobre atualização das dependências de desenvolvimento e migração futura do armazenamento.
