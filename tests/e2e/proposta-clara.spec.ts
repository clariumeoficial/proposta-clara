import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const evidenceDir = path.join(process.cwd(), 'artifacts', 'qa', 'sprint-02');
test.beforeAll(() => mkdirSync(evidenceDir, { recursive: true }));

async function clearAppData(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('clariume-proposta-clara');
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
  });
  await page.reload();
}

async function fillProposal(page: import('@playwright/test').Page, suffix = 'Cliente Homologação') {
  await page.getByRole('button', { name: 'Nova proposta' }).click();
  await page.getByLabel('Seu nome ou negócio').fill('Clariume QA');
  await page.getByLabel('Seu contato').fill('qa@clariume.local');
  await page.getByLabel('Nome do cliente').fill(suffix);
  await page.getByLabel('Título da proposta').fill('Serviço de homologação');
  await page.getByLabel('Descrição do serviço').first().fill('Implementação validada');
  await page.getByLabel('Quantidade').first().fill('2');
  await page.getByLabel('Valor unitário').first().fill('125.50');
  await page.getByLabel('Prazo de entrega').fill('5 dias úteis');
  await page.getByLabel('Validade').fill('10 dias');
  await page.getByLabel('Condições de pagamento').fill('50% na aprovação e 50% na entrega');
  await page.getByLabel('Observações e o que está incluso').fill('Escopo fictício para validação técnica.');
}

function savedProposal(index: number, status: 'draft' | 'sent' | 'approved' | 'declined' = 'sent') {
  return {
    id: `qa-proposal-${index}`,
    number: `PC-${String(index).padStart(4, '0')}`,
    status,
    professionalName: 'Clariume QA',
    professionalContact: 'qa@clariume.local',
    clientName: `Cliente ${index}`,
    clientContact: '',
    title: `Proposta ${index}`,
    deadline: '5 dias',
    validUntil: '10 dias',
    paymentTerms: 'À vista',
    notes: '',
    discount: 0,
    items: [{ id: `qa-item-${index}`, description: 'Serviço fictício', quantity: 1, unitPrice: 100 }],
    brandColor: '#FF6B35',
    updatedAt: new Date().toISOString(),
  };
}

