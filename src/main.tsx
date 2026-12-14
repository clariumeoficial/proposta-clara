import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import { AlertTriangle, Archive, BriefcaseBusiness, Check, CheckCircle2, Clipboard, Download, FilePlus2, FileText, History, LayoutDashboard, Library, MessageCircle, Palette, Plus, Printer, RotateCcw, Save, Search, Settings2, Trash2, Upload, UserRound, X } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { calculateDashboardMetrics, calculateTotals, ClientProfile, createId, DashboardPeriod, DEFAULT_BRAND, DEMO_PROPOSAL, EMPTY_PROPOSAL, formatBRL, isProposalOverdue, itemTotalCents, matchesDashboardPeriod, nextProposalNumber, normalizeProposal, Proposal, ProposalItem, ProposalStatus, proposalFollowUpMessage, proposalMessage, SavedProposal, ServicePreset, statusLabel, toCents, validateBrandProfile, validateClientProfile, validateProposal, validateReadyForShare, validateServicePreset } from './domain';
import { BackupPayload, createBackupPayload, MAX_BACKUP_BYTES, parseBackupText } from './backup';
import { AppRepository, AppState, createAppRepository, LegacyReadResult, readStored, storageErrorMessage } from './persistence';

const CURRENT_KEY = 'clariume-proposta-clara-current-v1';
const HISTORY_KEY = 'clariume-proposta-clara-history-v1';
const CLIENTS_KEY = 'clariume-proposta-clara-clients-v1';
const SERVICES_KEY = 'clariume-proposta-clara-services-v1';
const PROFILE_KEY = 'clariume-proposta-clara-profile-v1';
const NUMBER_SEQUENCE_KEY = 'clariume-proposta-clara-number-sequence-v1';

type InitialData = {
  proposal: Proposal;
  history: SavedProposal[];
  clients: ClientProfile[];
  services: ServicePreset[];
  brand: typeof DEFAULT_BRAND;
  usedNumbers: string[];
  warnings: string[];
  blocked: boolean;
  rawLegacy: Record<string, string | null>;
  revision: number;
  source: 'indexeddb' | 'legacy' | 'memory';
  migrated: boolean;
};

type PendingImport = {
  data: BackupPayload;
  summary: { proposals: number; clients: number; services: number; hasProfile: boolean; version: number };
  legacy: boolean;
  exportedCurrent: boolean;
  numberConflicts: string[];
};

const BACKUP_WARNING_BYTES = 4 * 1024 * 1024;

function loadLegacyData(): LegacyReadResult<AppState> {
  const isObjectRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
  const warnings: string[] = [];
  let blocked = false;
  const raw: Record<string, string | null> = {};
  const currentRead = readStored<unknown>(CURRENT_KEY, DEMO_PROPOSAL);
  raw[CURRENT_KEY] = currentRead.raw;
  const currentCandidate = currentRead.status === 'missing' ? DEMO_PROPOSAL : isObjectRecord(currentRead.value) ? normalizeProposal(currentRead.value as Partial<Proposal>, EMPTY_PROPOSAL) : DEMO_PROPOSAL;
  const currentMalformed = currentRead.status === 'ok' && !isObjectRecord(currentRead.value);
  if (currentRead.status === 'invalid' || currentMalformed) {
    blocked = true;
    warnings.push('Os dados atuais parecem corrompidos. Eles não foram sobrescritos; faça um backup do conteúdo visível antes de continuar.');
  } else if (currentRead.status === 'unavailable') {
    blocked = true;
    warnings.push('O armazenamento do navegador não está disponível. Você pode continuar em memória, mas exporte um backup antes de fechar.');
  }

  const historyRead = readStored<unknown[]>(HISTORY_KEY, []);
  raw[HISTORY_KEY] = historyRead.raw;
  const historyMalformed = historyRead.status === 'ok' && (!Array.isArray(historyRead.value) || historyRead.value.some((item) => !isObjectRecord(item)));
  const history = Array.isArray(historyRead.value)
    ? historyRead.value.filter(isObjectRecord).map((item) => ({
      ...normalizeProposal(item as Partial<Proposal>, EMPTY_PROPOSAL),
      updatedAt: typeof item.updatedAt === 'string' && !Number.isNaN(Date.parse(item.updatedAt)) ? item.updatedAt : new Date(0).toISOString(),
    }))
    : [];
  if (historyRead.status === 'invalid' || historyMalformed) {
    blocked = true;
    warnings.push('O histórico armazenado não pôde ser validado. Nenhuma limpeza automática foi feita.');
  }

  const clientsRead = readStored<unknown>(CLIENTS_KEY, []);
  raw[CLIENTS_KEY] = clientsRead.raw;
  const clients = Array.isArray(clientsRead.value) ? clientsRead.value.filter(isObjectRecord) as ClientProfile[] : [];
  const clientsMalformed = clientsRead.status === 'ok' && (!Array.isArray(clientsRead.value) || clientsRead.value.some((item) => !isObjectRecord(item)));
  if (clientsRead.status === 'invalid' || clientsMalformed || clients.some((item) => validateClientProfile(item).length > 0)) {
    blocked = true;
    warnings.push('A biblioteca de clientes precisa de revisão antes de ser persistida novamente.');
  }

  const servicesRead = readStored<unknown>(SERVICES_KEY, []);
  raw[SERVICES_KEY] = servicesRead.raw;
  const services = Array.isArray(servicesRead.value) ? servicesRead.value.filter(isObjectRecord) as ServicePreset[] : [];
  const servicesMalformed = servicesRead.status === 'ok' && (!Array.isArray(servicesRead.value) || servicesRead.value.some((item) => !isObjectRecord(item)));
  if (servicesRead.status === 'invalid' || servicesMalformed || services.some((item) => validateServicePreset(item).length > 0)) {
    blocked = true;
    warnings.push('A biblioteca de serviços precisa de revisão antes de ser persistida novamente.');
  }

  const brandRead = readStored<unknown>(PROFILE_KEY, DEFAULT_BRAND);
  raw[PROFILE_KEY] = brandRead.raw;
  const brandCandidate = isObjectRecord(brandRead.value) ? { ...DEFAULT_BRAND, ...brandRead.value } : DEFAULT_BRAND;
  const brandMalformed = brandRead.status === 'ok' && !isObjectRecord(brandRead.value);
  const brand = validateBrandProfile(brandCandidate).length === 0 ? brandCandidate : DEFAULT_BRAND;
  if (brandRead.status === 'invalid' || brandMalformed || validateBrandProfile(brandCandidate).length > 0) {
    blocked = true;
    warnings.push('O perfil do negócio armazenado não pôde ser validado.');
  }

  const numbersRead = readStored<unknown>(NUMBER_SEQUENCE_KEY, []);
  raw[NUMBER_SEQUENCE_KEY] = numbersRead.raw;
  const storedNumbers = Array.isArray(numbersRead.value) ? numbersRead.value.filter((item): item is string => typeof item === 'string' && /^PC-\d+$/.test(item)) : [];
  if (numbersRead.status === 'invalid' || numbersRead.status === 'ok' && (!Array.isArray(numbersRead.value) || numbersRead.value.some((item) => typeof item !== 'string' || !/^PC-\d+$/.test(item)))) {
    blocked = true;
    warnings.push('A sequência de numeração precisa de revisão antes de ser persistida novamente.');
  }
  const usedNumbers = [...new Set([...storedNumbers, currentCandidate.number, ...history.map((item) => item.number)].filter((item) => /^PC-\d+$/.test(item)))];

  return { state: { proposal: currentRead.status === 'missing' ? DEMO_PROPOSAL : currentCandidate, history, clients, services, brand, usedNumbers }, warnings, blocked, raw };
}

