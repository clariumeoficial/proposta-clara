import { describe, expect, it } from 'vitest';
import { createAppRepository, readStored, storageErrorMessage } from './persistence';

describe('persistência transacional', () => {
  it('grava um snapshot inteiro e rejeita uma revisão obsoleta', async () => {
    const repository = createAppRepository({ count: 0 });
    const first = await repository.commit({ count: 2 }, 0);
    expect(first).toMatchObject({ ok: true, revision: 1, durable: false });

    const stale = await repository.commit({ count: 3 }, 0);
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.reason).toBe('conflict');
  });

  it('não transforma JSON legado corrompido em estado válido', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => '{not-json' } });
    const result = readStored('pc-test-invalid', { safe: true });
    expect(result.status).toBe('invalid');
    expect(result.value).toEqual({ safe: true });
    expect(result.raw).toBe('{not-json');
  });

  it('explica falhas sem sugerir que a gravação foi concluída', () => {
    expect(storageErrorMessage('unavailable')).toContain('memória');
    expect(storageErrorMessage('conflict')).toContain('Outra aba');
    expect(storageErrorMessage('quota')).toContain('backup');
  });

  it('usa o legado em memória sem confirmar persistência permanente', async () => {
    const repository = createAppRepository({ count: 0 });
    const loaded = await repository.load(() => ({ state: { count: 7 }, warnings: [], blocked: false, raw: { legacy: '{"count":7}' } }));

    expect(loaded.source).toBe('memory');
    expect(loaded.state).toEqual({ count: 7 });
    expect(loaded.warnings.join(' ')).toContain('memória');

    const result = await repository.commit({ count: 8 }, loaded.revision);
    expect(result).toMatchObject({ ok: true, durable: false });
  });

  it('recusa uma gravação estruturalmente inválida sem alterar o estado em memória', async () => {
    const repository = createAppRepository({ count: 0 }, { validate: (value) => typeof value === 'object' && value !== null && 'count' in value });
    await repository.load(() => ({ state: { count: 1 }, warnings: [], blocked: false, raw: {} }));
    const result = await repository.commit({ wrong: true } as unknown as { count: number }, 0);

    expect(result).toMatchObject({ ok: false, reason: 'corrupt' });
  });
});