test.describe('fluxos comerciais e persistência', () => {
  test.beforeEach(async ({ page }) => clearAppData(page));

  test('primeiro acesso mostra demonstração e permite criar, editar e salvar', async ({ page }) => {
    await expect(page.getByText('Modo demonstração')).toBeVisible();
    await expect(page.getByLabel('Nome do cliente')).toHaveValue('Marina Oliveira');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Nova proposta' }).click();
    await page.getByLabel('Nome do cliente').fill('Cliente Novo');
    await page.getByLabel('Título da proposta').fill('Projeto inicial');
    await page.getByLabel('Descrição do serviço').first().fill('Consultoria');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Proposta PC-0002 salva');
    await expect(page.getByText('Dados locais')).toBeVisible();
  });

  test('duplica, exclui e cancela a exclusão sem reutilizar o número', async ({ page }) => {
    await fillProposal(page);
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await page.getByRole('button', { name: /Histórico/ }).click();
    await expect(page.getByRole('button', { name: /PC-0002 · Serviço de homologação/ })).toBeVisible();

    await page.getByRole('button', { name: 'Duplicar PC-0002' }).click();
    await expect(page.locator('.heading-help')).toContainText('PC-0003');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await page.getByRole('button', { name: /Histórico/ }).click();

    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: 'Excluir PC-0002' }).click();
    await expect(page.getByRole('button', { name: 'Excluir PC-0002' })).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Excluir PC-0002' }).click();
    await expect(page.getByRole('button', { name: 'Excluir PC-0002' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Fechar' }).click();
    await page.getByRole('button', { name: 'Nova proposta' }).click();
    await expect(page.locator('.heading-help')).toContainText('PC-0004');
  });

  test('recupera a proposta e o histórico depois de recarregar', async ({ page }) => {
    await fillProposal(page, 'Cliente Persistente');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Proposta PC-0002 salva neste dispositivo.');
    await page.reload();
    await expect(page.getByLabel('Nome do cliente')).toHaveValue('Cliente Persistente');
    await page.getByRole('button', { name: /Histórico/ }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /PC-0002 · Serviço de homologação Cliente Persistente/ })).toBeVisible();
  });

  test('mantém histórico com 100 propostas e sequência após exclusão', async ({ page }) => {
    const history = Array.from({ length: 100 }, (_, index) => savedProposal(index + 1));
    const logoDataUrl = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#FF6B35"/><text x="40" y="54" text-anchor="middle" font-size="44" fill="#fff">C</text></svg>').toString('base64')}`;
    await page.evaluate(({ history, logoDataUrl }) => {
      localStorage.setItem('clariume-proposta-clara-history-v1', JSON.stringify(history));
      localStorage.setItem('clariume-proposta-clara-current-v1', JSON.stringify(history[99]));
      localStorage.setItem('clariume-proposta-clara-number-sequence-v1', JSON.stringify(history.map((item) => item.number)));
      localStorage.setItem('clariume-proposta-clara-profile-v1', JSON.stringify({ businessName: 'Clariume QA', contact: 'qa@clariume.local', accentColor: '#FF6B35', logoDataUrl }));
    }, { history, logoDataUrl });
    await page.evaluate(async () => {
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase('clariume-proposta-clara');
        request.onsuccess = () => resolve(); request.onerror = () => resolve(); request.onblocked = () => resolve();
      });
    });
    await page.reload();
    const backupDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Backup', exact: true }).click();
    const backupPath = await (await backupDownloadPromise).path();
    const backupBytes = readFileSync(backupPath!);
    expect(backupBytes.length).toBeLessThan(5 * 1024 * 1024);
    const importInput = page.locator('input[type="file"][accept="application/json"]');
    await importInput.setInputFiles({ name: 'large-backup.json', mimeType: 'application/json', buffer: backupBytes });
    const currentBackupDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar dados atuais' }).click();
    await (await currentBackupDownload).path();
    await expect(page.getByRole('button', { name: 'Restaurar backup validado' })).toBeEnabled();
    await page.getByRole('button', { name: 'Restaurar backup validado' }).click();
    await expect(page.getByRole('status')).toContainText('Backup validado e restaurado');
    await page.getByRole('button', { name: /Histórico/ }).click();
    await expect(page.getByText('100 propostas')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Excluir PC-0100' })).toBeVisible();
    await page.getByPlaceholder('Buscar por cliente, título ou número').fill('Cliente 99');
    await expect(page.getByText('Cliente 99')).toBeVisible();
    await page.getByRole('button', { name: 'Fechar' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Nova proposta' }).click();
    await expect(page.locator('.heading-help')).toContainText('PC-0101');
  });

  test('restaura a demonstração com confirmação', async ({ page }) => {
    await page.getByLabel('Nome do cliente').fill('Alteração não salva');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Restaurar demonstração' }).click();
    await expect(page.getByLabel('Nome do cliente')).toHaveValue('Marina Oliveira');
    await expect(page.getByText('Modo demonstração')).toBeVisible();
  });

  test('cadastro de clientes e serviços é reutilizável', async ({ page }) => {
    await page.getByRole('button', { name: 'Biblioteca' }).click();
    await page.getByPlaceholder('Nome do cliente').fill('Cliente Biblioteca');
    await page.getByPlaceholder('E-mail ou WhatsApp (opcional)').fill('cliente@exemplo.local');
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('Cliente Biblioteca')).toBeVisible();
    await page.getByRole('button', { name: 'Serviços', exact: true }).click();
    await page.getByPlaceholder('Nome do serviço').fill('Consultoria recorrente');
    await page.getByPlaceholder('Valor unitário').fill('300');
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('Consultoria recorrente', { exact: true })).toBeVisible();
  });

  test('backup exporta, permite cancelar importação e restaura somente após confirmação', async ({ page }) => {
    await fillProposal(page, 'Cliente Backup');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    const backupDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Backup', exact: true }).click();
    const backupDownload = await backupDownloadPromise;
    const backupPath = await backupDownload.path();
    const payload = readFileSync(backupPath!);
    const restorePayload = JSON.parse(payload.toString()) as { current: { clientName: string } };
    restorePayload.current.clientName = 'Cliente Restaurado';
    const restoreBuffer = Buffer.from(JSON.stringify(restorePayload));

    const importInput = page.locator('input[type="file"][accept="application/json"]');
    await importInput.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: restoreBuffer });
    await expect(page.getByRole('dialog', { name: 'Revisar backup' })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByRole('dialog', { name: 'Revisar backup' })).toHaveCount(0);
    await importInput.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: restoreBuffer });
    await expect(page.getByRole('button', { name: 'Restaurar backup validado' })).toBeDisabled();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar dados atuais' }).click();
    await (await downloadPromise).path();
    await expect(page.getByRole('button', { name: 'Restaurar backup validado' })).toBeEnabled();
    await page.evaluate(() => {
      const prototype = IDBObjectStore.prototype as IDBObjectStore & { __pcOriginalPut?: IDBObjectStore['put'] };
      if (!prototype.__pcOriginalPut) Object.defineProperty(prototype, '__pcOriginalPut', { value: prototype.put, configurable: true, writable: true });
      prototype.put = function () { throw new DOMException('quota', 'QuotaExceededError'); };
    });
    await page.getByRole('button', { name: 'Restaurar backup validado' }).click();
    await expect(page.getByRole('status')).toContainText('armazenamento do navegador está cheio');
    await page.evaluate(() => {
      const prototype = IDBObjectStore.prototype as IDBObjectStore & { __pcOriginalPut?: IDBObjectStore['put'] };
      if (prototype.__pcOriginalPut) Object.defineProperty(prototype, 'put', { value: prototype.__pcOriginalPut, writable: true, configurable: true });
    });
    await page.reload();
    await expect(page.getByLabel('Nome do cliente')).toHaveValue('Cliente Backup');
  });

  test('valores comerciais mantêm precisão intermediária e arredondamento em centavos', async ({ page }) => {
    await page.getByLabel('Nome do cliente').fill('Cliente Centavos');
    await page.getByLabel('Título da proposta').fill('Arredondamento');
    await page.getByLabel('Descrição do serviço').first().fill('Unidade fracionada');
    await page.getByLabel('Quantidade').first().fill('3');
    await page.getByLabel('Valor unitário').first().fill('10.005');
    for (const index of [1, 2]) {
      await page.getByLabel('Descrição do serviço').nth(index).fill('');
      await page.getByLabel('Valor unitário').nth(index).fill('0');
    }
    await expect(page.locator('.total-line strong')).toContainText('R$ 30,03');
    await expect(page.locator('.paper-item strong')).toContainText('R$ 30,03');
  });
});

