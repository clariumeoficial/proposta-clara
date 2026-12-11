import { describe, expect, it } from 'vitest';
import { calculateTotals, formatBRL, Proposal, proposalMessage, toCents } from './domain';

const proposal: Proposal = { id: 'test', professionalName: 'Teste', professionalContact: '', clientName: 'Cliente', clientContact: '', title: 'Serviço', deadline: '', validUntil: '', paymentTerms: '', notes: '', discount: 10, items: [{ id: '1', description: 'Item', quantity: 2, unitPrice: 12.345 }, { id: '2', description: 'Outro', quantity: 1, unitPrice: 5 }] };

describe('cálculos do Proposta Clara', () => {
  it('preserva precisão intermediária e arredonda cada subtotal em centavos', () => { expect(toCents(12.345)).toBe(1235); expect(calculateTotals(proposal)).toEqual({ subtotalCents: 2970, discountCents: 1000, totalCents: 1970 }); });
  it('não permite desconto maior que o subtotal', () => { expect(calculateTotals({ items: [{ id: '1', description: 'Item', quantity: 1, unitPrice: 8 }], discount: 20 }).totalCents).toBe(0); });
  it('neutraliza quantidade e preço negativos', () => { expect(calculateTotals({ items: [{ id: '1', description: 'Item', quantity: -2, unitPrice: -8 }], discount: 0 }).totalCents).toBe(0); });
  it('formata valores em reais', () => { expect(formatBRL(12345)).toContain('123,45'); });
  it('monta mensagem sem expor campos vazios como undefined', () => { expect(proposalMessage(proposal)).toContain('19,70'); expect(proposalMessage(proposal)).not.toContain('undefined'); });
});
