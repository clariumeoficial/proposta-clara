import { describe, expect, it } from 'vitest';
import { createBackupPayload, parseBackupText } from './backup';
import { DEFAULT_BRAND, DEMO_PROPOSAL, EMPTY_PROPOSAL, SavedProposal } from './domain';

const saved: SavedProposal = { ...DEMO_PROPOSAL, updatedAt: '2026-12-13T10:00:00.000Z' };

describe('backups do Proposta Clara', () => {
  it('aceita backup atual e produz resumo sem alterar os dados em memória', () => {
    const payload = createBackupPayload({ current: DEMO_PROPOSAL, history: [saved], clients: [{ id: 'client-1', name: 'Cliente', contact: '' }], services: [{ id: 'service-1', description: 'Serviço', unitPrice: 100 }], brand: DEFAULT_BRAND, usedNumbers: ['PC-0001'] });
    const result = parseBackupText(JSON.stringify(payload));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.summary).toEqual({ version: 3, proposals: 1, clients: 1, services: 1, hasProfile: false });
      expect(result.data.current.clientName).toBe('Marina Oliveira');
    }
  });

  it('converte backup legado sem sequência de numeração', () => {
    const legacy = { version: 2, current: EMPTY_PROPOSAL, history: [saved], clients: [], services: [], brand: DEFAULT_BRAND };
    const result = parseBackupText(JSON.stringify(legacy));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.legacy).toBe(true);
      expect(result.data.usedNumbers).toEqual(['PC-0001']);
    }
  });

  it('recusa estrutura inválida e arquivo grande sem lançar exceção', () => {
    const malformed = parseBackupText('{"current":null,"history":[]}');
    const oversized = parseBackupText('x'.repeat(5 * 1024 * 1024 + 1));

    expect(malformed.ok).toBe(false);
    expect(oversized.ok).toBe(false);
  });

  it('recusa itens com identificadores duplicados', () => {
    const payload = createBackupPayload({
      current: { ...DEMO_PROPOSAL, items: [{ ...DEMO_PROPOSAL.items[0], id: 'same' }, { ...DEMO_PROPOSAL.items[1], id: 'same' }] },
      history: [], clients: [], services: [], brand: DEFAULT_BRAND, usedNumbers: ['PC-0001'],
    });
    const result = parseBackupText(JSON.stringify(payload));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((issue) => issue.path.includes('items') && issue.message.includes('duplicado'))).toBe(true);
  });

  it('recusa dados incompatíveis sem convertê-los silenciosamente', () => {
    const invalid = createBackupPayload({ current: { ...DEMO_PROPOSAL, discount: 'dez' as unknown as number }, history: [], clients: [], services: [], brand: DEFAULT_BRAND, usedNumbers: [] });
    const result = parseBackupText(JSON.stringify(invalid));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((issue) => issue.path === 'discount')).toBe(true);
  });

  it('recusa duas propostas diferentes com o mesmo número', () => {
    const first = { ...saved, id: 'first', number: 'PC-0009' };
    const second = { ...saved, id: 'second', number: 'PC-0009' };
    const result = parseBackupText(JSON.stringify(createBackupPayload({ current: first, history: [second], clients: [], services: [], brand: DEFAULT_BRAND, usedNumbers: ['PC-0009'] })));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((issue) => issue.message.includes('número duplicado'))).toBe(true);
  });

  it('preserva logotipo histórico e separa recuperação bruta', () => {
    const logo = 'data:image/svg+xml;base64,PHN2Zy8+';
    const payload = createBackupPayload({
      current: { ...DEMO_PROPOSAL, brandLogo: logo }, history: [], clients: [], services: [],
      brand: { ...DEFAULT_BRAND, logoDataUrl: logo }, usedNumbers: ['PC-0001'],
    });
    expect(payload.kind).toBe('restore');
    expect(payload.current.brandLogo).toBe(logo);
    expect(payload.brand.logoDataUrl).toBe(logo);

    const recovery = createBackupPayload({ ...payload, kind: 'recovery', legacyRaw: { current: '{dados legados}' } });
    const parsed = parseBackupText(JSON.stringify(recovery));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.recovery).toBe(true);

    const legacyDedup = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;
    const legacyCurrent = legacyDedup.current as Record<string, unknown>;
    delete legacyCurrent.brandLogo;
    const restored = parseBackupText(JSON.stringify({ ...legacyDedup, version: 3 }));
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.data.current.brandLogo).toBe(logo);
  });
});
