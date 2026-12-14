# Proposta Clara

Produto comercial da Clariume para autônomos e prestadores de serviço criarem propostas profissionais, com cálculo de itens, biblioteca de clientes e serviços, numeração automática, status, histórico, personalização do documento, impressão/PDF pelo navegador e mensagem pronta para WhatsApp.

## Executar localmente

```bash
npm install
npm run dev
```

## Validação

```bash
npm test
npm run test:e2e
npm run lint
npm run typecheck
npm run build
```

O teste E2E usa Playwright contra o build servido por `vite preview`, em uma porta local isolada. O relatório e as evidências da homologação ficam em `docs/qa/sprint-01-report.md` e `artifacts/qa/sprint-01/`.

## Funcionalidades do MVP

- Editor de proposta com prévia simultânea no desktop e fluxo empilhado no celular.
- Cadastro reutilizável de clientes e serviços frequentes.
- Numeração automática (`PC-0001`, `PC-0002`...), status, datas do ciclo comercial e histórico com busca, filtros, ordenação e propostas vencidas.
- Visão geral com valor enviado, valor aprovado, propostas aguardando resposta, recusadas, taxa de aprovação, ticket médio aprovado e vencimentos.
- Lista de atenção com mensagem de acompanhamento para copiar manualmente; o produto não envia mensagens sozinho.
- Duplicação de propostas e restauração da demonstração fictícia.
- Logotipo e cor de destaque aplicados ao documento e ao PDF.
- Backup e importação em JSON, sem servidor.
- Histórico sem limite artificial de 50 registros; a aplicação preserva a sequência de numeração mesmo após exclusões.
- Importação com validação completa, resumo do conteúdo e confirmação explícita; o backup atual pode ser exportado antes da restauração.
- Persistência local centralizada em IndexedDB, com snapshot transacional, revisão otimista, limite de cota e conflito entre abas via BroadcastChannel.
- Se o IndexedDB estiver indisponível, o produto entra explicitamente em modo temporário de memória, mantém o aviso de risco e não confirma salvamento permanente.
- Validação de valores, identificadores, status, estruturas importadas e logotipos.

## Escopo e privacidade

Esta versão é local-first: propostas, histórico e backups ficam no IndexedDB do navegador/dispositivo. Não há login, backend, sincronização entre dispositivos, assinatura digital, emissão fiscal, cobrança ou envio automático para WhatsApp. O botão de impressão permite salvar como PDF pelo próprio navegador.

O formato de backup atual é a versão 3. Backups das versões 1 e 2 continuam aceitos e são convertidos durante a restauração somente quando a estrutura original passa pela validação compatível. A migração única do localStorage legado para o IndexedDB é versionada, idempotente e não apaga a origem. A aplicação não substitui automaticamente dados corrompidos por dados fictícios; quando detecta um problema de persistência, mantém o conteúdo bruto disponível para exportação de recuperação e bloqueia a gravação daquele estado até revisão.

Cada alteração é gravada como um snapshot completo em uma única transação. Se outra aba tiver gravado antes, a revisão é recusada e a sessão mostra um aviso persistente em vez de sobrescrever dados silenciosamente. A numeração é única somente dentro do dispositivo; sem sincronização não existe garantia de unicidade global.

Os dados da demonstração são fictícios e nunca entram nos indicadores reais. O backup comum é um arquivo restaurável de até 5 MB e até 5.000 propostas, clientes e serviços; o produto nunca descarta registros para caber no limite. A aplicação avisa a partir de 4 MB e, se o arquivo exceder a capacidade, a exportação restaurável é recusada com aviso. O botão **Recuperação** preserva a sessão integral e os dados legados brutos para análise manual; esse arquivo não é aceito como restauração automática.
O dashboard considera somente registros salvos no histórico e deduplica pelo identificador. “Valor enviado” soma propostas fora de rascunho, “aguardando resposta” considera status enviada, “taxa de aprovação” é aprovadas ÷ (aprovadas + recusadas) e “vencidas” são propostas enviadas cuja validade em `dd/mm/aaaa` ou `aaaa-mm-dd` já passou. Períodos usam a data de envio, aprovação ou recusa; em registros antigos sem essa data, usam a última atualização disponível. Nenhum registro antigo recebe datas inventadas.

Para uso comercial, o comprador deve fazer backups regularmente e inserir somente os dados necessários dos clientes. Rascunhos podem permanecer incompletos e continuam armazenáveis; somente compartilhamento, PDF e status comercial final exigem validação completa. Limpar os dados do navegador, trocar de dispositivo ou usar outro navegador pode remover o conteúdo se não houver backup.

## Demonstração x comercial

A demonstração abre com uma proposta fictícia pronta para explorar. A versão comercial deve ser distribuída com o pacote/URL definido pela operação de venda, sem dados de clientes reais e com instruções de backup. Não há login, sincronização, licença, backend ou promessa de armazenamento em nuvem.

## Sprint 03 — prontidão comercial

A Sprint 03 é a etapa final de fechamento comercial: congelar uma versão, reconciliar demo, entrega, catálogo e materiais, confirmar checkout e condições da Eduzz, definir suporte e revisar o pacote do comprador. Ela não adiciona backend, login, sincronização ou novos módulos. O backlog e os critérios estão em `docs/qa/sprint-03-readiness.md`.

## Evidências de revisão visual

As capturas da revisão desktop, tablet e mobile ficam em `artifacts/ui-review/`. A referência anterior está em `before-desktop.png`; as novas versões estão em `after-desktop.png`, `after-tablet-real.png` e `after-mobile-real.png`.
