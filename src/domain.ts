export type ProposalStatus = 'draft' | 'sent' | 'approved' | 'declined';

export type ProposalItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type Proposal = {
  id: string;
  number: string;
  status: ProposalStatus;
  professionalName: string;
  professionalContact: string;
  clientName: string;
  clientContact: string;
  title: string;
  deadline: string;
  validUntil: string;
  paymentTerms: string;
  notes: string;
  discount: number;
  items: ProposalItem[];
  brandColor: string;
  brandLogo?: string;
};

export type SavedProposal = Proposal & { updatedAt: string };

export type ClientProfile = { id: string; name: string; contact: string };
export type ServicePreset = { id: string; description: string; unitPrice: number };
export type BrandProfile = { businessName: string; contact: string; accentColor: string; logoDataUrl?: string };

export const DEFAULT_ACCENT = '#FF6B35';
const LEGACY_ACCENT = '#14B8A6';
export const DEFAULT_BRAND: BrandProfile = { businessName: '', contact: '', accentColor: DEFAULT_ACCENT };

export const DEMO_PROPOSAL: Proposal = {
  id: 'demo-proposta-clara', number: 'PC-0001', status: 'draft',
  professionalName: 'Estúdio Aurora', professionalContact: 'contato@estudioaurora.com.br · (11) 99999-0000',
  clientName: 'Marina Oliveira', clientContact: 'marina@exemplo.com', title: 'Identidade visual para lançamento',
  deadline: '15 dias úteis após aprovação', validUntil: '20/12/2026', paymentTerms: '50% na aprovação e 50% na entrega',
  notes: 'Inclui uma reunião inicial, duas rodadas de ajustes e entrega dos arquivos finais.', discount: 0,
  items: [
    { id: 'demo-1', description: 'Direção visual e referências', quantity: 1, unitPrice: 480 },
    { id: 'demo-2', description: 'Logo e paleta de cores', quantity: 1, unitPrice: 950 },
    { id: 'demo-3', description: 'Kit de arquivos para redes sociais', quantity: 1, unitPrice: 420 },
  ],
  brandColor: DEFAULT_ACCENT,
};

export const EMPTY_PROPOSAL: Proposal = {
  id: '', number: '', status: 'draft', professionalName: '', professionalContact: '', clientName: '', clientContact: '',
  title: '', deadline: '', validUntil: '', paymentTerms: '', notes: '', discount: 0,
  items: [{ id: 'item-1', description: '', quantity: 1, unitPrice: 0 }], brandColor: DEFAULT_ACCENT,
};

const STATUS_VALUES: ProposalStatus[] = ['draft', 'sent', 'approved', 'declined'];

export function toCents(value: number): number { return Math.round((Number.isFinite(value) ? value : 0) * 100); }
export function fromCents(value: number): number { return value / 100; }
export function itemTotalCents(item: ProposalItem): number { return Math.round(Math.max(0, item.quantity) * Math.max(0, toCents(item.unitPrice))); }
export function calculateTotals(proposal: Pick<Proposal, 'items' | 'discount'>) {
  const subtotalCents = proposal.items.reduce((sum, item) => sum + itemTotalCents(item), 0);
  const discountCents = Math.min(subtotalCents, Math.max(0, toCents(proposal.discount)));
  return { subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}
export function formatBRL(cents: number): string { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(fromCents(cents)); }
export function createId(): string { return `proposal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
export function statusLabel(status: ProposalStatus): string { return { draft: 'Rascunho', sent: 'Enviada', approved: 'Aprovada', declined: 'Recusada' }[status]; }

export function normalizeProposal(input: Partial<Proposal> | null | undefined, fallback: Proposal = EMPTY_PROPOSAL): Proposal {
  const source = input ?? fallback;
  const status = STATUS_VALUES.includes(source.status as ProposalStatus) ? source.status as ProposalStatus : 'draft';
  const items = Array.isArray(source.items) && source.items.length > 0
    ? source.items.map((item, index) => ({ id: item.id || `item-${index + 1}`, description: String(item.description ?? ''), quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1, unitPrice: Number.isFinite(Number(item.unitPrice)) ? Number(item.unitPrice) : 0 }))
    : fallback.items;
  return {
    ...fallback, ...source, id: String(source.id ?? fallback.id ?? ''), number: String(source.number ?? fallback.number ?? ''), status,
    professionalName: String(source.professionalName ?? ''), professionalContact: String(source.professionalContact ?? ''), clientName: String(source.clientName ?? ''), clientContact: String(source.clientContact ?? ''), title: String(source.title ?? ''), deadline: String(source.deadline ?? ''), validUntil: String(source.validUntil ?? ''), paymentTerms: String(source.paymentTerms ?? ''), notes: String(source.notes ?? ''),
    discount: Number.isFinite(Number(source.discount)) ? Number(source.discount) : 0, items, brandColor: String(source.brandColor ?? LEGACY_ACCENT), brandLogo: source.brandLogo,
  };
}

export function nextProposalNumber(proposals: Array<Pick<Proposal, 'number'>>): string {
  const highest = proposals.reduce((current, item) => Math.max(current, Number(item.number?.match(/(\d+)$/)?.[1] ?? 0)), 0);
  return `PC-${String(highest + 1).padStart(4, '0')}`;
}

export function proposalMessage(proposal: Proposal): string {
  const totals = calculateTotals(proposal);
  const items = proposal.items.filter((item) => item.description.trim()).map((item) => `• ${item.description} — ${Math.max(0, item.quantity)} × ${formatBRL(Math.max(0, toCents(item.unitPrice)))} = ${formatBRL(itemTotalCents(item))}\n`).join('');
  return `Olá, ${proposal.clientName || 'tudo bem'}!\n\nSegue a proposta ${proposal.number || ''}: *${proposal.title || 'Serviço'}*\n\n${items}Total: *${formatBRL(totals.totalCents)}*\n\nPrazo: ${proposal.deadline || 'a combinar'}\nPagamento: ${proposal.paymentTerms || 'a combinar'}\nValidade: ${proposal.validUntil || 'a combinar'}\n\n${proposal.notes || ''}\n\n${proposal.professionalName || 'Atenciosamente'}`.trim();
}
