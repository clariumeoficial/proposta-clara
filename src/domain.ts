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
  createdAt?: string;
  sentAt?: string;
  approvedAt?: string;
  declinedAt?: string;
};

export type SavedProposal = Proposal & { updatedAt: string };

export type ClientProfile = { id: string; name: string; contact: string };
export type ServicePreset = { id: string; description: string; unitPrice: number };
export type BrandProfile = { businessName: string; contact: string; accentColor: string; logoDataUrl?: string };

export type DashboardPeriod = 'current-month' | 'previous-month' | 'last-30-days' | 'all';
export type DashboardMetrics = {
  totalProposals: number;
  sentCount: number;
  sentValueCents: number;
  approvedCount: number;
  approvedValueCents: number;
  pendingCount: number;
  pendingValueCents: number;
  declinedCount: number;
  approvalRate: number;
  averageApprovedCents: number;
  overdue: SavedProposal[];
};

export type ValidationIssue = { path: string; message: string };

const MAX_TEXT_LENGTH = 5000;
const MAX_NAME_LENGTH = 240;
const MAX_SAFE_QUANTITY = 1_000_000;
const MAX_SAFE_MONEY = 100_000_000;
const MAX_SAFE_TOTAL_CENTS = Number.MAX_SAFE_INTEGER;
const MAX_LOGO_DATA_LENGTH = 2 * 1024 * 1024;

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function hasValidId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 200;
}

function hasValidDataUrl(value: unknown): value is string | undefined {
  if (value === undefined || value === '') return true;
  if (typeof value !== 'string' || value.length > MAX_LOGO_DATA_LENGTH) return false;
  return /^data:image\/(png|jpeg|svg\+xml);base64,[a-z0-9+/=]+$/i.test(value);
}

function hasValidColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function checkText(issues: ValidationIssue[], path: string, value: unknown, required = false, max = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string') {
    issues.push({ path, message: 'deve ser texto.' });
  } else if (required && value.trim().length === 0) {
    issues.push({ path, message: 'é obrigatório.' });
  } else if (value.length > max) {
    issues.push({ path, message: `não pode ultrapassar ${max} caracteres.` });
  }
}

function checkOptionalDate(issues: ValidationIssue[], path: string, value: unknown) {
  if (value !== undefined && (typeof value !== 'string' || Number.isNaN(Date.parse(value)))) issues.push({ path, message: 'data inválida.' });
}

