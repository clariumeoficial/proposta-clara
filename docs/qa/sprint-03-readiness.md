# Proposta Clara — Sprint 03 | Prontidão comercial

Data de formalização: 14/12/2026  
Escopo: fechamento comercial e operacional da versão local-first.  
Fora do escopo: backend, autenticação, sincronização, licença técnica, novos dashboards e grandes refatorações.

## Objetivo

Colocar no mercado uma ferramenta útil e confiável, com uma oferta honesta e uma entrega compreensível. A Sprint 03 não é uma expansão ampla de funcionalidades.

## Estado técnico de entrada

O núcleo da Sprint 02 permanece preservado: IndexedDB, funcionamento offline, snapshot transacional, backup/importação validado, indicadores comerciais, PDF, PWA e fluxo mobile. Nesta operação não foi encontrado P0/P1 técnico que exigisse mudança nesses módulos.

## Correção local realizada

- Alinhado o nome do pacote em `package.json` e `package-lock.json` para `proposta-clara`, eliminando a identidade residual `clariume-product-starter` no artefato do projeto.

## Backlog priorizado

### P0 — antes do lançamento comercial

- **PC-040 — Congelar release candidate:** definir commit/tag, executar testes e build a partir da mesma versão e atualizar evidências.
- **PC-041 — Fechar checkout e pagamento:** confirmar manualmente produto Eduzz, checkout, R$ 39, pagamento único, moderação, garantia e reembolso.
- **PC-042 — Separar demonstração e entrega:** definir URL/pacote comercial independente ou declarar explicitamente que a URL é compartilhável e não individualizada.
- **PC-043 — Unificar materiais:** alinhar página de vendas, ficha, Eduzz, catálogo, preço, URLs, CTA e limitações reais.
- **PC-044 — Fechar confiança e suporte:** definir canal oficial, atualização, privacidade, garantia/reembolso e instruções de primeiro acesso.

### P1 — prontidão operacional

- **PC-045 — Pacote do comprador:** acesso, instalação PWA, primeira proposta, backup, restauração, PDF e limitações.
- **PC-046 — Lançamento controlado:** acompanhar manualmente os primeiros compradores e registrar acesso, primeiro uso, backup, suporte e reembolso.
- **PC-047 — Runbook de suporte:** procedimentos para backup, restauração, conflitos entre abas, limite de arquivo e troca de dispositivo.

### P2 — depois do lançamento

- **PC-048:** atualizar vulnerabilidades do toolchain com nova homologação.
- **PC-049:** revisar vendas, dúvidas, reembolsos e chamados após 30 dias.

### P3 — fora desta Sprint

Login, backend, sincronização, licença técnica, cobrança integrada, WhatsApp automático, emissão fiscal, agenda e CRM.

## Estratégia comercial proposta

- Preço inicial: **R$ 39,00**, pagamento único, conforme decisão comercial desta operação.
- Entrega: aplicação web/PWA e instruções de primeiro acesso, com atualizações corretivas e de compatibilidade enquanto o produto for mantido.
- Transparência: dados no dispositivo, sem login, nuvem, sincronização, cobrança, assinatura digital ou envio automático.
- Limitação de acesso: sem backend não há individualização técnica; uma URL pública pode ser compartilhada. Isso não deve ser descrito como licença exclusiva.
- Suporte: clariume.oficial@gmail.com; prazo de resposta deve ser comunicado somente quando definido pelo fundador.

## Estado comercial observado

Em consulta somente leitura ao cadastro da Eduzz em 14/12/2026, o produto 3172961 apareceu como **Pode Vender** e **Ativo**, com cobrança **Única**, preço de R$ 39,00, checkout `https://chk.eduzz.com/E05N42AK9X` e entrega `proposta-clara-entrega-010.zip`. O painel exibia prazo de reembolso de 7 dias e aprovação automática ativada. A consulta não alterou a plataforma.

## Critérios de aceite

1. A versão apresentada, a versão pública, o catálogo e os materiais apontam para o mesmo artefato.
2. A compra, confirmação e entrega são testadas manualmente na plataforma antes de anunciar.
3. O comprador consegue abrir, criar uma proposta, salvar, exportar backup e gerar PDF.
4. O comprador é informado sobre armazenamento local, backups e perda potencial ao limpar/trocar o navegador.
5. Não existe P0/P1 aberto sem tratamento ou decisão explícita.

## Parecer de entrada

**Aprovada como sprint de prontidão comercial; lançamento final ainda não aprovado.** A decisão depende de itens externos P0 e de uma versão congelada do release.
