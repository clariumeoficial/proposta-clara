# Proposta Clara

Produto comercial da Clariume para autônomos e prestadores de serviço criarem propostas profissionais, com cálculo de itens, condições comerciais, impressão/PDF pelo navegador e mensagem pronta para WhatsApp.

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

## Escopo e privacidade

Esta versão é local-first: propostas, histórico e backups ficam no navegador/dispositivo. Não há login, backend, sincronização, assinatura digital, emissão fiscal, cobrança ou envio automático para WhatsApp. O botão de impressão permite salvar como PDF pelo próprio navegador.

Os dados da demonstração são fictícios. Para uso comercial, o comprador deve fazer backups regularmente e inserir somente os dados necessários dos clientes.

## Demonstração x comercial

A demonstração inicia com uma proposta fictícia para que a pessoa entenda o fluxo imediatamente. A versão comercial preparada para entrega é o mesmo aplicativo com identidade Clariume, sem dados de clientes reais e com instruções de backup; a autorização e o formato final de distribuição ainda dependem da plataforma de venda.
