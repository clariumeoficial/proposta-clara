import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import { Archive, BriefcaseBusiness, Check, Clipboard, Download, FilePlus2, FileText, History, Library, Palette, Plus, Printer, RotateCcw, Save, Search, Settings2, Trash2, Upload, UserRound, X } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { calculateTotals, ClientProfile, createId, DEFAULT_BRAND, DEMO_PROPOSAL, EMPTY_PROPOSAL, formatBRL, itemTotalCents, nextProposalNumber, normalizeProposal, Proposal, ProposalItem, ProposalStatus, proposalMessage, SavedProposal, ServicePreset, statusLabel } from './domain';

const CURRENT_KEY = 'clariume-proposta-clara-current-v1';
const HISTORY_KEY = 'clariume-proposta-clara-history-v1';
const CLIENTS_KEY = 'clariume-proposta-clara-clients-v1';
const SERVICES_KEY = 'clariume-proposta-clara-services-v1';
const PROFILE_KEY = 'clariume-proposta-clara-profile-v1';

function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(isoDate));
}

function App() {
  const [proposal, setProposal] = useState<Proposal>(() => normalizeProposal(readLocal(CURRENT_KEY, DEMO_PROPOSAL), DEMO_PROPOSAL));
  const [history, setHistory] = useState<SavedProposal[]>(() => {
    const stored = readLocal<unknown[]>(HISTORY_KEY, []);
    return Array.isArray(stored) ? stored.map((item) => ({ ...normalizeProposal(item as Partial<Proposal>), updatedAt: String((item as { updatedAt?: string }).updatedAt ?? new Date().toISOString()) })) : [];
  });
  const [clients, setClients] = useState<ClientProfile[]>(() => readLocal(CLIENTS_KEY, []));
  const [services, setServices] = useState<ServicePreset[]>(() => readLocal(SERVICES_KEY, []));
  const [brand, setBrand] = useState(() => readLocal(PROFILE_KEY, DEFAULT_BRAND));
  const [notice, setNotice] = useState('Demonstração carregada. Edite qualquer campo para começar.');
  const [modal, setModal] = useState<'history' | 'library' | 'profile' | null>(null);
  const [libraryTab, setLibraryTab] = useState<'clients' | 'services'>('clients');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<ProposalStatus | 'all'>('all');
  const [clientDraft, setClientDraft] = useState({ name: '', contact: '' });
  const [serviceDraft, setServiceDraft] = useState({ description: '', unitPrice: 0 });
  const importRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const totals = useMemo(() => calculateTotals(proposal), [proposal]);

  useEffect(() => localStorage.setItem(CURRENT_KEY, JSON.stringify(proposal)), [proposal]);
  useEffect(() => localStorage.setItem(HISTORY_KEY, JSON.stringify(history)), [history]);
  useEffect(() => localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)), [clients]);
  useEffect(() => localStorage.setItem(SERVICES_KEY, JSON.stringify(services)), [services]);
  useEffect(() => localStorage.setItem(PROFILE_KEY, JSON.stringify(brand)), [brand]);

  const update = (patch: Partial<Proposal>) => setProposal((current) => ({ ...current, ...patch }));
  const updateItem = (id: string, patch: Partial<ProposalItem>) => setProposal((current) => ({ ...current, items: current.items.map((item) => item.id === id ? { ...item, ...patch } : item) }));
  const flash = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 3500); };

  function startNew() {
    setProposal(normalizeProposal({ ...EMPTY_PROPOSAL, id: createId(), number: nextProposalNumber([...history, proposal]), professionalName: brand.businessName, professionalContact: brand.contact, brandColor: brand.accentColor, brandLogo: brand.logoDataUrl }));
    flash('Nova proposta pronta para preencher.');
  }

  function loadDemo() {
    setProposal({ ...DEMO_PROPOSAL, id: 'demo-proposta-clara', number: 'PC-0001', brandColor: brand.accentColor || DEMO_PROPOSAL.brandColor });
    flash('Demonstração restaurada.');
  }

  function saveProposal() {
    if (!proposal.clientName.trim() || !proposal.title.trim()) { flash('Preencha cliente e título antes de salvar.'); return; }
    const saved: SavedProposal = { ...proposal, id: proposal.id || createId(), number: proposal.number || nextProposalNumber(history), updatedAt: new Date().toISOString() };
    setProposal(saved);
    setHistory((current) => [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 50));
    flash(`Proposta ${saved.number} salva neste dispositivo.`);
  }

  function duplicateProposal(item: Proposal) {
    setProposal(normalizeProposal({ ...item, id: createId(), number: nextProposalNumber([...history, proposal]), status: 'draft' }));
    setModal(null);
    flash('Cópia criada como novo rascunho.');
  }

  function openSaved(item: SavedProposal) {
    setProposal(normalizeProposal(item));
    setModal(null);
    flash(`${item.number} aberta do histórico.`);
  }

  function deleteSaved(id: string) {
    setHistory((current) => current.filter((item) => item.id !== id));
    flash('Proposta removida do histórico.');
  }

  function selectClient(id: string) {
    const selected = clients.find((client) => client.id === id);
    if (selected) update({ clientName: selected.name, clientContact: selected.contact });
  }

  function saveCurrentClient() {
    if (!proposal.clientName.trim()) { flash('Informe o nome do cliente antes de salvar.'); return; }
    const existing = clients.find((client) => client.name.trim().toLowerCase() === proposal.clientName.trim().toLowerCase());
    const saved = { id: existing?.id ?? createId(), name: proposal.clientName.trim(), contact: proposal.clientContact.trim() };
    setClients((current) => [saved, ...current.filter((client) => client.id !== saved.id)]);
    flash('Cliente salvo na biblioteca deste dispositivo.');
  }

  function saveClientDraft() {
    if (!clientDraft.name.trim()) { flash('Informe o nome do cliente.'); return; }
    setClients((current) => [{ id: createId(), name: clientDraft.name.trim(), contact: clientDraft.contact.trim() }, ...current]);
    setClientDraft({ name: '', contact: '' });
    flash('Cliente adicionado à biblioteca.');
  }

  function applyService(service: ServicePreset, itemId?: string) {
    const target = itemId ?? proposal.items.find((item) => !item.description.trim())?.id;
    if (target) updateItem(target, { description: service.description, unitPrice: service.unitPrice });
    else update({ items: [...proposal.items, { id: createId(), description: service.description, quantity: 1, unitPrice: service.unitPrice }] });
    flash('Serviço aplicado à proposta.');
  }

  function saveServiceDraft() {
    if (!serviceDraft.description.trim()) { flash('Informe o nome do serviço.'); return; }
    setServices((current) => [{ id: createId(), description: serviceDraft.description.trim(), unitPrice: Math.max(0, serviceDraft.unitPrice) }, ...current]);
    setServiceDraft({ description: '', unitPrice: 0 });
    flash('Serviço adicionado à biblioteca.');
  }

  async function copyMessage() {
    try { await navigator.clipboard.writeText(proposalMessage(proposal)); flash('Mensagem copiada. Agora é só colar no WhatsApp.'); }
    catch { flash('Não foi possível copiar. Use a impressão ou selecione o texto manualmente.'); }
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify({ version: 2, current: proposal, history, clients, services, brand }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'proposta-clara-backup.json'; link.click(); URL.revokeObjectURL(url); flash('Backup exportado.');
  }

  function importBackup(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data.current || !Array.isArray(data.history)) throw new Error('Formato');
        setProposal(normalizeProposal(data.current));
        setHistory(data.history.map((item: Partial<SavedProposal>) => ({ ...normalizeProposal(item), updatedAt: String(item.updatedAt ?? new Date().toISOString()) })));
        if (Array.isArray(data.clients)) setClients(data.clients);
        if (Array.isArray(data.services)) setServices(data.services);
        if (data.brand) setBrand({ ...DEFAULT_BRAND, ...data.brand });
        flash('Backup restaurado com sucesso.');
      } catch { flash('Arquivo inválido. Escolha um backup gerado pelo Proposta Clara.'); }
    };
    reader.readAsText(file);
  }

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader(); reader.onload = () => { const logoDataUrl = String(reader.result); setBrand((current) => ({ ...current, logoDataUrl })); update({ brandLogo: logoDataUrl }); flash('Logotipo atualizado na prévia e no PDF.'); }; reader.readAsDataURL(file);
  }

  const filteredHistory = history.filter((item) => {
    const query = historySearch.trim().toLowerCase();
    const matchesQuery = !query || `${item.number} ${item.title} ${item.clientName}`.toLowerCase().includes(query);
    return matchesQuery && (historyFilter === 'all' || item.status === historyFilter);
  });

  return <div className="app-shell">
    <header className="topbar app-chrome">
      <div className="brand-lockup"><div className="brand-mark">C</div><div><strong>Proposta Clara</strong><small>por Clariume</small></div></div>
      <nav className="main-nav" aria-label="Navegação principal">
        <button className="nav-button active" type="button"><FileText size={16} /> Editor</button>
        <button className="nav-button" type="button" onClick={() => setModal('history')}><History size={16} /> Histórico <span className="nav-count">{history.length}</span></button>
        <button className="nav-button" type="button" onClick={() => setModal('library')}><Library size={16} /> Biblioteca</button>
        <button className="nav-button" type="button" onClick={() => setModal('profile')}><Settings2 size={16} /> Perfil</button>
      </nav>
      <div className="header-note">Dados locais</div>
    </header>

    <main className="page-shell">
      <div className="workspace-heading">
        <div className="heading-main"><p className="section-kicker">Proposta Clara / Editor</p><h1>Editar proposta</h1><p className="heading-help">{proposal.number || 'Nova proposta'} · altere os dados e acompanhe o documento em tempo real.</p></div>
        <span className={`status-badge status-${proposal.status}`}><i />{statusLabel(proposal.status)}</span>
      </div>

      <div className="action-bar app-chrome">
        <div className="action-group"><button className="button primary" type="button" onClick={saveProposal}><Save size={16} /> Salvar</button><button className="button secondary" type="button" onClick={startNew}><FilePlus2 size={16} /> Nova proposta</button></div>
        <div className="action-group action-group-quiet"><button className="text-button" type="button" onClick={loadDemo}><RotateCcw size={15} /> Restaurar demonstração</button><button className="text-button" type="button" onClick={exportBackup}><Download size={15} /> Backup</button><button className="text-button" type="button" onClick={() => importRef.current?.click()}><Upload size={15} /> Importar</button><input ref={importRef} type="file" accept="application/json" hidden onChange={(event) => event.target.files?.[0] && importBackup(event.target.files[0])} /></div>
      </div>

      {notice && <div className="notice" role="status"><Check size={17} />{notice}</div>}

      <div className="workspace">
        <section className="editor-panel" aria-label="Editor de proposta">
          <div className="panel-heading"><div><span className="panel-index">01</span><div><h2>Conteúdo da proposta</h2><p>Cliente, itens e condições comerciais em um só lugar.</p></div></div><FileText size={18} /></div>

          <fieldset><legend>Cliente e negócio</legend><div className="field-grid">
            <label>Seu nome ou negócio<input value={proposal.professionalName} onChange={(e) => update({ professionalName: e.target.value })} placeholder="Ex.: Estúdio Aurora" /></label>
            <label>Seu contato<input value={proposal.professionalContact} onChange={(e) => update({ professionalContact: e.target.value })} placeholder="E-mail ou WhatsApp" /></label>
            <label>Nome do cliente<input value={proposal.clientName} onChange={(e) => update({ clientName: e.target.value })} placeholder="Ex.: Marina Oliveira" /></label>
            <label>Contato do cliente <span className="optional">opcional</span><input value={proposal.clientContact} onChange={(e) => update({ clientContact: e.target.value })} placeholder="E-mail ou WhatsApp" /></label>
          </div><div className="inline-tools"><select aria-label="Usar cliente salvo" defaultValue="" onChange={(e) => e.target.value && selectClient(e.target.value)}><option value="">Usar cliente salvo</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select><button className="small-button" type="button" onClick={saveCurrentClient}><UserRound size={14} /> Salvar cliente atual</button><button className="link-button" type="button" onClick={() => { setLibraryTab('clients'); setModal('library'); }}>Gerenciar clientes</button></div></fieldset>

          <fieldset><legend>Entrega e valores</legend><div className="field-grid"><label className="wide">Título da proposta<input value={proposal.title} onChange={(e) => update({ title: e.target.value })} placeholder="Ex.: Identidade visual para lançamento" /></label></div>
            <div className="status-row"><label>Status<select value={proposal.status} onChange={(e) => update({ status: e.target.value as ProposalStatus })}><option value="draft">Rascunho</option><option value="sent">Enviada</option><option value="approved">Aprovada</option><option value="declined">Recusada</option></select></label><span className="field-help">A numeração é criada automaticamente ao iniciar uma proposta.</span></div>
            <div className="items-head"><span>Serviço ou item</span><span>Qtd.</span><span>Valor unitário</span><span /></div>
            {proposal.items.map((item) => <div className="item-entry" key={item.id}><div className="item-row"><input aria-label="Descrição do serviço" value={item.description} onChange={(e) => updateItem(item.id, { description: e.target.value })} placeholder="Ex.: Criação de logo" /><input aria-label="Quantidade" type="number" min="0" step="1" value={item.quantity} onChange={(e) => updateItem(item.id, { quantity: Number(e.target.value) })} /><div className="money-input"><span>R$</span><input aria-label="Valor unitário" type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(item.id, { unitPrice: Number(e.target.value) })} /></div><button className="remove-button" type="button" aria-label="Remover item" onClick={() => proposal.items.length === 1 ? updateItem(item.id, { description: '', quantity: 1, unitPrice: 0 }) : update({ items: proposal.items.filter((current) => current.id !== item.id) })}><Trash2 size={16} /></button></div><div className="item-tools"><select aria-label="Aplicar serviço salvo" defaultValue="" onChange={(e) => { const service = services.find((current) => current.id === e.target.value); if (service) applyService(service, item.id); }}><option value="">Aplicar serviço salvo</option>{services.map((service) => <option key={service.id} value={service.id}>{service.description}</option>)}</select><button className="link-button" type="button" onClick={() => { setLibraryTab('services'); setModal('library'); }}>Gerenciar serviços</button></div></div>)}
            <button className="add-item" type="button" onClick={() => update({ items: [...proposal.items, { id: createId(), description: '', quantity: 1, unitPrice: 0 }] })}><Plus size={16} /> Adicionar item</button>
            <div className="totals-editor"><span>Subtotal <strong>{formatBRL(totals.subtotalCents)}</strong></span><label>Desconto <div className="money-input"><span>R$</span><input aria-label="Desconto" type="number" min="0" step="0.01" value={proposal.discount} onChange={(e) => update({ discount: Number(e.target.value) })} /></div></label><div className="total-line"><span>Total da proposta</span><strong>{formatBRL(totals.totalCents)}</strong></div></div>
          </fieldset>

          <fieldset><legend>Condições comerciais</legend><div className="field-grid"><label>Prazo de entrega<input value={proposal.deadline} onChange={(e) => update({ deadline: e.target.value })} placeholder="Ex.: 10 dias úteis" /></label><label>Validade<input value={proposal.validUntil} onChange={(e) => update({ validUntil: e.target.value })} placeholder="Ex.: 7 dias" /></label><label className="wide">Condições de pagamento<input value={proposal.paymentTerms} onChange={(e) => update({ paymentTerms: e.target.value })} placeholder="Ex.: 50% na aprovação e 50% na entrega" /></label><label className="wide">Observações e o que está incluso<textarea value={proposal.notes} onChange={(e) => update({ notes: e.target.value })} rows={3} placeholder="Inclua limites, materiais, revisões ou informações importantes." /></label></div></fieldset>
        </section>

        <aside className="preview-column" aria-label="Prévia do documento"><div className="preview-toolbar"><div><span className="section-kicker">Documento em tempo real</span><h2>Prévia para o cliente</h2></div><div className="preview-actions"><button className="button outline" type="button" onClick={() => window.print()}><Printer size={16} /> PDF / imprimir</button><button className="button primary" type="button" onClick={copyMessage}><Clipboard size={16} /> WhatsApp</button></div></div>
          <article className="proposal-paper" style={{ '--accent': proposal.brandColor || brand.accentColor } as CSSProperties}>
            <div className="paper-brand"><div className="paper-identity">{(proposal.brandLogo || brand.logoDataUrl) ? <img src={proposal.brandLogo || brand.logoDataUrl} alt="Logotipo do negócio" /> : <div className="paper-mark">P<span>+</span></div>}<div><strong>{proposal.professionalName || 'Seu negócio'}</strong><small>{proposal.professionalContact || 'Seu contato'}</small></div></div><div className="paper-meta"><span>PROPOSTA</span><b>{proposal.number || 'NOVA'}</b></div></div>
            <div className="paper-client"><span>PARA</span><strong>{proposal.clientName || 'Nome do cliente'}</strong>{proposal.clientContact && <small>{proposal.clientContact}</small>}</div>
            <div className="paper-title"><h2>{proposal.title || 'Título do serviço'}</h2><p>Proposta comercial</p></div>
            <div className="paper-items">{proposal.items.filter((item) => item.description || item.unitPrice).map((item) => <div className="paper-item" key={item.id}><span><b>{item.description || 'Item sem nome'}</b><small>{Math.max(0, item.quantity)} unidade(s) × {formatBRL(Math.max(0, Math.round(item.unitPrice * 100)))}</small></span><strong>{formatBRL(itemTotalCents(item))}</strong></div>)}{!proposal.items.some((item) => item.description || item.unitPrice) && <p className="empty-paper">Os itens da proposta aparecerão aqui.</p>}</div>
            <div className="paper-total"><span>Total da proposta</span><strong>{formatBRL(totals.totalCents)}</strong></div>
            <div className="paper-conditions"><div><small>PRAZO</small><b>{proposal.deadline || 'A combinar'}</b></div><div><small>VALIDADE</small><b>{proposal.validUntil || 'A combinar'}</b></div><div><small>PAGAMENTO</small><b>{proposal.paymentTerms || 'A combinar'}</b></div></div>
            {proposal.notes && <div className="paper-notes"><b>Observações</b><p>{proposal.notes}</p></div>}
            <div className="paper-footer">{proposal.professionalName || 'Seu negócio'} · {proposal.professionalContact || 'contato'} · {proposal.number || 'Proposta'}</div>
          </article>
          <div className="privacy-note"><Archive size={17} /><div><b>Armazenado neste dispositivo</b><p>Sem login e sem sincronização. Faça backups regularmente e inclua apenas os dados necessários do cliente.</p></div></div>
        </aside>
      </div>
    </main>
    <footer className="app-footer"><span>Proposta Clara <em>por Clariume</em></span><span>Versão local · dados no dispositivo</span></footer>

    {modal === 'history' && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Arquivo</span><h2 id="history-title">Histórico de propostas</h2></div><button className="icon-button light" type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={18} /></button></div><div className="history-filters"><label className="search-field"><Search size={16} /><input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Buscar por cliente, título ou número" /></label><select value={historyFilter} onChange={(e) => setHistoryFilter(e.target.value as ProposalStatus | 'all')}><option value="all">Todos os status</option><option value="draft">Rascunhos</option><option value="sent">Enviadas</option><option value="approved">Aprovadas</option><option value="declined">Recusadas</option></select></div>{filteredHistory.length === 0 ? <div className="empty-state"><History size={22} /><b>Nenhuma proposta encontrada</b><p>Salve uma proposta para criar seu histórico neste dispositivo.</p></div> : <div className="history-list">{filteredHistory.map((item) => <div className="history-item" key={item.id}><button type="button" className="history-main" onClick={() => openSaved(item)}><span><b>{item.number} · {item.title}</b><small>{item.clientName} · {formatDate(item.updatedAt)}</small></span><strong>{formatBRL(calculateTotals(item).totalCents)}</strong></button><span className={`status-badge compact status-${item.status}`}><i />{statusLabel(item.status)}</span><button className="icon-button light" type="button" aria-label={`Duplicar ${item.number}`} onClick={() => duplicateProposal(item)}><FilePlus2 size={16} /></button><button className="icon-button danger" type="button" aria-label={`Excluir ${item.number}`} onClick={() => deleteSaved(item.id)}><Trash2 size={16} /></button></div>)}</div>}<p className="modal-footnote">O histórico é armazenado apenas neste navegador.</p></section></div>}

    {modal === 'library' && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="library-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Biblioteca</span><h2 id="library-title">Clientes e serviços frequentes</h2></div><button className="icon-button light" type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={18} /></button></div><div className="modal-tabs"><button className={libraryTab === 'clients' ? 'active' : ''} type="button" onClick={() => setLibraryTab('clients')}><UserRound size={16} /> Clientes</button><button className={libraryTab === 'services' ? 'active' : ''} type="button" onClick={() => setLibraryTab('services')}><BriefcaseBusiness size={16} /> Serviços</button></div>{libraryTab === 'clients' ? <><div className="quick-form"><input value={clientDraft.name} onChange={(e) => setClientDraft({ ...clientDraft, name: e.target.value })} placeholder="Nome do cliente" /><input value={clientDraft.contact} onChange={(e) => setClientDraft({ ...clientDraft, contact: e.target.value })} placeholder="E-mail ou WhatsApp (opcional)" /><button className="button primary" type="button" onClick={saveClientDraft}><Plus size={16} /> Adicionar</button></div><div className="library-list">{clients.length === 0 ? <div className="empty-state small"><UserRound size={20} /><b>Você ainda não tem clientes salvos</b><p>Salve um cliente atual ou cadastre o primeiro acima.</p></div> : clients.map((client) => <div className="library-row" key={client.id}><span><b>{client.name}</b><small>{client.contact || 'Sem contato salvo'}</small></span><div><button className="small-button" type="button" onClick={() => { selectClient(client.id); setModal(null); flash('Cliente aplicado à proposta.'); }}>Usar</button><button className="icon-button danger" type="button" aria-label={`Excluir ${client.name}`} onClick={() => setClients((current) => current.filter((item) => item.id !== client.id))}><Trash2 size={16} /></button></div></div>)}</div></> : <><div className="quick-form"><input value={serviceDraft.description} onChange={(e) => setServiceDraft({ ...serviceDraft, description: e.target.value })} placeholder="Nome do serviço" /><div className="money-input"><span>R$</span><input type="number" min="0" step="0.01" value={serviceDraft.unitPrice} onChange={(e) => setServiceDraft({ ...serviceDraft, unitPrice: Number(e.target.value) })} placeholder="Valor unitário" /></div><button className="button primary" type="button" onClick={saveServiceDraft}><Plus size={16} /> Adicionar</button></div><div className="library-list">{services.length === 0 ? <div className="empty-state small"><BriefcaseBusiness size={20} /><b>Você ainda não tem serviços salvos</b><p>Cadastre serviços repetidos para preencher propostas mais rápido.</p></div> : services.map((service) => <div className="library-row" key={service.id}><span><b>{service.description}</b><small>{formatBRL(Math.round(service.unitPrice * 100))} por unidade</small></span><div><button className="small-button" type="button" onClick={() => { applyService(service); setModal(null); }}>Usar</button><button className="icon-button danger" type="button" aria-label={`Excluir ${service.description}`} onClick={() => setServices((current) => current.filter((item) => item.id !== service.id))}><Trash2 size={16} /></button></div></div>)}</div></>}</section></div>}

    {modal === 'profile' && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(e) => e.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">Documento</span><h2 id="profile-title">Perfil do negócio</h2></div><button className="icon-button light" type="button" onClick={() => setModal(null)} aria-label="Fechar"><X size={18} /></button></div><p className="modal-intro">Esses dados preenchem novas propostas e aparecem no documento em PDF.</p><div className="profile-form"><label>Nome do negócio<input value={brand.businessName} onChange={(e) => setBrand({ ...brand, businessName: e.target.value })} placeholder="Ex.: Estúdio Aurora" /></label><label>Contato padrão<input value={brand.contact} onChange={(e) => setBrand({ ...brand, contact: e.target.value })} placeholder="E-mail ou WhatsApp" /></label><label>Cor de destaque<div className="color-control"><input type="color" value={brand.accentColor} onChange={(e) => { setBrand({ ...brand, accentColor: e.target.value }); update({ brandColor: e.target.value }); }} /><code>{brand.accentColor.toUpperCase()}</code><Palette size={16} /></div></label><div className="logo-upload"><span className="label-text">Logotipo <span className="optional">opcional</span></span><button className="small-button" type="button" onClick={() => logoRef.current?.click()}><Upload size={14} /> Escolher imagem</button><input ref={logoRef} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={handleLogo} />{brand.logoDataUrl && <img src={brand.logoDataUrl} alt="Prévia do logotipo" />}</div></div><div className="modal-actions"><button className="button secondary" type="button" onClick={() => { setBrand(DEFAULT_BRAND); update({ professionalName: '', professionalContact: '', brandColor: DEFAULT_BRAND.accentColor, brandLogo: undefined }); flash('Perfil limpo.'); }}>Limpar perfil</button><button className="button primary" type="button" onClick={() => { update({ professionalName: brand.businessName || proposal.professionalName, professionalContact: brand.contact || proposal.professionalContact, brandColor: brand.accentColor, brandLogo: brand.logoDataUrl }); setModal(null); flash('Perfil aplicado ao documento atual.'); }}><Check size={16} /> Aplicar ao documento</button></div></section></div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