export function validateProposal(input: unknown, options: { requireReady?: boolean } = {}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input)) return [{ path: 'proposta', message: 'estrutura inválida.' }];

  if (!hasValidId(input.id) && !(input.id === '' && !options.requireReady)) issues.push({ path: 'id', message: 'identificador inválido.' });
  checkText(issues, 'number', input.number, false, 40);
  if (input.status !== undefined && !STATUS_VALUES.includes(input.status as ProposalStatus)) issues.push({ path: 'status', message: 'status inválido.' });
  checkText(issues, 'professionalName', input.professionalName, Boolean(options.requireReady), MAX_NAME_LENGTH);
  checkText(issues, 'professionalContact', input.professionalContact, false, MAX_NAME_LENGTH);
  checkText(issues, 'clientName', input.clientName, Boolean(options.requireReady), MAX_NAME_LENGTH);
  checkText(issues, 'clientContact', input.clientContact, false, MAX_NAME_LENGTH);
  checkText(issues, 'title', input.title, Boolean(options.requireReady), MAX_NAME_LENGTH);
  checkText(issues, 'deadline', input.deadline, false, 300);
  checkText(issues, 'validUntil', input.validUntil, false, 100);
  checkText(issues, 'paymentTerms', input.paymentTerms, false, 1000);
  checkText(issues, 'notes', input.notes, false, MAX_TEXT_LENGTH);
  checkOptionalDate(issues, 'createdAt', input.createdAt);
  checkOptionalDate(issues, 'sentAt', input.sentAt);
  checkOptionalDate(issues, 'approvedAt', input.approvedAt);
  checkOptionalDate(issues, 'declinedAt', input.declinedAt);

  if (!isFiniteNumber(input.discount) || input.discount < 0 || input.discount > MAX_SAFE_MONEY) {
    issues.push({ path: 'discount', message: 'desconto inválido.' });
  }
  if (!hasValidColor(input.brandColor)) issues.push({ path: 'brandColor', message: 'cor inválida.' });
  if (!hasValidDataUrl(input.brandLogo)) issues.push({ path: 'brandLogo', message: 'logotipo inválido ou maior que 2 MB.' });

  if (!Array.isArray(input.items) || input.items.length === 0) {
    issues.push({ path: 'items', message: 'adicione pelo menos um item.' });
  } else {
    const ids = new Set<string>();
    let describedItems = 0;
    input.items.forEach((item, index) => {
      const path = `items[${index}]`;
      if (!isRecord(item)) {
        issues.push({ path, message: 'item inválido.' });
        return;
      }
      if (!hasValidId(item.id) || ids.has(String(item.id))) issues.push({ path: `${path}.id`, message: 'identificador ausente ou duplicado.' });
      if (hasValidId(item.id)) ids.add(item.id);
      checkText(issues, `${path}.description`, item.description, false, MAX_NAME_LENGTH);
      if (!isFiniteNumber(item.quantity) || item.quantity < 0 || item.quantity > MAX_SAFE_QUANTITY) issues.push({ path: `${path}.quantity`, message: 'quantidade inválida.' });
      if (!isFiniteNumber(item.unitPrice) || item.unitPrice < 0 || item.unitPrice > MAX_SAFE_MONEY) issues.push({ path: `${path}.unitPrice`, message: 'valor unitário inválido.' });
      if (typeof item.description === 'string' && item.description.trim()) describedItems += 1;
    });
    if (options.requireReady && describedItems === 0) issues.push({ path: 'items', message: 'inclua ao menos um item descrito.' });
  }

  const canCalculateDiscount = Array.isArray(input.items) && input.items.every((item) => isRecord(item) && isFiniteNumber(item.quantity) && isFiniteNumber(item.unitPrice));
  if (options.requireReady && canCalculateDiscount && (!isFiniteNumber(input.discount) || input.discount > calculateTotals(input as Pick<Proposal, 'items' | 'discount'>).subtotalCents / 100)) {
    issues.push({ path: 'discount', message: 'não pode ser maior que o subtotal.' });
  }
  return issues;
}

export function validateClientProfile(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input)) return [{ path: 'cliente', message: 'estrutura inválida.' }];
  if (!hasValidId(input.id)) issues.push({ path: 'id', message: 'identificador inválido.' });
  checkText(issues, 'name', input.name, true, MAX_NAME_LENGTH);
  checkText(issues, 'contact', input.contact, false, MAX_NAME_LENGTH);
  return issues;
}

export function validateServicePreset(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input)) return [{ path: 'serviço', message: 'estrutura inválida.' }];
  if (!hasValidId(input.id)) issues.push({ path: 'id', message: 'identificador inválido.' });
  checkText(issues, 'description', input.description, true, MAX_NAME_LENGTH);
  if (!isFiniteNumber(input.unitPrice) || input.unitPrice < 0 || input.unitPrice > MAX_SAFE_MONEY) issues.push({ path: 'unitPrice', message: 'valor unitário inválido.' });
  return issues;
}

export function validateBrandProfile(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input)) return [{ path: 'brand', message: 'estrutura inválida.' }];
  checkText(issues, 'businessName', input.businessName, false, MAX_NAME_LENGTH);
  checkText(issues, 'contact', input.contact, false, MAX_NAME_LENGTH);
  if (!hasValidColor(input.accentColor)) issues.push({ path: 'accentColor', message: 'cor inválida.' });
  if (!hasValidDataUrl(input.logoDataUrl)) issues.push({ path: 'logoDataUrl', message: 'logotipo inválido ou maior que 2 MB.' });
  return issues;
}