test('responsividade não cria rolagem horizontal e gera evidências', async ({ page }) => {
  const viewports = [
    [320, 568], [360, 800], [390, 844], [768, 1024], [1366, 768], [1920, 1080],
  ] as const;
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Editar proposta' })).toBeVisible();
    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(horizontalOverflow, `${width}x${height} apresentou rolagem horizontal`).toBeFalsy();
    await page.screenshot({ path: path.join(evidenceDir, `viewport-${width}x${height}.png`), fullPage: true });
  }
});

test('mantém rascunho incompleto após recarregar sem tratá-lo como corrupção', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova proposta' }).click();
  await page.getByLabel('Nome do cliente').fill('Rascunho em edição');
  await page.getByLabel('Descrição do serviço').first().fill('Ainda em elaboração');
  await page.reload();
  await expect(page.getByLabel('Nome do cliente')).toHaveValue('Rascunho em edição');
  await expect(page.getByLabel('Descrição do serviço').first()).toHaveValue('Ainda em elaboração');
  await expect(page.getByText('Dados locais')).toBeVisible();
});

test('restaurar demonstração preserva uma proposta real no histórico', async ({ page }) => {
  await page.goto('/');
  await fillProposal(page, 'Cliente Real');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Proposta PC-0002 salva');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Restaurar demonstração' }).click();
  await page.getByRole('button', { name: /Histórico/ }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: /PC-0002 · Serviço de homologação Cliente Real/ })).toBeVisible();
});

test('recupera de legado corrompido sem impedir a inicialização e oferece arquivo de recuperação', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('clariume-proposta-clara-current-v1', JSON.stringify({ id: 'legacy-current', number: 'PC-0008', status: 'draft', items: [{ id: 'legacy-item', description: 'Legado', quantity: 1, unitPrice: 100 }] }));
    localStorage.setItem('clariume-proposta-clara-history-v1', JSON.stringify([null]));
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Editar proposta' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('histórico armazenado');
  const recoveryDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Recuperação' }).click();
  expect(await (await recoveryDownload).path()).toBeTruthy();
});

test('não confirma sucesso durante falha transitória e permite nova tentativa', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const prototype = IDBObjectStore.prototype as IDBObjectStore & { __pcOriginalPut?: IDBObjectStore['put'] };
    if (!prototype.__pcOriginalPut) Object.defineProperty(prototype, '__pcOriginalPut', { value: prototype.put, configurable: true, writable: true });
    prototype.put = function () { throw new DOMException('quota', 'QuotaExceededError'); };
  });
  await page.getByLabel('Nome do cliente').fill('Falha transitória');
  await expect(page.getByRole('status')).toContainText('armazenamento do navegador está cheio');
  await expect(page.getByRole('alert').filter({ hasText: 'Alterações ainda não gravadas' })).toBeVisible();
  await page.evaluate(() => {
    const prototype = IDBObjectStore.prototype as IDBObjectStore & { __pcOriginalPut?: IDBObjectStore['put'] };
    if (prototype.__pcOriginalPut) Object.defineProperty(prototype, 'put', { value: prototype.__pcOriginalPut, writable: true, configurable: true });
  });
  await page.getByLabel('Título da proposta').fill('Persistência recuperada');
  await expect(page.getByRole('alert').filter({ hasText: 'Alterações ainda não gravadas' })).toHaveCount(0);
});