function isStructuralProposal(value: unknown): value is Proposal {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === 'string'
    && typeof candidate.number === 'string'
    && Array.isArray(candidate.items)
    && candidate.items.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item)
      && typeof (item as Record<string, unknown>).id === 'string'
      && typeof (item as Record<string, unknown>).description === 'string'
      && typeof (item as Record<string, unknown>).quantity === 'number'
      && Number.isFinite((item as Record<string, unknown>).quantity)
      && typeof (item as Record<string, unknown>).unitPrice === 'number'
      && Number.isFinite((item as Record<string, unknown>).unitPrice));
}

function normalizePersistedState(input: AppState): AppState {
  if (!input || !Array.isArray(input.history) || !Array.isArray(input.clients) || !Array.isArray(input.services)) return input;
  const history = input.history.map((item) => {
    if (!item || typeof item !== 'object') return item;
    return { ...normalizeProposal(item, EMPTY_PROPOSAL), updatedAt: typeof item.updatedAt === 'string' && !Number.isNaN(Date.parse(item.updatedAt)) ? item.updatedAt : new Date(0).toISOString() };
  });
  return {
    ...input,
    proposal: normalizeProposal(input.proposal, DEMO_PROPOSAL),
    history,
    brand: { ...DEFAULT_BRAND, ...(input.brand ?? {}) },
    usedNumbers: Array.isArray(input.usedNumbers) ? input.usedNumbers : [input.proposal?.number, ...input.history.map((item) => item.number)].filter((item): item is string => typeof item === 'string' && /^PC-\d+$/.test(item)),
  };
}

function validatePersistedState(input: AppState): boolean {
  return Boolean(input)
    && isStructuralProposal(input.proposal)
    && Array.isArray(input.history) && input.history.every((item) => isStructuralProposal(item) && typeof item.updatedAt === 'string' && !Number.isNaN(Date.parse(item.updatedAt)))
    && Array.isArray(input.clients) && input.clients.every((item) => validateClientProfile(item).length === 0)
    && Array.isArray(input.services) && input.services.every((item) => validateServicePreset(item).length === 0)
    && validateBrandProfile(input.brand).length === 0
    && Array.isArray(input.usedNumbers) && input.usedNumbers.every((item) => /^PC-\d+$/.test(item));
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(isoDate));
}

type AppProps = { initialData: InitialData; repository: AppRepository<AppState> };