export function validateBackup(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input)) return [{ path: 'backup', message: 'estrutura inválida.' }];
  issues.push(...validateProposal(input.current, { requireReady: false }));
  if (!Array.isArray(input.history)) issues.push({ path: 'history', message: 'histórico inválido.' });
  else {
    const ids = new Set<string>();
    input.history.forEach((item, index) => {
      issues.push(...validateProposal(item, { requireReady: false }).map((issue) => ({ ...issue, path: `history[${index}].${issue.path}` })));
      if (isRecord(item) && hasValidId(item.id)) {
        if (ids.has(item.id)) issues.push({ path: `history[${index}].id`, message: 'identificador duplicado.' });
        ids.add(item.id);
      }
      if (isRecord(item) && (typeof item.updatedAt !== 'string' || Number.isNaN(Date.parse(item.updatedAt)))) issues.push({ path: `history[${index}].updatedAt`, message: 'data de atualização inválida.' });
    });
    const knownNumbers = new Map<string, string>();
    const current = isRecord(input.current) ? input.current : null;
    if (current && typeof current.number === 'string' && current.number) knownNumbers.set(current.number, String(current.id));
    input.history.forEach((item, index) => {
      if (!isRecord(item) || typeof item.number !== 'string' || !item.number) return;
      const owner = knownNumbers.get(item.number);
      if (owner && owner !== String(item.id)) issues.push({ path: `history[${index}].number`, message: 'número duplicado em propostas diferentes.' });
      else knownNumbers.set(item.number, String(item.id));
    });
  }
  if (!Array.isArray(input.clients)) issues.push({ path: 'clients', message: 'clientes inválidos.' });
  else {
    const ids = new Set<string>();
    input.clients.forEach((item, index) => {
      issues.push(...validateClientProfile(item).map((issue) => ({ ...issue, path: `clients[${index}].${issue.path}` })));
      if (isRecord(item) && hasValidId(item.id)) {
        if (ids.has(item.id)) issues.push({ path: `clients[${index}].id`, message: 'identificador duplicado.' });
        ids.add(item.id);
      }
    });
  }
  if (!Array.isArray(input.services)) issues.push({ path: 'services', message: 'serviços inválidos.' });
  else {
    const ids = new Set<string>();
    input.services.forEach((item, index) => {
      issues.push(...validateServicePreset(item).map((issue) => ({ ...issue, path: `services[${index}].${issue.path}` })));
      if (isRecord(item) && hasValidId(item.id)) {
        if (ids.has(item.id)) issues.push({ path: `services[${index}].id`, message: 'identificador duplicado.' });
        ids.add(item.id);
      }
    });
  }
  issues.push(...validateBrandProfile(input.brand).map((issue) => ({ ...issue, path: `brand.${issue.path}` })));
  if (!Array.isArray(input.usedNumbers) || input.usedNumbers.some((item) => typeof item !== 'string' || !/^PC-\d+$/.test(item))) {
    issues.push({ path: 'usedNumbers', message: 'sequência de numeração inválida.' });
  }
  return issues;
}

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
    ? source.items.map((item, index) => {
      const candidate: Record<string, unknown> = isRecord(item) ? item : {};
      const quantity = Number(candidate.quantity);
      const unitPrice = Number(candidate.unitPrice);
      return {
        id: String(candidate.id || `item-${index + 1}`),
        description: String(candidate.description ?? ''),
        quantity: Number.isFinite(quantity) ? quantity : 1,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
      };
    })
    : fallback.items;
  return {
    ...fallback, ...source, id: String(source.id ?? fallback.id ?? ''), number: String(source.number ?? fallback.number ?? ''), status,
    professionalName: String(source.professionalName ?? ''), professionalContact: String(source.professionalContact ?? ''), clientName: String(source.clientName ?? ''), clientContact: String(source.clientContact ?? ''), title: String(source.title ?? ''), deadline: String(source.deadline ?? ''), validUntil: String(source.validUntil ?? ''), paymentTerms: String(source.paymentTerms ?? ''), notes: String(source.notes ?? ''),
    discount: Number.isFinite(Number(source.discount)) ? Number(source.discount) : 0, items, brandColor: String(source.brandColor ?? LEGACY_ACCENT), brandLogo: source.brandLogo,
    ...(typeof source.createdAt === 'string' ? { createdAt: source.createdAt } : {}),
    ...(typeof source.sentAt === 'string' ? { sentAt: source.sentAt } : {}),
    ...(typeof source.approvedAt === 'string' ? { approvedAt: source.approvedAt } : {}),
    ...(typeof source.declinedAt === 'string' ? { declinedAt: source.declinedAt } : {}),
  };
}