test('bloqueia compartilhamento e status final de proposta incompleta', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova proposta' }).click();
  await expect(page.locator('.heading-help')).toContainText('PC-0002');
  await page.getByRole('button', { name: 'WhatsApp' }).click();
  await expect(page.getByRole('status')).toContainText('Não é possível compartilhar');
  await page.getByLabel('Status').selectOption('sent');
  await expect(page.getByLabel('Status')).toHaveValue('draft');
});

test('migra o legado do localStorage uma vez e preserva a origem', async ({ page }) => {
  const legacy = savedProposal(7);
  await page.goto('/');
  await page.evaluate(async ({ legacy }) => {
    localStorage.clear();
    localStorage.setItem('clariume-proposta-clara-current-v1', JSON.stringify(legacy));
    localStorage.setItem('clariume-proposta-clara-history-v1', JSON.stringify([legacy]));
    localStorage.setItem('clariume-proposta-clara-clients-v1', JSON.stringify([]));
    localStorage.setItem('clariume-proposta-clara-services-v1', JSON.stringify([]));
    localStorage.setItem('clariume-proposta-clara-profile-v1', JSON.stringify({ businessName: '', contact: '', accentColor: '#FF6B35' }));
    localStorage.setItem('clariume-proposta-clara-number-sequence-v1', JSON.stringify(['PC-0007']));
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('clariume-proposta-clara');
      request.onsuccess = () => resolve(); request.onerror = () => resolve(); request.onblocked = () => resolve();
    });
  }, { legacy });
  await page.reload();
  await expect(page.getByLabel('Nome do cliente')).toHaveValue('Cliente 7');
  await page.reload();
  await expect(page.getByLabel('Nome do cliente')).toHaveValue('Cliente 7');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('clariume-proposta-clara-current-v1'))).toContain('Cliente 7');
  await expect(page.getByText('Dados locais')).toBeVisible();
});

test('detecta alteração concorrente entre abas antes de sobrescrever', async ({ page }) => {
  const second = await page.context().newPage();
  await page.goto('/');
  await second.goto('/');
  await page.getByLabel('Nome do cliente').fill('Cliente da primeira aba');
  await expect(second.getByRole('alert').filter({ hasText: 'Outra aba alterou os dados' })).toBeVisible();
  await second.close();
});

test('impressão/PDF oculta a interface e gera documentos de 1, 10 e 50 itens', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Perfil' }).click();
  await page.locator('input[type="file"][accept="image/png,image/jpeg,image/svg+xml"]').setInputFiles({ name: 'clariume.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="16" fill="#FF6B35"/><text x="40" y="54" text-anchor="middle" font-size="44" fill="#fff">C</text></svg>') });
  await expect(page.getByAltText('Prévia do logotipo')).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar ao documento' }).click();
  await page.getByLabel('Nome do cliente').fill('Cliente PDF');
  await page.getByLabel('Título da proposta').fill('Proposta para impressão');
  await page.getByLabel('Descrição do serviço').first().fill('Item principal');
  await page.getByLabel('Quantidade').first().fill('2');
  await page.getByLabel('Valor unitário').first().fill('125.50');
  await page.getByLabel('Descrição do serviço').nth(1).fill('Pesquisa e referências');
  await page.getByLabel('Quantidade').nth(1).fill('3');
  await page.getByLabel('Valor unitário').nth(1).fill('40');
  await page.getByLabel('Descrição do serviço').nth(2).fill('Entrega final');
  await page.getByLabel('Quantidade').nth(2).fill('1');
  await page.getByLabel('Valor unitário').nth(2).fill('80');
  await page.getByLabel('Desconto').fill('25');
  await page.getByLabel('Observações e o que está incluso').fill('Observação extensa para verificar quebra de linha e paginação. '.repeat(18));
  await expect(page.locator('.total-line strong')).toContainText('R$ 426,00');
  await expect(page.locator('.paper-total strong')).toContainText('R$ 426,00');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.app-chrome')).toHaveCount(2);
  await expect(page.locator('.app-chrome').first()).toBeHidden();
  await expect(page.locator('.app-chrome').nth(1)).toBeHidden();
  await expect(page.locator('.editor-panel')).toBeHidden();
  await page.screenshot({ path: path.join(evidenceDir, 'pdf-print-1-item.png'), fullPage: true });
  await page.pdf({ path: path.join(evidenceDir, 'proposta-1-item.pdf'), format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } });

  await page.emulateMedia({ media: 'screen' });
  for (let index = 2; index <= 10; index += 1) await page.getByRole('button', { name: 'Adicionar item' }).click();
  const descriptions = page.getByLabel('Descrição do serviço');
  for (let index = 1; index < 10; index += 1) await descriptions.nth(index).fill(`Item detalhado ${index + 1}`);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: path.join(evidenceDir, 'proposta-10-itens.pdf'), format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } });

  await page.emulateMedia({ media: 'screen' });
  for (let index = 11; index <= 50; index += 1) await page.getByRole('button', { name: 'Adicionar item' }).click();
  for (let index = 10; index < 50; index += 1) await descriptions.nth(index).fill(`Item detalhado ${index + 1}`);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: path.join(evidenceDir, 'proposta-50-itens.pdf'), format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } });
});

