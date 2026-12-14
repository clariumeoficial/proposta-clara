import { describe, expect, it } from 'vitest';
import { calculateDashboardMetrics, calculateTotals, DEMO_PROPOSAL, formatBRL, isProposalOverdue, nextProposalNumber, normalizeProposal, Proposal, proposalMessage, toCents, validateProposal, validateReadyForShare } from './domain';

const proposal: Proposal = { id: 'test', number: 'PC-0002', status: 'draft', professionalName: 'Teste', professionalContact: '', clientName: 'Cliente', clientContact: '', title: 'Serviço', deadline: '', validUntil: '', paymentTerms: '', notes: '', discount: 10, brandColor: '#14B8A6', items: [{ id: '1', description: 'Item', quantity: 2, unitPrice: 12.345 }, { id: '2', description: 'Outro', quantity: 1, unitPrice: 5 }] };

describe('cálculos do Proposta Clara', () => {
  it('preserva precisão intermediária e arredonda cada subtotal em centavos', () => { expect(toCents(12.345)).toBe(1235); expect(calculateTotals(proposal)).toEqual({ subtotalCents: 2970, discountCents: 1000, totalCents: 1970 }); });
  it('não permite desconto maior que o subtotal', () => { expect(calculateTotals({ items: [{ id: '1', description: 'Item', quantity: 1, unitPrice: 8 }], discount: 20 }).totalCents).toBe(0); });
  it('neutraliza quantidade e preço negativos', () => { expect(calculateTotals({ items: [{ id: '1', description: 'Item', quantity: -2, unitPrice: -8 }], discount: 0 }).totalCents).toBe(0); });
  it('formata valores em reais', () => { expect(formatBRL(12345)).toContain('123,45'); });
  it('monta mensagem sem expor campos vazios como undefined', () => { expect(proposalMessage(proposal)).toContain('19,70'); expect(proposalMessage(proposal)).not.toContain('undefined'); });
  it('mantém subtotal, desconto e total coerentes na mensagem', () => { const message = proposalMessage(proposal); expect(message).toContain('Subtotal:'); expect(message).toContain('29,70'); expect(message).toContain('Desconto:'); expect(message).toContain('10,00'); expect(message).toContain('Total:'); expect(message).toContain('19,70'); });
  it('compara um cenário comercial conhecido entre cálculo, mensagem e documento', () => {
    const commercial = { ...proposal, discount: 25, items: [{ id: '1', description: 'Item principal', quantity: 2, unitPrice: 125.5 }, { id: '2', description: 'Pesquisa', quantity: 3, unitPrice: 40 }, { id: '3', description: 'Entrega', quantity: 1, unitPrice: 80 }] };
    expect(calculateTotals(commercial)).toEqual({ subtotalCents: 45100, discountCents: 2500, totalCents: 42600 });
    const message = proposalMessage(commercial).replace(/\u00a0/g, ' ');
    expect(message).toContain('Subtotal: R$ 451,00');
    expect(message).toContain('Desconto: R$ 25,00');
    expect(message).toContain('Total: *R$ 426,00*');
  });
  it('mantém compatibilidade com propostas antigas sem número ou status', () => {
    const legacy = normalizeProposal({ clientName: 'Cliente', title: 'Serviço', items: [{ id: '1', description: 'Item', quantity: 1, unitPrice: 10 }] });
    expect(legacy.status).toBe('draft');
    expect(legacy.brandColor).toBe('#14B8A6');
    expect(legacy.items[0].unitPrice).toBe(10);
  });
  it('gera numeração sequencial para novas propostas', () => {
    expect(nextProposalNumber([{ number: 'PC-0001' }, { number: 'PC-0012' }, { number: '' }])).toBe('PC-0013');
  });

  it('mantém a sequência acima de 50 propostas sem truncamento de regra', () => {
    const proposals = Array.from({ length: 60 }, (_, index) => ({ number: `PC-${String(index + 1).padStart(4, '0')}` }));
    expect(nextProposalNumber(proposals)).toBe('PC-0061');
  });

  it('valida proposta pronta e rejeita valores inválidos', () => {
    expect(validateProposal(DEMO_PROPOSAL, { requireReady: true })).toEqual([]);
    expect(validateProposal({ ...DEMO_PROPOSAL, status: 'sent', items: [{ ...DEMO_PROPOSAL.items[0], quantity: Number.NaN }] }, { requireReady: true }).some((issue) => issue.path.includes('quantity'))).toBe(true);
    expect(validateProposal({ ...DEMO_PROPOSAL, status: 'approved', clientName: '' }, { requireReady: true }).some((issue) => issue.path === 'clientName')).toBe(true);
  });
  it('bloqueia compartilhamento de proposta incompleta ou com quantidade zero', () => {
    expect(validateReadyForShare({ ...DEMO_PROPOSAL, clientName: '' }).some((issue) => issue.path === 'clientName')).toBe(true);
    expect(validateReadyForShare({ ...DEMO_PROPOSAL, items: [{ ...DEMO_PROPOSAL.items[0], quantity: 0 }] }).some((issue) => issue.path.includes('quantity'))).toBe(true);
  });
  it('permite item gratuito descrito e bloqueia item comercial sem descrição', () => {
    expect(validateReadyForShare({ ...DEMO_PROPOSAL, items: [{ ...DEMO_PROPOSAL.items[0], description: 'Bônus', unitPrice: 0 }] })).toEqual([]);
    expect(validateReadyForShare({ ...DEMO_PROPOSAL, items: [{ ...DEMO_PROPOSAL.items[0], description: '', unitPrice: 20 }] }).some((issue) => issue.path.includes('description'))).toBe(true);
  });
  it('calcula o dashboard sem demonstração ou duplicação e trata taxa de aprovação', () => {
    const approved = { ...DEMO_PROPOSAL, id: 'approved-1', number: 'PC-0002', status: 'approved' as const, validUntil: '20/12/2026', approvedAt: '2026-12-05T10:00:00.000Z', updatedAt: '2026-12-05T10:00:00.000Z' };
    const sent = { ...DEMO_PROPOSAL, id: 'sent-1', number: 'PC-0003', status: 'sent' as const, validUntil: '10/12/2026', sentAt: '2026-12-06T10:00:00.000Z', updatedAt: '2026-12-06T10:00:00.000Z' };
    const declined = { ...DEMO_PROPOSAL, id: 'declined-1', number: 'PC-0004', status: 'declined' as const, declinedAt: '2026-12-07T10:00:00.000Z', updatedAt: '2026-12-07T10:00:00.000Z' };
    const draft = { ...DEMO_PROPOSAL, id: 'draft-1', number: 'PC-0005', status: 'draft' as const, updatedAt: '2026-12-08T10:00:00.000Z' };
    const metrics = calculateDashboardMetrics([DEMO_PROPOSAL, approved, approved, sent, declined, draft], 'current-month', new Date('2026-12-13T12:00:00.000Z'));
    expect(metrics.totalProposals).toBe(4);
    expect(metrics.sentCount).toBe(3);
    expect(metrics.pendingCount).toBe(1);
    expect(metrics.declinedCount).toBe(1);
    expect(metrics.approvalRate).toBe(0.5);
    expect(metrics.averageApprovedCents).toBe(185000);
    expect(metrics.overdue.map((item) => item.id)).toEqual(['sent-1']);
    expect(isProposalOverdue(approved, new Date('2026-12-13T12:00:00.000Z'))).toBe(false);
  });
  it('filtra períodos sem inventar datas para registros legados', () => {
    const legacy = { ...DEMO_PROPOSAL, id: 'legacy-1', number: 'PC-0009', status: 'approved' as const };
    expect(calculateDashboardMetrics([legacy], 'current-month', new Date('2026-12-13T12:00:00.000Z')).totalProposals).toBe(0);
    const recent = { ...legacy, updatedAt: '2026-12-01T10:00:00.000Z' };
    expect(calculateDashboardMetrics([recent], 'current-month', new Date('2026-12-13T12:00:00.000Z')).totalProposals).toBe(1);
  });
});