export function nextProposalNumber(proposals: Array<Pick<Proposal, 'number'>>): string {
  const highest = proposals.reduce((current, item) => Math.max(current, Number(item.number?.match(/(\d+)$/)?.[1] ?? 0)), 0);
  return `PC-${String(highest + 1).padStart(4, '0')}`;
}

export function proposalMessage(proposal: Proposal): string {
  const totals = calculateTotals(proposal);
  const items = proposal.items.filter((item) => item.description.trim()).map((item) => `• ${item.description} — ${Math.max(0, item.quantity)} × ${item.unitPrice === 0 ? 'grátis' : formatBRL(Math.max(0, toCents(item.unitPrice)))} = ${formatBRL(itemTotalCents(item))}\n`).join('');
  const discountLine = totals.discountCents > 0 ? `\nDesconto: ${formatBRL(totals.discountCents)}` : '';
  return `Olá, ${proposal.clientName || 'tudo bem'}!\n\nSegue a proposta ${proposal.number || ''}: *${proposal.title || 'Serviço'}*\n\n${items}Subtotal: ${formatBRL(totals.subtotalCents)}${discountLine}\nTotal: *${formatBRL(totals.totalCents)}*\n\nPrazo: ${proposal.deadline || 'a combinar'}\nPagamento: ${proposal.paymentTerms || 'a combinar'}\nValidade: ${proposal.validUntil || 'a combinar'}\n\n${proposal.notes || ''}\n\n${proposal.professionalName || 'Atenciosamente'}`.trim();
}

export function validateReadyForShare(proposal: unknown): ValidationIssue[] {
  const issues = validateProposal(proposal, { requireReady: true });
  if (!isRecord(proposal) || !Array.isArray(proposal.items)) return issues;
  const items = proposal.items.filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.description === 'string' && item.description.trim().length > 0);
  proposal.items.forEach((item, index) => {
    if (!isRecord(item) || typeof item.description !== 'string' || item.description.trim()) return;
    const quantity = typeof item.quantity === 'number' && Number.isFinite(item.quantity) ? item.quantity : 0;
    const unitPrice = typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) ? item.unitPrice : 0;
    if (quantity > 0 || unitPrice > 0) issues.push({ path: `items[${index}].description`, message: 'descreva ou remova este item antes de finalizar.' });
  });
  items.forEach((item, index) => {
    if (typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity <= 0) issues.push({ path: `items[${index}].quantity`, message: 'deve ser maior que zero para compartilhar.' });
    if (typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice < 0) issues.push({ path: `items[${index}].unitPrice`, message: 'não pode ser negativo.' });
  });
  if (items.length === 0) issues.push({ path: 'items', message: 'inclua ao menos um item descrito antes de compartilhar.' });
  if (issues.length === 0) {
    const totals = calculateTotals(proposal as Pick<Proposal, 'items' | 'discount'>);
    if (!Number.isSafeInteger(totals.subtotalCents) || !Number.isSafeInteger(totals.totalCents) || totals.subtotalCents > MAX_SAFE_TOTAL_CENTS) {
      issues.push({ path: 'totais', message: 'os valores ultrapassam o limite seguro de cálculo.' });
    }
  }
  return issues;
}