test('PWA carrega novamente sem rede após o primeiro acesso', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) await navigator.serviceWorker.ready;
  });
  await page.getByLabel('Nome do cliente').fill('Cliente Offline');
  await page.getByLabel('Título da proposta').fill('Proposta offline');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel('Nome do cliente')).toHaveValue('Cliente Offline');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('salva neste dispositivo');
  await context.setOffline(false);
});

test('dashboard calcula indicadores reais e exclui demonstração e duplicação', async ({ page }) => {
  const approved = savedProposal(20, 'approved');
  const sent = { ...savedProposal(21, 'sent'), validUntil: '01/01/2020' };
  const declined = savedProposal(22, 'declined');
  await page.goto('/');
  await page.evaluate(async ({ approved, sent, declined }) => {
    localStorage.clear();
    localStorage.setItem('clariume-proposta-clara-history-v1', JSON.stringify([approved, approved, sent, declined]));
    localStorage.setItem('clariume-proposta-clara-current-v1', JSON.stringify(approved));
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('clariume-proposta-clara');
      request.onsuccess = () => resolve(); request.onerror = () => resolve(); request.onblocked = () => resolve();
    });
  }, { approved, sent, declined });
  await page.reload();
  await page.getByRole('button', { name: 'Visão geral' }).click();
  await expect(page.getByRole('heading', { name: 'Acompanhe suas propostas' })).toBeVisible();
  await expect(page.getByText('Propostas salvas', { exact: true })).toBeVisible();
  await expect(page.getByText('3 proposta(s) fora de rascunho')).toBeVisible();
  await expect(page.getByText('Enviadas com validade vencida')).toBeVisible();
  await page.screenshot({ path: path.join(evidenceDir, 'sprint-02-dashboard-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(evidenceDir, 'sprint-02-dashboard-mobile.png'), fullPage: true });
});

test('central de propostas filtra vencidas e ciclo de status registra data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova proposta' }).click();
  await page.getByLabel('Seu nome ou negócio').fill('Clariume QA');
  await page.getByLabel('Nome do cliente').fill('Cliente Status');
  await page.getByLabel('Título da proposta').fill('Ciclo comercial');
  await page.getByLabel('Descrição do serviço').first().fill('Serviço');
  await page.getByLabel('Valor unitário').first().fill('100');
  await page.getByLabel('Status').selectOption('sent');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('salva neste dispositivo');
  await expect.poll(async () => page.evaluate(async () => new Promise<string | undefined>((resolve, reject) => {
    const request = indexedDB.open('clariume-proposta-clara');
    request.onsuccess = () => { const tx = request.result.transaction('snapshots', 'readonly'); const get = tx.objectStore('snapshots').get('app-state'); get.onsuccess = () => resolve(get.result?.state?.proposal?.sentAt); get.onerror = () => reject(get.error); };
    request.onerror = () => reject(request.error);
  }))).toBeTruthy();
  await page.getByRole('button', { name: /Propostas/ }).click();
  await page.getByLabel('Filtrar status').selectOption('sent');
  await page.getByLabel('Filtrar período').selectOption('all');
  await page.getByLabel('Ordenar propostas').selectOption('recent');
  await page.getByLabel('Vencidas').check();
  await expect(page.getByText('Nenhuma proposta encontrada')).toBeVisible();
});
