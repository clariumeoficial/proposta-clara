import {
  BrandProfile,
  ClientProfile,
  DEFAULT_BRAND,
  normalizeProposal,
  Proposal,
  SavedProposal,
  ServicePreset,
  validateBackup,
  validateBrandProfile,
  validateClientProfile,
  validateProposal,
  validateServicePreset,
  ValidationIssue,
} from './domain';

export const CURRENT_BACKUP_VERSION = 3;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
export const MAX_BACKUP_PROPOSALS = 5_000;
export const MAX_BACKUP_CLIENTS = 5_000;
export const MAX_BACKUP_SERVICES = 5_000;

export type BackupPayload = {
  version: number;
  kind?: 'restore' | 'recovery';
  current: Proposal;
  history: SavedProposal[];
  clients: ClientProfile[];
  services: ServicePreset[];
  brand: BrandProfile;
  usedNumbers: string[];
  legacyRaw?: Record<string, string | null>;
};

export type BackupSummary = {
  version: number;
  proposals: number;
  clients: number;
  services: number;
  hasProfile: boolean;
};

export type BackupParseResult =
  | { ok: true; data: BackupPayload; summary: BackupSummary; legacy: boolean; recovery: boolean }
  | { ok: false; issues: ValidationIssue[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

function normalizeBackup(input: Record<string, unknown>): BackupPayload {
  const current = normalizeProposal(input.current as Partial<Proposal>);
  const history = asArray<Partial<SavedProposal>>(input.history).map((item) => ({
    ...normalizeProposal(item),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date(0).toISOString(),
  }));
  const clients = asArray<ClientProfile>(input.clients);
  const services = asArray<ServicePreset>(input.services);
  const brand = isRecord(input.brand) ? { ...DEFAULT_BRAND, ...input.brand } as BrandProfile : DEFAULT_BRAND;
  const restoredCurrent = current.brandLogo || !brand.logoDataUrl ? current : { ...current, brandLogo: brand.logoDataUrl };
  const restoredHistory = history.map((item) => item.brandLogo || !brand.logoDataUrl ? item : { ...item, brandLogo: brand.logoDataUrl });
  const usedNumbers = Array.isArray(input.usedNumbers)
    ? input.usedNumbers.filter((item): item is string => typeof item === 'string' && /^PC-\d+$/.test(item))
    : history.map((item) => item.number).filter((item) => /^PC-\d+$/.test(item));

  return {
    version: typeof input.version === 'number' ? input.version : 1,
    kind: input.kind === 'recovery' ? 'recovery' : 'restore',
    current: restoredCurrent,
    history: restoredHistory,
    clients,
    services,
    brand,
    usedNumbers: [...new Set(usedNumbers)],
  };
}

function validateRawShape(input: Record<string, unknown>, version: number): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input.current)) issues.push({ path: 'current', message: 'deve ser um objeto de proposta.' });
  if (!Array.isArray(input.history)) issues.push({ path: 'history', message: 'deve ser uma lista de propostas.' });
  if (Array.isArray(input.history) && input.history.length > MAX_BACKUP_PROPOSALS) issues.push({ path: 'history', message: `não pode conter mais de ${MAX_BACKUP_PROPOSALS} propostas.` });
  if (version >= CURRENT_BACKUP_VERSION) {
    if (!Array.isArray(input.clients)) issues.push({ path: 'clients', message: 'deve ser uma lista de clientes.' });
    if (!Array.isArray(input.services)) issues.push({ path: 'services', message: 'deve ser uma lista de serviços.' });
    if (!isRecord(input.brand)) issues.push({ path: 'brand', message: 'deve ser um perfil válido.' });
    if (!Array.isArray(input.usedNumbers)) issues.push({ path: 'usedNumbers', message: 'deve ser uma lista de números.' });
  }
  if (Array.isArray(input.clients) && input.clients.length > MAX_BACKUP_CLIENTS) issues.push({ path: 'clients', message: `não pode conter mais de ${MAX_BACKUP_CLIENTS} clientes.` });
  if (Array.isArray(input.services) && input.services.length > MAX_BACKUP_SERVICES) issues.push({ path: 'services', message: `não pode conter mais de ${MAX_BACKUP_SERVICES} serviços.` });
  if (isRecord(input.current)) issues.push(...validateProposal(input.current, { requireReady: false }));
  if (Array.isArray(input.history)) input.history.forEach((item, index) => {
    if (!isRecord(item)) { issues.push({ path: `history[${index}]`, message: 'item inválido; nenhum valor padrão foi aplicado.' }); return; }
    issues.push(...validateProposal(item, { requireReady: false }).map((issue) => ({ ...issue, path: `history[${index}].${issue.path}` })));
    if (version >= CURRENT_BACKUP_VERSION && (typeof item.updatedAt !== 'string' || Number.isNaN(Date.parse(item.updatedAt)))) {
      issues.push({ path: `history[${index}].updatedAt`, message: 'data de atualização inválida.' });
    }
  });
  if (Array.isArray(input.clients)) input.clients.forEach((item, index) => issues.push(...validateClientProfile(item).map((issue) => ({ ...issue, path: `clients[${index}].${issue.path}` }))));
  if (Array.isArray(input.services)) input.services.forEach((item, index) => issues.push(...validateServicePreset(item).map((issue) => ({ ...issue, path: `services[${index}].${issue.path}` }))));
  if (isRecord(input.brand)) issues.push(...validateBrandProfile(input.brand).map((issue) => ({ ...issue, path: `brand.${issue.path}` })));
  if (Array.isArray(input.usedNumbers) && input.usedNumbers.some((item) => typeof item !== 'string' || !/^PC-\d+$/.test(item))) issues.push({ path: 'usedNumbers', message: 'contém números em formato inválido.' });
  return issues;
}

export function parseBackupText(text: string): BackupParseResult {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    return { ok: false, issues: [{ path: 'arquivo', message: 'O backup excede o limite de 5 MB.' }] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, issues: [{ path: 'arquivo', message: 'O arquivo não contém JSON válido.' }] };
  }

  if (!isRecord(parsed)) return { ok: false, issues: [{ path: 'arquivo', message: 'O backup precisa conter um objeto JSON.' }] };
  const version = typeof parsed.version === 'number' ? parsed.version : 1;
  if (!Number.isInteger(version) || version < 1 || version > CURRENT_BACKUP_VERSION) {
    return { ok: false, issues: [{ path: 'version', message: `Versão de backup não suportada: ${String(parsed.version)}.` }] };
  }
  const rawIssues = validateRawShape(parsed, version);
  if (rawIssues.length > 0) return { ok: false, issues: rawIssues };

  const data = normalizeBackup({ ...parsed, version });
  const issues = validateBackup(data);
  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    data,
    legacy: version < CURRENT_BACKUP_VERSION,
    recovery: data.kind === 'recovery',
    summary: {
      version,
      proposals: data.history.length,
      clients: data.clients.length,
      services: data.services.length,
      hasProfile: Boolean(data.brand.businessName || data.brand.contact || data.brand.logoDataUrl),
    },
  };
}

export function createBackupPayload(data: Omit<BackupPayload, 'version' | 'kind'> & { kind?: BackupPayload['kind'] }): BackupPayload {
  return { version: CURRENT_BACKUP_VERSION, kind: data.kind ?? 'restore', ...data, current: { ...data.current }, history: data.history.map((proposal) => ({ ...proposal })) };
}
