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
npm run lint
npm run typecheck
npm run build
```

## Funcionalidades do MVP

- Editor de proposta com prévia simultânea no desktop e fluxo empilhado no celular.
- Cadastro reutilizável de clientes e serviços frequentes.
- Numeração automática (`PC-0001`, `PC-0002`...), status e histórico com busca e filtro.
- Duplicação de propostas e restauração da demonstração fictícia.
- Logotipo e cor de destaque aplicados ao documento e ao PDF.
- Backup e importação em JSON, sem servidor.

## Escopo e privacidade

Esta versão é local-first: propostas, histórico e backups ficam no navegador/dispositivo. Não há login, backend, sincronização, assinatura digital, emissão fiscal, cobrança ou envio automático para WhatsApp. O botão de impressão permite salvar como PDF pelo próprio navegador.

Os dados da demonstração são fictícios. Para uso comercial, o comprador deve fazer backups regularmente e inserir somente os dados necessários dos clientes. Limpar os dados do navegador, trocar de dispositivo ou usar outro navegador pode remover o conteúdo se não houver backup.

## Demonstração x comercial

A demonstração abre com uma proposta fictícia pronta para explorar. A versão comercial deve ser distribuída com o pacote/URL definido pela operação de venda, sem dados de clientes reais e com instruções de backup. Não há login, sincronização, licença, backend ou promessa de armazenamento em nuvem.

## Evidências de revisão visual

As capturas da revisão desktop, tablet e mobile ficam em `artifacts/ui-review/`. A referência anterior está em `before-desktop.png`; as novas versões estão em `after-desktop.png`, `after-tablet-real.png` e `after-mobile-real.png`.