export function isDemoProposal(proposal: Pick<Proposal, 'id' | 'number'>): boolean {
  return proposal.id === DEMO_PROPOSAL.id || proposal.id === 'demo-proposta-clara' || proposal.number === DEMO_PROPOSAL.number && proposal.id.startsWith('demo-');
}

export function proposalReferenceDate(proposal: Proposal & Partial<Pick<SavedProposal, 'updatedAt'>>): string | undefined {
  if (proposal.status === 'approved' && proposal.approvedAt) return proposal.approvedAt;
  if (proposal.status === 'declined' && proposal.declinedAt) return proposal.declinedAt;
  if (proposal.status === 'sent' && proposal.sentAt) return proposal.sentAt;
  return proposal.updatedAt || proposal.createdAt;
}

function parseDateOnly(value: string): Date | undefined {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/) || trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const [first, second, third] = match.slice(1).map(Number);
  const date = match[1].length === 4 ? new Date(first, second - 1, third, 23, 59, 59, 999) : new Date(third, second - 1, first, 23, 59, 59, 999);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function isProposalOverdue(proposal: Proposal, now = new Date()): boolean {
  if (proposal.status !== 'sent') return false;
  const validUntil = parseDateOnly(proposal.validUntil);
  return Boolean(validUntil && validUntil.getTime() < now.getTime());
}

export function matchesDashboardPeriod(proposal: Proposal & Partial<Pick<SavedProposal, 'updatedAt'>>, period: DashboardPeriod, now = new Date()): boolean {
  if (period === 'all') return true;
  const reference = proposalReferenceDate(proposal);
  if (!reference) return false;
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) return false;
  if (period === 'last-30-days') return date.getTime() >= now.getTime() - 30 * 24 * 60 * 60 * 1000 && date.getTime() <= now.getTime();
  if (period === 'current-month') return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return date.getFullYear() === previous.getFullYear() && date.getMonth() === previous.getMonth();
}

export function calculateDashboardMetrics(input: Array<Proposal & Partial<Pick<SavedProposal, 'updatedAt'>>>, period: DashboardPeriod = 'all', now = new Date()): DashboardMetrics {
  const proposals = [...new Map(input.filter((item) => !isDemoProposal(item)).map((item) => [item.id, item])).values()]
    .filter((item) => matchesDashboardPeriod(item, period, now));
  const sent = proposals.filter((item) => item.status !== 'draft');
  const approved = proposals.filter((item) => item.status === 'approved');
  const pending = proposals.filter((item) => item.status === 'sent');
  const declined = proposals.filter((item) => item.status === 'declined');
  const approvedValueCents = approved.reduce((sum, item) => sum + calculateTotals(item).totalCents, 0);
  const sentValueCents = sent.reduce((sum, item) => sum + calculateTotals(item).totalCents, 0);
  const pendingValueCents = pending.reduce((sum, item) => sum + calculateTotals(item).totalCents, 0);
  const decisiveCount = approved.length + declined.length;
  return {
    totalProposals: proposals.length,
    sentCount: sent.length,
    sentValueCents,
    approvedCount: approved.length,
    approvedValueCents,
    pendingCount: pending.length,
    pendingValueCents,
    declinedCount: declined.length,
    approvalRate: decisiveCount === 0 ? 0 : approved.length / decisiveCount,
    averageApprovedCents: approved.length === 0 ? 0 : Math.round(approvedValueCents / approved.length),
    overdue: pending.filter((item): item is SavedProposal => 'updatedAt' in item && isProposalOverdue(item)).map((item) => item as SavedProposal),
  };
}

export function proposalFollowUpMessage(proposal: Proposal): string {
  return `Olá, ${proposal.clientName || 'tudo bem'}! Passando para saber se você conseguiu avaliar a proposta ${proposal.number || ''} — ${proposal.title || 'nosso serviço'}. Se quiser, posso esclarecer qualquer ponto.\n\n${proposal.professionalName || 'Atenciosamente'}`.trim();
}