function App({ initialData, repository }: AppProps) {
  const [proposal, setProposal] = useState<Proposal>(() => initialData.proposal);
  const [history, setHistory] = useState<SavedProposal[]>(() => initialData.history);
  const [clients, setClients] = useState<ClientProfile[]>(() => initialData.clients);
  const [services, setServices] = useState<ServicePreset[]>(() => initialData.services);
  const [brand, setBrand] = useState(() => initialData.brand);
  const [usedNumbers, setUsedNumbers] = useState<string[]>(() => initialData.usedNumbers);
  const [notice, setNotice] = useState(() => initialData.warnings[0] ?? 'Demonstração carregada. Edite qualquer campo para começar.');
  const [modal, setModal] = useState<'history' | 'library' | 'profile' | 'import' | null>(null);
  const [libraryTab, setLibraryTab] = useState<'clients' | 'services'>('clients');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<ProposalStatus | 'all'>('all');
  const [clientDraft, setClientDraft] = useState({ name: '', contact: '' });
  const [serviceDraft, setServiceDraft] = useState({ description: '', unitPrice: 0 });
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [activeView, setActiveView] = useState<'editor' | 'dashboard'>('editor');
  const [dashboardPeriod, setDashboardPeriod] = useState<DashboardPeriod>('all');
  const storageBlocked = useRef(initialData.blocked);
  const revisionRef = useRef(initialData.revision);
  const stateVersionRef = useRef(0);
  const stateSignatureRef = useRef('');
  const commitQueueRef = useRef(Promise.resolve());
  const firstRenderRef = useRef(true);
  const conflictRef = useRef(false);
  const pendingCommitNoticeRef = useRef<string | undefined>();
  const skipNextEffectCommitRef = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [conflict, setConflict] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const memoryMode = initialData.source === 'memory';
  const hasRecoveryData = Object.values(initialData.rawLegacy).some((value) => value !== null);
  const totals = useMemo(() => calculateTotals(proposal), [proposal]);
  const proposalIssues = useMemo(() => validateProposal(proposal, { requireReady: proposal.status !== 'draft' }), [proposal]);

  const state = useMemo<AppState>(() => ({ proposal, history, clients, services, brand, usedNumbers }), [proposal, history, clients, services, brand, usedNumbers]);
  const backupBytes = useMemo(() => {
    try { return new TextEncoder().encode(JSON.stringify(createBackupPayload({ current: proposal, history, clients, services, brand, usedNumbers }))).byteLength; }
    catch { return Number.MAX_SAFE_INTEGER; }
  }, [proposal, history, clients, services, brand, usedNumbers]);
  const backupNearLimit = backupBytes >= BACKUP_WARNING_BYTES;
  const dashboardProposals = useMemo(() => history, [history]);
  const dashboardMetrics = useMemo(() => calculateDashboardMetrics(dashboardProposals, dashboardPeriod), [dashboardProposals, dashboardPeriod]);
  const update = (patch: Partial<Proposal>) => { setDirty(true); setProposal((current) => ({ ...current, ...patch })); };
  const updateItem = (id: string, patch: Partial<ProposalItem>) => { setDirty(true); setProposal((current) => ({ ...current, items: current.items.map((item) => item.id === id ? { ...item, ...patch } : item) })); };
  const markPersistenceNotice = (message: string) => { pendingCommitNoticeRef.current = message; setDirty(true); };
  const flash = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 3500); };

  function commitSnapshot(snapshot: AppState, successMessage?: string, onSuccess?: () => void) {
    const signature = JSON.stringify(snapshot);
    commitQueueRef.current = commitQueueRef.current.then(async () => {
      if (storageBlocked.current || conflictRef.current) {
        flash('Não foi possível concluir a gravação enquanto o armazenamento está bloqueado. Recarregue ou tente novamente após resolver o problema.');
        return;
      }
      const result = await repository.commit(snapshot, revisionRef.current);
      if (!result.ok) {
        storageBlocked.current = result.reason === 'conflict' || result.reason === 'corrupt';
        conflictRef.current = result.reason === 'conflict';
        setConflict(conflictRef.current);
        setDirty(true);
        flash(result.message ?? storageErrorMessage(result.reason));
        return;
      }
      revisionRef.current = result.revision;
      if (!result.durable) {
        setDirty(true);
        flash('Alteração mantida somente em memória. Exporte um backup antes de fechar.');
        return;
      }
      if (stateSignatureRef.current === signature) setDirty(false);
      if (successMessage) flash(successMessage);
      onSuccess?.();
    });
    return commitQueueRef.current;
  }

  useEffect(() => {
    stateSignatureRef.current = JSON.stringify(state);
    if (firstRenderRef.current) { firstRenderRef.current = false; return; }
    if (skipNextEffectCommitRef.current) { skipNextEffectCommitRef.current = false; return; }
    stateVersionRef.current += 1;
    setDirty(true);
    const successMessage = pendingCommitNoticeRef.current;
    pendingCommitNoticeRef.current = undefined;
    void commitSnapshot(state, successMessage);
  }, [state]);

  useEffect(() => repository.subscribe(() => {
    storageBlocked.current = true;
    setConflict(true);
    setDirty(true);
    flash('Outra aba alterou os dados. Recarregue esta página para evitar sobrescrever informações.');
  }), [repository]);

  function reserveNextNumber(): string {
    const next = nextProposalNumber([...history, proposal, ...usedNumbers.map((number) => ({ number }))]);
    setUsedNumbers((current) => [...new Set([...current, next])]);
    return next;
  }

  function hasUnsavedCurrent() {
    if (proposal.id === DEMO_PROPOSAL.id) {
      const comparable = { ...proposal, brandColor: DEMO_PROPOSAL.brandColor, brandLogo: undefined };
      const demoComparable = { ...DEMO_PROPOSAL, brandLogo: undefined };
      return JSON.stringify(comparable) !== JSON.stringify(demoComparable);
    }
    const saved = history.find((item) => item.id === proposal.id);
    if (!saved) return true;
    const savedContent = { ...saved } as Proposal & { updatedAt?: string };
    const currentContent = { ...proposal } as Proposal & { updatedAt?: string };
    delete savedContent.updatedAt;
    delete currentContent.updatedAt;
    return JSON.stringify(currentContent) !== JSON.stringify(savedContent);
  }

  function startNew() {
    if (hasUnsavedCurrent() && !window.confirm('A proposta atual ainda não está salva no histórico. Deseja iniciar outra e deixar esta apenas no backup local?')) return;
    setProposal(normalizeProposal({ ...EMPTY_PROPOSAL, id: createId(), number: reserveNextNumber(), professionalName: brand.businessName, professionalContact: brand.contact, brandColor: brand.accentColor, brandLogo: brand.logoDataUrl }));
    setActiveView('editor');
    markPersistenceNotice('Nova proposta pronta para preencher.');
  }

  function loadDemo() {
    if (proposal.id !== DEMO_PROPOSAL.id && !window.confirm('A demonstração será aberta no editor. A proposta real continuará no histórico e não será apagada. Continuar?')) return;
    if (hasUnsavedCurrent() && !window.confirm('Restaurar a demonstração substituirá a proposta que está na tela. O histórico salvo não será apagado. Continuar?')) return;
    setProposal({ ...DEMO_PROPOSAL, id: 'demo-proposta-clara', number: 'PC-0001', brandColor: brand.accentColor || DEMO_PROPOSAL.brandColor });
    setActiveView('editor');
    markPersistenceNotice('Demonstração restaurada.');
  }

  function saveProposal() {
    const issues = validateProposal(proposal, { requireReady: proposal.status !== 'draft' });
    if (issues.length > 0) { flash(`Não foi possível salvar: ${issues[0].path} ${issues[0].message}`); return; }
    const number = proposal.number || nextProposalNumber([...history, proposal, ...usedNumbers.map((number) => ({ number }))]);
    const existingNumber = history.find((item) => item.number === number && item.id !== proposal.id);
    if (existingNumber) { flash(`Não foi possível salvar: o número ${number} já pertence a outra proposta.`); return; }
    const now = new Date().toISOString();
    const lifecycleDates: Partial<Proposal> = proposal.status === 'sent' && !proposal.sentAt ? { sentAt: now } : proposal.status === 'approved' && !proposal.approvedAt ? { approvedAt: now } : proposal.status === 'declined' && !proposal.declinedAt ? { declinedAt: now } : {};
    const saved: SavedProposal = { ...proposal, ...lifecycleDates, id: proposal.id || createId(), number, createdAt: proposal.createdAt || now, updatedAt: now };
    const nextUsedNumbers = [...new Set([...usedNumbers, number])];
    const nextHistory = [saved, ...history.filter((item) => item.id !== saved.id)];
    const nextState: AppState = { proposal: saved, history: nextHistory, clients, services, brand, usedNumbers: nextUsedNumbers };
    setDirty(true);
    setProposal(saved);
    setHistory(nextHistory);
    setUsedNumbers(nextUsedNumbers);
    void commitSnapshot(nextState, `Proposta ${saved.number} salva neste dispositivo.`);
  }

  function duplicateProposal(item: Proposal) {
    if (hasUnsavedCurrent() && !window.confirm('A proposta atual não está salva no histórico. Deseja abrir uma cópia como novo rascunho?')) return;
    setProposal(normalizeProposal({ ...item, id: createId(), number: reserveNextNumber(), status: 'draft' }));
    setActiveView('editor');
    setModal(null);
    markPersistenceNotice('Cópia criada como novo rascunho.');
  }

  function openSaved(item: SavedProposal) {
    if (hasUnsavedCurrent() && !window.confirm('Abrir outra proposta substituirá o conteúdo que está na tela. Continuar?')) return;
    setProposal(normalizeProposal(item));
    setActiveView('editor');
    setModal(null);
    flash(`${item.number} aberta do histórico.`);
  }

  function deleteSaved(id: string) {
    const saved = history.find((item) => item.id === id);
    if (!saved || !window.confirm(`Excluir a proposta ${saved.number}? Ela sairá do histórico, mas seu número não será reutilizado.`)) return;
    setHistory((current) => current.filter((item) => item.id !== id));
    markPersistenceNotice('Proposta removida do histórico.');
  }

  function selectClient(id: string) {
    const selected = clients.find((client) => client.id === id);
    if (selected) update({ clientName: selected.name, clientContact: selected.contact });
  }

  function saveCurrentClient() {
    const candidate = { id: createId(), name: proposal.clientName.trim(), contact: proposal.clientContact.trim() };
    const validation = validateClientProfile(candidate);
    if (validation.length > 0) { flash(`Não foi possível salvar o cliente: ${validation[0].message}`); return; }
    const existing = clients.find((client) => client.name.trim().toLowerCase() === proposal.clientName.trim().toLowerCase());
    const saved = { ...candidate, id: existing?.id ?? candidate.id };
    setClients((current) => [saved, ...current.filter((client) => client.id !== saved.id)]);
    markPersistenceNotice('Cliente salvo na biblioteca deste dispositivo.');
  }

  function deleteClient(client: ClientProfile) {
    if (!window.confirm(`Excluir ${client.name} da biblioteca? Propostas antigas não serão alteradas.`)) return;
    setClients((current) => current.filter((item) => item.id !== client.id));
    markPersistenceNotice('Cliente removido da biblioteca.');
  }

  function saveClientDraft() {
    const candidate = { id: createId(), name: clientDraft.name.trim(), contact: clientDraft.contact.trim() };
    const issues = validateClientProfile(candidate);
    if (issues.length > 0) { flash(`Não foi possível adicionar: ${issues[0].message}`); return; }
    setClients((current) => [candidate, ...current.filter((item) => item.name.toLowerCase() !== candidate.name.toLowerCase())]);
    setClientDraft({ name: '', contact: '' });
    markPersistenceNotice('Cliente adicionado à biblioteca.');
  }

  function applyService(service: ServicePreset, itemId?: string) {
    const target = itemId ?? proposal.items.find((item) => !item.description.trim())?.id;
    if (target) updateItem(target, { description: service.description, unitPrice: service.unitPrice });
    else update({ items: [...proposal.items, { id: createId(), description: service.description, quantity: 1, unitPrice: service.unitPrice }] });
    markPersistenceNotice('Serviço aplicado à proposta.');
  }

  function saveServiceDraft() {
    const candidate = { id: createId(), description: serviceDraft.description.trim(), unitPrice: serviceDraft.unitPrice };
    const issues = validateServicePreset(candidate);
    if (issues.length > 0) { flash(`Não foi possível adicionar: ${issues[0].message}`); return; }
    setServices((current) => [candidate, ...current.filter((item) => item.description.toLowerCase() !== candidate.description.toLowerCase())]);
    setServiceDraft({ description: '', unitPrice: 0 });
    markPersistenceNotice('Serviço adicionado à biblioteca.');
  }

  function deleteService(service: ServicePreset) {
    if (!window.confirm(`Excluir o serviço “${service.description}” da biblioteca? Propostas antigas não serão alteradas.`)) return;
    setServices((current) => current.filter((item) => item.id !== service.id));
    markPersistenceNotice('Serviço removido da biblioteca.');
  }

  async function copyMessage() {
    const issues = validateReadyForShare(proposal);
    if (issues.length > 0) { flash(`Não é possível compartilhar: ${issues[0].path} ${issues[0].message}`); return; }
    try { await navigator.clipboard.writeText(proposalMessage(proposal)); flash('Mensagem copiada. Agora é só colar no WhatsApp.'); }
    catch { flash('Não foi possível copiar. Use a impressão ou selecione o texto manualmente.'); }
  }

  function printProposal() {
    const issues = validateReadyForShare(proposal);
    if (issues.length > 0) { flash(`Não é possível gerar o documento final: ${issues[0].path} ${issues[0].message}`); return; }
    window.print();
  }

  function changeStatus(status: ProposalStatus) {
    if (status !== 'draft') {
      const issues = validateReadyForShare(proposal);
      if (issues.length > 0) { flash(`Não é possível alterar o status: ${issues[0].path} ${issues[0].message}`); return; }
    }
    const now = new Date().toISOString();
    const timestamps: Partial<Proposal> = status === 'sent' && !proposal.sentAt ? { sentAt: now } : status === 'approved' && !proposal.approvedAt ? { approvedAt: now } : status === 'declined' && !proposal.declinedAt ? { declinedAt: now } : {};
    update({ status, ...timestamps });
  }

  function exportBackup(markImportAsExported = false, recovery = false) {
    const backup = createBackupPayload({ current: proposal, history, clients, services, brand, usedNumbers, kind: recovery ? 'recovery' : 'restore', ...(recovery ? { legacyRaw: initialData.rawLegacy } : {}) });
    const text = JSON.stringify(backup, null, 2);
    const bytes = new TextEncoder().encode(text).byteLength;
    if (!recovery && bytes > MAX_BACKUP_BYTES) { flash('Backup restaurável recusado: o arquivo excede 5 MB. Use “Recuperação” para preservar integralmente esta sessão antes de reduzir o conteúdo.'); return; }
    if (!recovery && !parseBackupText(text).ok) { flash('Backup recusado: a estrutura exportada precisa ser revisada antes do download.'); return; }
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `proposta-clara-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url);
    if (markImportAsExported) setPendingImport((current) => current ? { ...current, exportedCurrent: true } : current);
    flash(recovery ? 'Arquivo de recuperação exportado. Ele preserva a sessão integral e não é restaurável automaticamente.' : 'Backup restaurável exportado.');
  }

  function importBackup(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseBackupText(String(reader.result ?? ''));
      if (!result.ok) {
        flash(`Backup recusado: ${result.issues.slice(0, 2).map((issue) => `${issue.path} ${issue.message}`).join(' ')}`);
        return;
      }
      if (result.recovery) { flash('Arquivo de recuperação identificado. Ele deve ser guardado para análise manual e não pode ser restaurado automaticamente.'); return; }
      const localNumbers = new Map<string, string>();
      [...history, proposal].forEach((item) => { if (item.number) localNumbers.set(item.number, item.id); });
      const incoming = [result.data.current, ...result.data.history];
      const numberConflicts = [...new Set(incoming.filter((item) => item.number && localNumbers.has(item.number) && localNumbers.get(item.number) !== item.id).map((item) => item.number))];
      setPendingImport({ data: result.data, summary: result.summary, legacy: result.legacy, exportedCurrent: false, numberConflicts });
      setModal('import');
    };
    reader.onerror = () => flash('Não foi possível ler o arquivo de backup.');
    if (file.size > MAX_BACKUP_BYTES) { flash('Backup recusado: o arquivo excede o limite de 5 MB.'); return; }
    reader.readAsText(file);
  }

  function applyPendingImport() {
    if (!pendingImport) return;
    if (!pendingImport.exportedCurrent) { flash('Exporte o backup atual antes de restaurar o arquivo selecionado.'); return; }
    if (pendingImport.numberConflicts.length > 0) { flash(`Restauração bloqueada: números já usados neste dispositivo (${pendingImport.numberConflicts.join(', ')}).`); return; }
    if (storageBlocked.current || conflictRef.current) { flash('Não foi possível concluir a restauração enquanto o armazenamento está bloqueado. Recarregue e tente novamente.'); return; }
    const { data } = pendingImport;
    const nextUsedNumbers = [...new Set([...usedNumbers, ...data.usedNumbers, data.current.number, ...data.history.map((item) => item.number)].filter((item) => /^PC-\d+$/.test(item)))];
    const nextState: AppState = { proposal: data.current, history: data.history, clients: data.clients, services: data.services, brand: data.brand, usedNumbers: nextUsedNumbers };
    setDirty(true);
    setProposal(data.current);
    setHistory(data.history);
    setClients(data.clients);
    setServices(data.services);
    setBrand(data.brand);
    setUsedNumbers(nextUsedNumbers);
    skipNextEffectCommitRef.current = true;
    void commitSnapshot(nextState, 'Backup validado e restaurado com sucesso.', () => {
      setPendingImport(null);
      setModal(null);
    });
  }

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type) || file.size > 1.5 * 1024 * 1024) { flash('Escolha um logotipo PNG, JPEG ou SVG de até 1,5 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const logoDataUrl = String(reader.result);
      const nextBrand = { ...brand, logoDataUrl };
      if (validateBrandProfile(nextBrand).length > 0) { flash('O logotipo não pôde ser validado.'); return; }
      setBrand(nextBrand); update({ brandLogo: logoDataUrl });
    };
    reader.onerror = () => flash('Não foi possível ler o logotipo.');
    reader.readAsDataURL(file);
  }

  const [historyPeriod, setHistoryPeriod] = useState<DashboardPeriod>('all');
  const [historySort, setHistorySort] = useState<'recent' | 'value' | 'validity'>('recent');
  const [historyOverdueOnly, setHistoryOverdueOnly] = useState(false);
  const filteredHistory = [...history].filter((item) => {
    const query = historySearch.trim().toLowerCase();
    const matchesQuery = !query || `${item.number} ${item.title} ${item.clientName}`.toLowerCase().includes(query);
    return matchesQuery
      && (historyFilter === 'all' || item.status === historyFilter)
      && matchesDashboardPeriod(item, historyPeriod)
      && (!historyOverdueOnly || isProposalOverdue(item));
  }).sort((a, b) => {
    if (historySort === 'value') return calculateTotals(b).totalCents - calculateTotals(a).totalCents;
    if (historySort === 'validity') return a.validUntil.localeCompare(b.validUntil);
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const dashboardView = <section className="dashboard-view" aria-label="Visão geral do negócio">
    <div className="dashboard-heading"><div><span className="section-kicker">Visão geral</span><h2>Acompanhe suas propostas</h2><p>Os indicadores usam somente propostas salvas, excluem a demonstração e não representam dinheiro recebido.</p></div><label className="period-control">Período<select aria-label="Período dos indicadores" value={dashboardPeriod} onChange={(event) => setDashboardPeriod(event.target.value as DashboardPeriod)}><option value="all">Todo o período</option><option value="current-month">Mês atual</option><option value="previous-month">Mês anterior</option><option value="last-30-days">Últimos 30 dias</option></select></label></div>
    {dashboardMetrics.totalProposals === 0 ? <div className="dashboard-empty"><LayoutDashboard size={28} /><h3>Seu acompanhamento começa aqui</h3><p>Salve uma proposta real para acompanhar respostas, aprovações e valores.</p><button className="button primary" type="button" onClick={startNew}><FilePlus2 size={16} /> Criar proposta</button></div> : <>
      <div className="metric-grid">
        <article className="metric-card"><span>Propostas salvas</span><strong>{dashboardMetrics.totalProposals}</strong><small>Inclui rascunhos e registros comerciais</small></article>
        <article className="metric-card metric-accent"><span>Valor enviado</span><strong>{formatBRL(dashboardMetrics.sentValueCents)}</strong><small>{dashboardMetrics.sentCount} proposta(s) fora de rascunho</small></article>
        <article className="metric-card"><span>Valor aprovado</span><strong>{formatBRL(dashboardMetrics.approvedValueCents)}</strong><small>Não significa pagamento recebido</small></article>
        <article className="metric-card"><span>Aguardando resposta</span><strong>{formatBRL(dashboardMetrics.pendingValueCents)}</strong><small>{dashboardMetrics.pendingCount} proposta(s) enviada(s)</small></article>
        <article className="metric-card"><span>Recusadas</span><strong>{dashboardMetrics.declinedCount}</strong><small>Marcadas manualmente como recusadas</small></article>
        <article className="metric-card"><span>Taxa de aprovação</span><strong>{Math.round(dashboardMetrics.approvalRate * 100)}%</strong><small>Aprovadas ÷ aprovadas + recusadas</small></article>
        <article className="metric-card"><span>Ticket médio aprovado</span><strong>{formatBRL(dashboardMetrics.averageApprovedCents)}</strong><small>Considera apenas aprovadas</small></article>
        <article className={`metric-card ${dashboardMetrics.overdue.length > 0 ? 'metric-warning' : ''}`}><span>Precisam de atenção</span><strong>{dashboardMetrics.overdue.length}</strong><small>Enviadas com validade vencida</small></article>
      </div>
      <div className="dashboard-columns"><section className="dashboard-section"><div className="section-title"><div><span className="section-kicker">Próximas ações</span><h3>Acompanhe seus clientes</h3></div><button className="link-button" type="button" onClick={() => setModal('history')}>Ver propostas</button></div>{dashboardMetrics.pendingCount === 0 && dashboardMetrics.overdue.length === 0 ? <div className="empty-state small"><CheckCircle2 size={20} /><b>Nenhuma proposta pendente</b><p>Quando você enviar uma proposta, ela aparecerá aqui para acompanhamento.</p></div> : <div className="attention-list">{dashboardProposals.filter((item) => item.status === 'sent' && matchesDashboardPeriod(item, dashboardPeriod)).slice(0, 5).map((item) => <div className="attention-row" key={item.id}><span><b>{item.number} · {item.clientName || 'Cliente sem nome'}</b><small>{isProposalOverdue(item) ? 'Validade vencida' : `Validade: ${item.validUntil || 'não informada'}`}</small></span><button className="small-button" type="button" onClick={() => openSaved(item as SavedProposal)}>Abrir</button><button className="small-button" type="button" onClick={async () => { try { await navigator.clipboard.writeText(proposalFollowUpMessage(item)); flash('Mensagem de acompanhamento copiada.'); } catch { flash('Não foi possível copiar a mensagem.'); } }}><MessageCircle size={14} /> Copiar mensagem</button></div>)}</div>}</section><section className="dashboard-section dashboard-rules"><div className="section-title"><div><span className="section-kicker">Como ler</span><h3>Referência dos indicadores</h3></div></div><p>O período usa a data de envio, aprovação ou recusa. Em registros antigos sem essas datas, usamos a última atualização disponível. Rascunhos ficam fora dos valores comerciais.</p><p>O Proposta Clara acompanha propostas neste dispositivo. Não envia mensagens automaticamente e não confirma recebimentos.</p></section></div>
    </>}
  </section>;

  return <div className="app-shell">
    <header className="topbar app-chrome">
      <div className="brand-lockup"><div className="brand-mark">C</div><div><strong>Proposta Clara</strong><small>por Clariume</small></div></div>
      <nav className="main-nav" aria-label="Navegação principal">
        <button className={`nav-button ${activeView === 'dashboard' ? 'active' : ''}`} type="button" onClick={() => { setActiveView('dashboard'); setModal(null); }}><LayoutDashboard size={16} /> Visão geral</button>
        <button className={`nav-button ${activeView === 'editor' && !modal ? 'active' : ''}`} type="button" onClick={() => { setActiveView('editor'); setModal(null); }}><FileText size={16} /> Editor</button>
        <button className="nav-button" type="button" onClick={() => { setActiveView('editor'); setModal('history'); }}><History size={16} /> Propostas <span className="nav-count">{history.length}</span><span className="sr-only"> Histórico</span></button>
        <button aria-label="Biblioteca" className="nav-button" type="button" onClick={() => { setActiveView('editor'); setModal('library'); }}><Library size={16} /> Clientes e serviços</button>
        <button aria-label="Perfil" className="nav-button" type="button" onClick={() => { setActiveView('editor'); setModal('profile'); }}><Settings2 size={16} /> Configurações</button>
      </nav>
      <div className="header-note">{proposal.id === DEMO_PROPOSAL.id ? 'Modo demonstração' : 'Dados locais'}</div>
    </header>

    <main className="page-shell">
      <div className="workspace-heading">
        {activeView === 'dashboard' ? <div className="heading-main"><p className="section-kicker">Proposta Clara / Gestão comercial</p><h1>Visão geral</h1><p className="heading-help">Acompanhe o que precisa de resposta e mantenha suas propostas organizadas.</p></div> : <><div className="heading-main"><p className="section-kicker">Proposta Clara / Editor</p><h1>Editar proposta</h1><p className="heading-help">{proposal.number || 'Nova proposta'} · altere os dados e acompanhe o documento em tempo real.</p></div><span className={`status-badge status-${proposal.status}`}><i />{statusLabel(proposal.status)}</span></>}
      </div>

      <div className="action-bar app-chrome">
        <div className="action-group"><button className="button primary" type="button" onClick={saveProposal}><Save size={16} /> Salvar</button><button className="button secondary" type="button" onClick={startNew}><FilePlus2 size={16} /> Nova proposta</button></div>
        <div className="action-group action-group-quiet"><button className="text-button" type="button" onClick={loadDemo}><RotateCcw size={15} /> Restaurar demonstração</button><button className="text-button" type="button" onClick={() => exportBackup()}><Download size={15} /> Backup</button>{(hasRecoveryData || dirty || backupNearLimit) && <button className="text-button" type="button" onClick={() => exportBackup(false, true)}><Archive size={15} /> Recuperação</button>}<button className="text-button" type="button" onClick={() => importRef.current?.click()}><Upload size={15} /> Importar</button><input ref={importRef} type="file" accept="application/json" hidden onChange={(event) => event.target.files?.[0] && importBackup(event.target.files[0])} /></div>
      </div>

      {backupNearLimit && <div className="validation-warning capacity-warning" role="alert"><Archive size={17} /><span>Seu backup restaurável está próximo do limite de 5 MB ({(backupBytes / 1024 / 1024).toFixed(1)} MB). Exporte “Recuperação” para preservar a sessão integral e mantenha apenas os registros necessários no backup comercial.</span></div>}

      {notice && <div className="notice" role="status"><Check size={17} />{notice}</div>}
      {dirty && <div className="validation-warning persistent-warning" role="alert"><AlertTriangle size={17} /><span>Alterações ainda não gravadas neste dispositivo. Mantenha esta página aberta, exporte um backup e tente salvar novamente.</span></div>}
      {memoryMode && <div className="validation-warning persistent-warning" role="alert"><AlertTriangle size={17} /><span>O armazenamento permanente está indisponível. Você está trabalhando temporariamente em memória; não há confirmação de salvamento permanente. Exporte um backup antes de fechar.</span></div>}
      {conflict && <div className="validation-warning persistent-warning" role="alert"><AlertTriangle size={17} /><span>Outra aba alterou os dados. Esta sessão está protegida contra sobrescrita; recarregue antes de continuar.</span></div>}
      {proposal.status !== 'draft' && proposalIssues.length > 0 && <div className="validation-warning" role="alert"><AlertTriangle size={17} /><span>Esta proposta não está pronta para ser apresentada como finalizada: {proposalIssues[0].message}</span></div>}

      {activeView === 'dashboard' ? dashboardView : <div className="workspace">
        <section className="editor-panel" aria-label="Editor de proposta">
          <div className="panel-heading"><div><span className="panel-index">01</span><div><h2>Conteúdo da proposta</h2><p>Cliente, itens e condições comerciais em um só lugar.</p></div></div><FileText size={18} /></div>

          <fieldset><legend>Cliente e negócio</legend><div className="field-grid">
            <label>Seu nome ou negócio<input value={proposal.professionalName} onChange={(e) => update({ professionalName: e.target.value })} placeholder="Ex.: Estúdio Aurora" /></label>
            <label>Seu contato<input value={proposal.professionalContact} onChange={(e) => update({ professionalContact: e.target.value })} placeholder="E-mail ou WhatsApp" /></label>
            <label>Nome do cliente<input value={proposal.clientName} onChange={(e) => update({ clientName: e.target.value })} placeholder="Ex.: Marina Oliveira" /></label>
            <label>Contato do cliente <span className="optional">opcional</span><input value={proposal.clientContact} onChange={(e) => update({ clientContact: e.target.value })} placeholder="E-mail ou WhatsApp" /></label>
          </div><div className="inline-tools"><select aria-label="Usar cliente salvo" defaultValue="" onChange={(e) => e.target.value && selectClient(e.target.value)}><option value="">Usar cliente salvo</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select><button className="small-button" type="button" onClick={saveCurrentClient}><UserRound size={14} /> Salvar cliente atual</button><button className="link-button" type="button" onClick={() => { setLibraryTab('clients'); setModal('library'); }}>Gerenciar clientes</button></div></fieldset>

          <fieldset><legend>Entrega e valores</legend><div className="field-grid"><label className="wide">Título da proposta<input value={proposal.title} onChange={(e) => update({ title: e.target.value })} placeholder="Ex.: Identidade visual para lançamento" /></label></div>
            <div className="status-row"><label>Status<select value={proposal.status} onChange={(e) => changeStatus(e.target.value as ProposalStatus)}><option value="draft">Rascunho</option><option value="sent">Enviada</option><option value="approved">Aprovada</option><option value="declined">Recusada</option></select></label><span className="field-help">Uma proposta só pode ser enviada ou aprovada depois da validação comercial.</span></div>
            <div className="items-head"><span>Serviço ou item</span><span>Qtd.</span><span>Valor unitário</span><span /></div>
            {proposal.items.map((item) => <div className="item-entry" key={item.id}><div className="item-row"><input aria-label="Descrição do serviço" value={item.description} onChange={(e) => updateItem(item.id, { description: e.target.value })} placeholder="Ex.: Criação de logo" /><input aria-label="Quantidade" type="number" min="0" step="1" value={item.quantity} onChange={(e) => updateItem(item.id, { quantity: Number(e.target.value) })} /><div className="money-input"><span>R$</span><input aria-label="Valor unitário" type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(item.id, { unitPrice: Number(e.target.value) })} /></div><button className="remove-button" type="button" aria-label="Remover item" onClick={() => proposal.items.length === 1 ? updateItem(item.id, { description: '', quantity: 1, unitPrice: 0 }) : update({ items: proposal.items.filter((current) => current.id !== item.id) })}><Trash2 size={16} /></button></div><div className="item-tools"><select aria-label="Aplicar serviço salvo" defaultValue="" onChange={(e) => { const service = services.find((current) => current.id === e.target.value); if (service) applyService(service, item.id); }}><option value="">Aplicar serviço salvo</option>{services.map((service) => <option key={service.id} value={service.id}>{service.description}</option>)}</select><button className="link-button" type="button" onClick={() => { setLibraryTab('services'); setModal('library'); }}>Gerenciar serviços</button></div></div>)}
            <button className="add-item" type="button" onClick={() => update({ items: [...proposal.items, { id: createId(), description: '', quantity: 1, unitPrice: 0 }] })}><Plus size={16} /> Adicionar item</button>
            <div className="totals-editor"><span>Subtotal <strong>{formatBRL(totals.subtotalCents)}</strong></span><label>Desconto <div className="money-input"><span>R$</span><input aria-label="Desconto" type="number" min="0" step="0.01" value={proposal.discount} onChange={(e) => update({ discount: Number(e.target.value) })} /></div></label><div className="total-line"><span>Total da proposta</span><strong>{formatBRL(totals.totalCents)}</strong></div></div>
          </fieldset>

          <fieldset><legend>Condições comerciais</legend><div className="field-grid"><label>Prazo de entrega<input value={proposal.deadline} onChange={(e) => update({ deadline: e.target.value })} placeholder="Ex.: 10 dias úteis" /></label><label>Validade<input value={proposal.validUntil} onChange={(e) => update({ validUntil: e.target.value })} placeholder="Ex.: 7 dias" /></label><label className="wide">Condições de pagamento<input value={proposal.paymentTerms} onChange={(e) => update({ paymentTerms: e.target.value })} placeholder="Ex.: 50% na aprovação e 50% na entrega" /></label><label className="wide">Observações e o que está incluso<textarea value={proposal.notes} onChange={(e) => update({ notes: e.target.value })} rows={3} placeholder="Inclua limites, materiais, revisões ou informações importantes." /></label></div></fieldset>
        </section>

        <aside className="preview-column" aria-label="Prévia do documento"><div className="preview-toolbar"><div><span className="section-kicker">Documento em tempo real</span><h2>Prévia para o cliente</h2></div><div className="preview-actions"><button className="button outline" type="button" onClick={printProposal}><Printer size={16} /> PDF / imprimir</button><button className="button primary" type="button" onClick={copyMessage}><Clipboard size={16} /> WhatsApp</button></div></div>
          <article className="proposal-paper" style={{ '--accent': proposal.brandColor || brand.accentColor } as CSSProperties}>
            <div className="paper-brand"><div className="paper-identity">{(proposal.brandLogo || brand.logoDataUrl) ? <img src={proposal.brandLogo || brand.logoDataUrl} alt="Logotipo do negócio" /> : <div className="paper-mark">P<span>+</span></div>}<div><strong>{proposal.professionalName || 'Seu negócio'}</strong><small>{proposal.professionalContact || 'Seu contato'}</small></div></div><div className="paper-meta"><span>PROPOSTA</span><b>{proposal.number || 'NOVA'}</b></div></div>
            <div className="paper-client"><span>PARA</span><strong>{proposal.clientName || 'Nome do cliente'}</strong>{proposal.clientContact && <small>{proposal.clientContact}</small>}</div>
            <div className="paper-title"><h2>{proposal.title || 'Título do serviço'}</h2><p>Proposta comercial</p></div>
            <div className="paper-items">{proposal.items.filter((item) => item.description.trim()).map((item) => <div className="paper-item" key={item.id}><span><b>{item.description}</b><small>{Math.max(0, item.quantity)} unidade(s) × {item.unitPrice === 0 ? 'Grátis' : formatBRL(Math.max(0, toCents(item.unitPrice)))}</small></span><strong>{formatBRL(itemTotalCents(item))}</strong></div>)}{!proposal.items.some((item) => item.description.trim()) && <p className="empty-paper">Os itens da proposta aparecerão aqui.</p>}</div>
            <div className="paper-breakdown"><span>Subtotal <b>{formatBRL(totals.subtotalCents)}</b></span><span>Desconto <b>{formatBRL(totals.discountCents)}</b></span></div>
            <div className="paper-total"><span>Total da proposta</span><strong>{formatBRL(totals.totalCents)}</strong></div>
            <div className="paper-conditions"><div><small>PRAZO</small><b>{proposal.deadline || 'A combinar'}</b></div><div><small>VALIDADE</small><b>{proposal.validUntil || 'A combinar'}</b></div><div><small>PAGAMENTO</small><b>{proposal.paymentTerms || 'A combinar'}</b></div></div>
            {proposal.notes && <div className="paper-notes"><b>Observações</b><p>{proposal.notes}</p></div>}
            <div className="paper-footer">{proposal.professionalName || 'Seu negócio'} · {proposal.professionalContact || 'contato'} · {proposal.number || 'Proposta'}</div>
          </article>
          <div className="privacy-note"><Archive size={17} /><div><b>Armazenado neste dispositivo</b><p>IndexedDB local, sem login e sem sincronização. Faça backups regularmente e inclua apenas os dados necessários do cliente. O backup é validado e restaurado em uma transação antes de substituir seus dados.</p></div></div>
        </aside>
      </div>}
    </main>
    <footer className="app-footer"><span>Proposta Clara <em>por Clariume</em></span><span>Versão local · dados no dispositivo</span></footer>

    {modal === 'history' && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Central de propostas</span><h2 id="history-title">Propostas</h2></div><button className="icon-button light" type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={18} /></button></div><div className="history-filters"><label className="search-field"><Search size={16} /><input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Buscar por cliente, título ou número" /></label><select aria-label="Filtrar status" value={historyFilter} onChange={(e) => setHistoryFilter(e.target.value as ProposalStatus | 'all')}><option value="all">Todos os status</option><option value="draft">Rascunhos</option><option value="sent">Enviadas</option><option value="approved">Aprovadas</option><option value="declined">Recusadas</option></select><select aria-label="Filtrar período" value={historyPeriod} onChange={(e) => setHistoryPeriod(e.target.value as DashboardPeriod)}><option value="all">Todo o período</option><option value="current-month">Mês atual</option><option value="previous-month">Mês anterior</option><option value="last-30-days">Últimos 30 dias</option></select><select aria-label="Ordenar propostas" value={historySort} onChange={(e) => setHistorySort(e.target.value as typeof historySort)}><option value="recent">Mais recentes</option><option value="value">Maior valor</option><option value="validity">Validade</option></select><label className="check-filter"><input type="checkbox" checked={historyOverdueOnly} onChange={(e) => setHistoryOverdueOnly(e.target.checked)} /> Vencidas</label></div>{filteredHistory.length === 0 ? <div className="empty-state"><History size={22} /><b>Nenhuma proposta encontrada</b><p>Ajuste os filtros ou salve uma proposta para criar seu histórico neste dispositivo.</p></div> : <div className="history-list">{filteredHistory.map((item) => <div className="history-item" key={item.id}><button type="button" className="history-main" onClick={() => openSaved(item)}><span><b>{item.number} · {item.title || 'Sem título'}</b><small>{item.clientName || 'Cliente sem nome'} · Atualizada em {formatDate(item.updatedAt)} · Validade: {item.validUntil || 'não informada'}</small></span><strong>{formatBRL(calculateTotals(item).totalCents)}</strong></button><span className={`status-badge compact status-${item.status}`}><i />{statusLabel(item.status)}</span>{isProposalOverdue(item) && <span className="overdue-label">Vencida</span>}<button className="icon-button light" type="button" aria-label={`Duplicar ${item.number}`} onClick={() => duplicateProposal(item)}><FilePlus2 size={16} /></button><button className="icon-button danger" type="button" aria-label={`Excluir ${item.number}`} onClick={() => deleteSaved(item.id)}><Trash2 size={16} /></button></div>)}</div>}<p className="modal-footnote">O histórico não descarta propostas antigas automaticamente. As datas usam a última alteração quando um registro antigo não possui data de envio.</p></section></div>}

    {modal === 'library' && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="library-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Biblioteca</span><h2 id="library-title">Clientes e serviços frequentes</h2></div><button className="icon-button light" type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={18} /></button></div><div className="modal-tabs"><button className={libraryTab === 'clients' ? 'active' : ''} type="button" onClick={() => setLibraryTab('clients')}><UserRound size={16} /> Clientes</button><button className={libraryTab === 'services' ? 'active' : ''} type="button" onClick={() => setLibraryTab('services')}><BriefcaseBusiness size={16} /> Serviços</button></div>{libraryTab === 'clients' ? <><div className="quick-form"><input value={clientDraft.name} onChange={(e) => setClientDraft({ ...clientDraft, name: e.target.value })} placeholder="Nome do cliente" /><input value={clientDraft.contact} onChange={(e) => setClientDraft({ ...clientDraft, contact: e.target.value })} placeholder="E-mail ou WhatsApp (opcional)" /><button className="button primary" type="button" onClick={saveClientDraft}><Plus size={16} /> Adicionar</button></div><div className="library-list">{clients.length === 0 ? <div className="empty-state small"><UserRound size={20} /><b>Você ainda não tem clientes salvos</b><p>Salve um cliente atual ou cadastre o primeiro acima.</p></div> : clients.map((client) => <div className="library-row" key={client.id}><span><b>{client.name}</b><small>{client.contact || 'Sem contato salvo'}</small></span><div><button className="small-button" type="button" onClick={() => { selectClient(client.id); setModal(null); markPersistenceNotice('Cliente aplicado à proposta.'); }}>Usar</button><button className="icon-button danger" type="button" aria-label={`Excluir ${client.name}`} onClick={() => deleteClient(client)}><Trash2 size={16} /></button></div></div>)}</div></> : <><div className="quick-form"><input value={serviceDraft.description} onChange={(e) => setServiceDraft({ ...serviceDraft, description: e.target.value })} placeholder="Nome do serviço" /><div className="money-input"><span>R$</span><input type="number" min="0" step="0.01" value={serviceDraft.unitPrice} onChange={(e) => setServiceDraft({ ...serviceDraft, unitPrice: Number(e.target.value) })} placeholder="Valor unitário" /></div><button className="button primary" type="button" onClick={saveServiceDraft}><Plus size={16} /> Adicionar</button></div><div className="library-list">{services.length === 0 ? <div className="empty-state small"><BriefcaseBusiness size={20} /><b>Você ainda não tem serviços salvos</b><p>Cadastre serviços repetidos para preencher propostas mais rápido.</p></div> : services.map((service) => <div className="library-row" key={service.id}><span><b>{service.description}</b><small>{formatBRL(toCents(service.unitPrice))} por unidade</small></span><div><button className="small-button" type="button" onClick={() => { applyService(service); setModal(null); }}>Usar</button><button className="icon-button danger" type="button" aria-label={`Excluir ${service.description}`} onClick={() => deleteService(service)}><Trash2 size={16} /></button></div></div>)}</div></>}</section></div>}

    {modal === 'import' && pendingImport && <div className="modal-backdrop" onClick={() => setPendingImport(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Restauração segura</span><h2 id="import-title">Revisar backup</h2></div><button className="icon-button light" type="button" onClick={() => { setPendingImport(null); setModal(null); }} aria-label="Fechar"><X size={18} /></button></div><p className="modal-intro">O arquivo foi validado sem alterar os dados atuais. Confira o resumo e exporte o estado atual antes de substituir o conteúdo.</p><div className="backup-summary"><span><b>{pendingImport.summary.proposals}</b> propostas</span><span><b>{pendingImport.summary.clients}</b> clientes</span><span><b>{pendingImport.summary.services}</b> serviços</span><span><b>{pendingImport.summary.hasProfile ? 'Sim' : 'Não'}</b> perfil</span></div>{pendingImport.legacy && <div className="validation-warning"><AlertTriangle size={17} /><span>Este backup é de uma versão anterior e será convertido para o formato atual.</span></div>}{pendingImport.numberConflicts.length > 0 && <div className="validation-warning"><AlertTriangle size={17} /><span>Restauração bloqueada: estes números já pertencem a outras propostas neste dispositivo: {pendingImport.numberConflicts.join(', ')}. O sistema não renumera propostas silenciosamente.</span></div>}<div className="modal-actions"><button className="button secondary" type="button" onClick={() => exportBackup(true)}><Download size={16} /> {pendingImport.exportedCurrent ? 'Backup atual exportado' : 'Exportar dados atuais'}</button><button className="button primary" type="button" disabled={!pendingImport.exportedCurrent || pendingImport.numberConflicts.length > 0} onClick={applyPendingImport}><Check size={16} /> Restaurar backup validado</button></div></section></div>}

    {modal === 'profile' && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Documento</span><h2 id="profile-title">Perfil do negócio</h2></div><button className="icon-button light" type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={18} /></button></div><p className="modal-intro">Esses dados preenchem novas propostas e aparecem no documento em PDF.</p><div className="profile-form"><label>Nome do negócio<input value={brand.businessName} onChange={(e) => setBrand({ ...brand, businessName: e.target.value })} placeholder="Ex.: Estúdio Aurora" /></label><label>Contato padrão<input value={brand.contact} onChange={(e) => setBrand({ ...brand, contact: e.target.value })} placeholder="E-mail ou WhatsApp" /></label><label>Cor de destaque<div className="color-control"><input type="color" value={brand.accentColor} onChange={(e) => { setBrand({ ...brand, accentColor: e.target.value }); update({ brandColor: e.target.value }); }} /><code>{brand.accentColor.toUpperCase()}</code><Palette size={16} /></div></label><div className="logo-upload"><span className="label-text">Logotipo <span className="optional">opcional</span></span><button className="small-button" type="button" onClick={() => logoRef.current?.click()}><Upload size={14} /> Escolher imagem</button><input ref={logoRef} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={handleLogo} />{brand.logoDataUrl && <img src={brand.logoDataUrl} alt="Prévia do logotipo" />}</div></div><div className="modal-actions"><button className="button secondary" type="button" onClick={() => { setBrand(DEFAULT_BRAND); update({ professionalName: '', professionalContact: '', brandColor: DEFAULT_BRAND.accentColor, brandLogo: undefined }); markPersistenceNotice('Perfil limpo.'); }}>Limpar perfil</button><button className="button primary" type="button" onClick={() => { update({ professionalName: brand.businessName || proposal.professionalName, professionalContact: brand.contact || proposal.professionalContact, brandColor: brand.accentColor, brandLogo: brand.logoDataUrl }); setModal(null); markPersistenceNotice('Perfil aplicado ao documento atual.'); }}><Check size={16} /> Aplicar ao documento</button></div></section></div>}
  </div>;
}

async function bootstrap() {
  const legacyFallback = loadLegacyData();
  const repository = createAppRepository(legacyFallback.state, { validate: validatePersistedState, normalize: normalizePersistedState });
  const loaded = await repository.load(loadLegacyData);
  const initialData: InitialData = {
    ...loaded.state,
    warnings: loaded.warnings,
    blocked: loaded.blocked,
    rawLegacy: loaded.raw,
    revision: loaded.revision,
    source: loaded.source,
    migrated: loaded.migrated,
  };
  createRoot(document.getElementById('root')!).render(<StrictMode><App initialData={initialData} repository={repository} /></StrictMode>);
}

void bootstrap();
