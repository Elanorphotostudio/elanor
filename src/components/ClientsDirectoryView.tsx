import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  Client,
  LeadSource,
  Project,
  StageConfig,
  TeamMember,
} from '../types/journey';
import {
  buildWhatsAppUrl,
  formatRupiah,
  getActivePicId,
  getMemberName,
  getProjectCommitmentFee,
  getProjectDealValue,
  getProjectValue,
  isProjectDeal,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface ClientsDirectoryViewProps {
  clients: Client[];
  projects: Project[];
  stages: StageConfig[];
  team: TeamMember[];
  onSelectProject: (projectId: string) => void;
  onAddProjectForClient: (clientId: string) => void;
  onCreateClient: (client: Client) => void;
  onDeleteClient: (clientId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ClientsDirectoryView: React.FC<ClientsDirectoryViewProps> = ({
  clients,
  projects,
  stages,
  team,
  onSelectProject,
  onAddProjectForClient,
  onCreateClient,
  onDeleteClient,
  onDeleteProject,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<
    | { type: 'client'; id: string; name: string; projectCount: number }
    | { type: 'project'; id: string; name: string; code: string; clientName: string }
    | null
  >(null);
  const [filterMode, setFilterMode] = useState<
    'semua' | 'multi' | 'Korporasi' | 'Individu'
  >('semua');
  const [sortBy, setSortBy] = useState<'value' | 'count' | 'name'>('value');
  const [expandedClientIds, setExpandedClientIds] = useState<
    Record<string, boolean>
  >(() => ({ 'cli-1': true }));

  const [showAddClient, setShowAddClient] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newType, setNewType] = useState<'Individu' | 'Korporasi'>('Individu');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSource, setNewSource] = useState<LeadSource>('Referral Klien');
  const [newNotes, setNewNotes] = useState('');

  const enrichedClients = useMemo(() => {
    return clients.map((client) => {
      const clientProjects = projects.filter(
        (p) =>
          p.clientId === client.id ||
          (!p.clientId &&
            p.clientName.toLowerCase() === client.name.toLowerCase())
      );
      const validProjects = clientProjects.filter((p) => p.outcome !== 'batal');
      const dealProjects = clientProjects.filter((p) => isProjectDeal(p));
      const activeProjects = clientProjects.filter((p) => p.outcome === 'aktif');
      const finishedProjects = clientProjects.filter(
        (p) => p.outcome === 'selesai'
      );
      const cancelledProjects = clientProjects.filter(
        (p) => p.outcome === 'batal'
      );

      const totalDealValue = dealProjects.reduce(
        (sum, p) => sum + getProjectDealValue(p),
        0
      );
      const totalPaidCommitment = clientProjects
        .filter((p) => p.stageData.survey.surveyFeePaid)
        .reduce((sum, p) => sum + getProjectCommitmentFee(p), 0);

      const totalArea = validProjects.reduce((sum, p) => sum + p.areaSqm, 0);

      let statusLabel: 'Loyalty' | 'Deal' | 'Aktif' | 'Prospek' | 'Arsip' =
        'Prospek';
      if (clientProjects.length > 1) statusLabel = 'Loyalty';
      else if (dealProjects.length > 0) statusLabel = 'Deal';
      else if (activeProjects.length > 0) statusLabel = 'Aktif';
      else if (finishedProjects.length > 0 || cancelledProjects.length > 0)
        statusLabel = 'Arsip';

      return {
        client,
        projects: clientProjects,
        validCount: validProjects.length,
        dealCount: dealProjects.length,
        activeCount: activeProjects.length,
        finishedCount: finishedProjects.length,
        cancelledCount: cancelledProjects.length,
        totalDealValue,
        totalPaidCommitment,
        totalArea,
        isRepeat: clientProjects.length > 1,
        statusLabel,
      };
    });
  }, [clients, projects]);

  const kpis = useMemo(() => {
    const totalClients = enrichedClients.length;
    const repeatClients = enrichedClients.filter((c) => c.isRepeat).length;
    const grandDealValue = enrichedClients.reduce(
      (sum, c) => sum + c.totalDealValue,
      0
    );
    const totalDealProjects = enrichedClients.reduce(
      (sum, c) => sum + c.dealCount,
      0
    );
    const dealClientCount = enrichedClients.filter(
      (c) => c.totalDealValue > 0
    ).length;

    return {
      totalClients,
      repeatClients,
      grandDealValue,
      totalDealProjects,
      dealClientCount,
    };
  }, [enrichedClients]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedClients
      .filter((row) => {
        if (filterMode === 'multi' && !row.isRepeat) return false;
        if (filterMode === 'Korporasi' && row.client.clientType !== 'Korporasi')
          return false;
        if (filterMode === 'Individu' && row.client.clientType !== 'Individu')
          return false;

        if (q) {
          const projectNames = row.projects
            .map((p) => `${p.projectName} ${p.code} ${p.location}`)
            .join(' ');
          const hay =
            `${row.client.name} ${row.client.company ?? ''} ${row.client.phone} ${row.client.email} ${projectNames}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'value') return b.totalDealValue - a.totalDealValue;
        if (sortBy === 'count') return b.projects.length - a.projects.length;
        return a.client.name.localeCompare(b.client.name);
      });
  }, [enrichedClients, searchQuery, filterMode, sortBy]);

  const toggleExpand = (clientId: string) => {
    setExpandedClientIds((prev) => ({ ...prev, [clientId]: !prev[clientId] }));
  };

  const handleAddClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const created: Client = {
      id: `cli-${Date.now()}`,
      name: newName.trim(),
      company: newCompany.trim() || undefined,
      clientType: newType,
      phone: newPhone.trim() || '-',
      email: newEmail.trim(),
      leadSource: newSource,
      notes: newNotes.trim() || undefined,
      createdAt: today,
    };
    onCreateClient(created);
    setExpandedClientIds((prev) => ({ ...prev, [created.id]: true }));
    setNewName('');
    setNewCompany('');
    setNewPhone('');
    setNewEmail('');
    setNewNotes('');
    setShowAddClient(false);
  };

  return (
    <div>
      {/* Editorial Hero & Summary Ribbon */}
      <section className="px-5 sm:px-10 lg:px-16 pt-10 sm:pt-14 pb-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-2">
            Arsip &amp; Pendapatan Klien
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl lg:text-[4.75rem] font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Daftar Klien
          </h1>
        </div>

        <div className="flex flex-wrap items-end gap-8 sm:gap-12 pb-1">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1.5">
              Total Arsip
            </span>
            <span className="text-xl font-light text-[#1a1a1a] tabular-nums">
              {kpis.totalClients} Entitas
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1.5">
              Repeat Client
            </span>
            <span className="text-xl font-light text-[#1a1a1a] tabular-nums">
              {kpis.repeatClients} Klien
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1.5">
              Pendapatan (Deal · {kpis.totalDealProjects} Proyek)
            </span>
            <span className="font-mono text-xl font-semibold text-[#1a1a1a] tabular-nums">
              {formatRupiah(kpis.grandDealValue)}
            </span>
          </div>
        </div>
      </section>

      {/* Translucent Editorial Action Bar */}
      <section className="px-5 sm:px-10 lg:px-16 py-4 border-y border-[#1a1a1a]/10 bg-white/35 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-96">
            <Search className="w-3.5 h-3.5 text-[#1a1a1a]/45 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama klien, perusahaan, atau kode proyek..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-white border border-[#1a1a1a]/12 rounded-full text-[#1a1a1a] placeholder:text-[#1a1a1a]/40 focus:outline-none focus:border-[#1a1a1a]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['semua', 'Semua'],
                ['multi', 'Multi-Proyek'],
                ['Korporasi', 'Korporasi'],
                ['Individu', 'Individu'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterMode(val)}
                className={`px-3.5 py-1.5 text-[10px] uppercase tracking-[0.1em] font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  filterMode === val
                    ? 'bg-[#1a1a1a] text-[#f2efeb]'
                    : 'bg-transparent text-[#1a1a1a]/70 border border-[#1a1a1a]/20 hover:border-[#1a1a1a] hover:text-[#1a1a1a]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Urutkan klien"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'value' | 'count' | 'name')
            }
            className="px-4 py-2 text-[10px] uppercase tracking-[0.1em] font-semibold bg-transparent border border-[#1a1a1a]/30 rounded-full text-[#1a1a1a] focus:outline-none focus:border-[#1a1a1a]"
          >
            <option value="value">Urutkan: Pendapatan Deal</option>
            <option value="count">Urutkan: Jumlah Proyek</option>
            <option value="name">Urutkan: Nama A–Z</option>
          </select>

          <button
            type="button"
            onClick={() => setShowAddClient((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-[10px] uppercase tracking-[0.12em] font-semibold text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Tambah Klien</span>
          </button>
        </div>
      </section>

      {/* Main Content Ledger Area */}
      <section className="px-5 sm:px-10 lg:px-16 py-6 sm:py-8 space-y-6">
        {/* Inline Add Client Form */}
        {showAddClient && (
          <form
            onSubmit={handleAddClientSubmit}
            className="bg-white/75 border border-[#1a1a1a]/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#1a1a1a]/10 pb-3">
              <h3 className="font-serif text-xl font-semibold text-[#1a1a1a]">
                Tambah Profil Klien Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddClient(false)}
                className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55 hover:text-[#1a1a1a]"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama Lengkap Klien *"
                className="px-3.5 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
              <input
                type="text"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Nama Perusahaan (Opsional)"
                className="px-3.5 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
              <select
                value={newType}
                onChange={(e) =>
                  setNewType(e.target.value as 'Individu' | 'Korporasi')
                }
                className="px-3.5 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              >
                <option value="Individu">Tipe: Individu</option>
                <option value="Korporasi">Tipe: Korporasi</option>
              </select>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Nomor WhatsApp (08xx-xxxx-xxxx)"
                className="px-3.5 py-2 text-sm font-mono bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email Klien"
                className="px-3.5 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
              <select
                value={newSource}
                onChange={(e) => setNewSource(e.target.value as LeadSource)}
                className="px-3.5 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              >
                <option value="Referral Klien">Sumber: Referral Klien</option>
                <option value="Instagram">Sumber: Instagram</option>
                <option value="Website / Google">Sumber: Website / Google</option>
                <option value="Partner Arsitek">Sumber: Partner Arsitek</option>
                <option value="Walk-in Studio">Sumber: Walk-in Studio</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Catatan profil atau preferensi klien (opsional)..."
                className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
              <button
                type="submit"
                className="px-6 py-2 text-[10px] uppercase tracking-[0.12em] font-semibold text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Simpan Klien
              </button>
            </div>
          </form>
        )}

        {/* Variation 3 Editorial Ledger Table */}
        {filteredClients.length === 0 ? (
          <div className="py-16 text-center border-y border-[#1a1a1a]/15 space-y-4">
            <p className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              {clients.length === 0
                ? 'Belum ada data klien tersimpan'
                : 'Tidak ada klien yang cocok dengan pencarian Anda'}
            </p>
            {clients.length === 0 && (
              <button
                type="button"
                onClick={() => setShowAddClient(true)}
                className="px-6 py-2.5 text-[10px] uppercase tracking-[0.12em] font-semibold text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors cursor-pointer"
              >
                Tambah Klien Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-[#1a1a1a] font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]">
                  <th className="py-3.5 pr-4 w-[42%]">Informasi Klien</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3">Proyek</th>
                  <th className="py-3.5 px-3 text-right">
                    Pendapatan Deal
                  </th>
                  <th className="py-3.5 pl-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredClients.map((row) => {
                  const isExpanded = Boolean(expandedClientIds[row.client.id]);
                  const waHref = buildWhatsAppUrl(
                    row.client.phone,
                    `Halo ${row.client.name}, terima kasih telah mempercayakan proyek Anda kepada Elanor Diraya.`
                  );
                  const isLoyalty = row.statusLabel === 'Loyalty';

                  return (
                    <React.Fragment key={row.client.id}>
                      <tr className="border-b border-[#1a1a1a]/10 hover:bg-white/40 transition-colors align-top">
                        <td className="py-5 pr-4">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleExpand(row.client.id)}
                              aria-label={
                                isExpanded
                                  ? 'Sembunyikan daftar proyek'
                                  : 'Tampilkan daftar proyek'
                              }
                              className="mt-1 p-0.5 text-[#1a1a1a]/45 hover:text-[#1a1a1a] transition-colors shrink-0 cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => toggleExpand(row.client.id)}
                                className="font-serif text-[1.4rem] leading-tight font-semibold text-[#1a1a1a] hover:text-[#2c3e50] text-left cursor-pointer"
                              >
                                {row.client.name}
                              </button>
                              <div className="text-xs text-[#1a1a1a]/60 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span>{row.client.clientType}</span>
                                {row.client.company && (
                                  <>
                                    <span>·</span>
                                    <span>{row.client.company}</span>
                                  </>
                                )}
                                <span>·</span>
                                <span className="font-mono text-[11px]">
                                  {row.client.phone}
                                </span>
                                {row.client.email && (
                                  <>
                                    <span>·</span>
                                    <span>{row.client.email}</span>
                                  </>
                                )}
                              </div>
                              {row.client.notes && (
                                <p className="text-xs text-[#1a1a1a]/50 mt-1 line-clamp-1">
                                  {row.client.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-5 px-3">
                          <span
                            className={`inline-block font-mono text-[10px] uppercase tracking-[0.1em] px-2.5 py-0.5 border border-[#1a1a1a] ${
                              isLoyalty
                                ? 'bg-[#1a1a1a] text-[#f2efeb]'
                                : 'bg-transparent text-[#1a1a1a]'
                            }`}
                          >
                            {row.statusLabel}
                          </span>
                        </td>

                        <td className="py-5 px-3 font-mono text-sm text-[#1a1a1a] tabular-nums whitespace-nowrap">
                          <div>
                            {String(row.projects.length).padStart(2, '0')} Proyek
                          </div>
                          <div className="text-[10px] text-[#1a1a1a]/50 mt-0.5">
                            {row.dealCount} Deal
                            {row.activeCount > 0
                              ? ` · ${row.activeCount} Aktif`
                              : ''}
                          </div>
                        </td>

                        <td className="py-5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {row.totalDealValue > 0 ? (
                            <>
                              <div className="text-base font-semibold text-[#1a1a1a]">
                                {formatRupiah(row.totalDealValue)}
                              </div>
                              <div className="text-[10px] text-[#1a1a1a]/50 mt-0.5">
                                {row.dealCount} kontrak Deal
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-base text-[#1a1a1a]/30">—</div>
                              {row.totalPaidCommitment > 0 && (
                                <div className="text-[10px] text-[#1a1a1a]/55 mt-0.5">
                                  Komitmen {formatRupiah(row.totalPaidCommitment, true)}
                                </div>
                              )}
                            </>
                          )}
                        </td>

                        <td className="py-5 pl-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Hubungi ${row.client.name} via WhatsApp`}
                              className="p-2 text-[#1a1a1a]/60 hover:text-emerald-800 border border-[#1a1a1a]/15 hover:border-emerald-700 rounded-full transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                onAddProjectForClient(row.client.id)
                              }
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#1a1a1a] border border-[#1a1a1a]/30 hover:bg-[#1a1a1a] hover:text-[#f2efeb] rounded-full transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Proyek</span>
                            </button>
                            <button
                              type="button"
                              title={`Hapus klien ${row.client.name}`}
                              onClick={() =>
                                setPendingDelete({
                                  type: 'client',
                                  id: row.client.id,
                                  name: row.client.name,
                                  projectCount: row.projects.length,
                                })
                              }
                              className="p-2 text-[#1a1a1a]/40 hover:text-red-700 border border-[#1a1a1a]/15 hover:border-red-600 rounded-full transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Multi-Project Breakdown Row */}
                      {isExpanded && (
                        <tr className="bg-white/45 border-b border-[#1a1a1a]/15">
                          <td colSpan={5} className="px-6 py-4 lg:pl-12">
                            {row.projects.length === 0 ? (
                              <div className="flex items-center justify-between text-xs text-[#1a1a1a]/60 py-1">
                                <span>
                                  Belum ada proyek tercatat untuk klien ini.
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAddProjectForClient(row.client.id)
                                  }
                                  className="font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1a1a1a] underline underline-offset-4 cursor-pointer"
                                >
                                  + Tambah Proyek Pertama
                                </button>
                              </div>
                            ) : (
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead>
                                    <tr className="border-b border-[#1a1a1a]/25 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/60">
                                      <th className="py-2 pr-4">
                                        Kode &amp; Nama Proyek
                                      </th>
                                      <th className="py-2 px-3">
                                        Layanan &amp; Lokasi
                                      </th>
                                      <th className="py-2 px-3">Tahap</th>
                                      <th className="py-2 px-3">PIC Aktif</th>
                                      <th className="py-2 px-3 text-right">
                                        Luas
                                      </th>
                                      <th className="py-2 px-3 text-right">
                                        Nilai Deal (Pendapatan)
                                      </th>
                                      <th className="py-2 pl-3 text-right">
                                        Aksi
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#1a1a1a]/8">
                                    {row.projects.map((prj) => {
                                      const stageCfg = stages.find(
                                        (s) => s.id === prj.currentStage
                                      );
                                      const pic = getMemberName(
                                        team,
                                        getActivePicId(prj)
                                      );
                                      const dealt = isProjectDeal(prj);
                                      const dealVal = getProjectDealValue(prj);
                                      const stageVal = getProjectValue(prj);
                                      const commitmentFee =
                                        getProjectCommitmentFee(prj);

                                      return (
                                        <React.Fragment key={prj.id}>
                                          <tr
                                            onClick={() =>
                                              onSelectProject(prj.id)
                                            }
                                            className="hover:bg-white/75 cursor-pointer transition-colors"
                                          >
                                            <td className="py-2.5 pr-4">
                                              <span className="font-mono text-[#1a1a1a]/45 mr-2">
                                                {prj.code}
                                              </span>
                                              <span className="font-medium text-[#1a1a1a]">
                                                {prj.projectName}
                                              </span>
                                              {prj.outcome === 'batal' && (
                                                <span className="ml-1.5 text-red-700 font-medium">
                                                  · Batal
                                                </span>
                                              )}
                                              {prj.outcome === 'selesai' && (
                                                <span className="ml-1.5 text-emerald-800 font-medium">
                                                  · Selesai
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-2.5 px-3 text-[#1a1a1a]/65">
                                              {prj.category} · {prj.location}
                                            </td>
                                            <td className="py-2.5 px-3 text-[#1a1a1a]">
                                              <span className="font-mono text-[#1a1a1a]/45 mr-1">
                                                0{stageCfg?.order}
                                              </span>
                                              {stageCfg?.shortLabel}
                                            </td>
                                            <td className="py-2.5 px-3 text-[#1a1a1a]/70">
                                              {pic}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#1a1a1a]/70">
                                              {prj.areaSqm} m²
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                              {prj.outcome === 'batal' ? (
                                                <span className="text-[#1a1a1a]/40 font-sans">
                                                  Batal (Rp 0)
                                                </span>
                                              ) : dealt ? (
                                                <span className="font-semibold text-[#1a1a1a]">
                                                  {formatRupiah(dealVal)}
                                                </span>
                                              ) : prj.currentStage === 'survey' &&
                                                commitmentFee > 0 ? (
                                                <span className="text-[#1a1a1a]/60 font-sans">
                                                  Belum Deal ·{' '}
                                                  <span className="font-mono">
                                                    Komitmen{' '}
                                                    {formatRupiah(
                                                      commitmentFee,
                                                      true
                                                    )}
                                                  </span>
                                                </span>
                                              ) : stageVal > 0 ? (
                                                <span className="text-[#1a1a1a]/60 font-sans">
                                                  Belum Deal{' '}
                                                  <span className="text-[11px] font-mono text-[#1a1a1a]/45">
                                                    (RAB/Penawaran{' '}
                                                    {formatRupiah(stageVal, true)}
                                                    )
                                                  </span>
                                                </span>
                                              ) : (
                                                <span className="text-[#1a1a1a]/40 font-sans">
                                                  Belum ada nilai
                                                </span>
                                              )}
                                            </td>
                                            <td
                                              className="py-2.5 pl-3 text-right whitespace-nowrap"
                                              onClick={(e) =>
                                                e.stopPropagation()
                                              }
                                            >
                                              <button
                                                type="button"
                                                title={`Hapus proyek ${prj.projectName}`}
                                                onClick={() =>
                                                  setPendingDelete({
                                                    type: 'project',
                                                    id: prj.id,
                                                    name: prj.projectName,
                                                    code: prj.code,
                                                    clientName: row.client.name,
                                                  })
                                                }
                                                className="p-1.5 text-[#1a1a1a]/40 hover:text-red-700 border border-[#1a1a1a]/15 hover:border-red-600 rounded-full transition-colors cursor-pointer"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </td>
                                          </tr>
                                        </React.Fragment>
                                      );
                                    })}
                                  </tbody>
                                  {row.projects.length > 1 && (
                                    <tfoot>
                                      <tr className="border-t border-[#1a1a1a]/35 font-semibold text-[#1a1a1a]">
                                        <td colSpan={4} className="py-2.5 pr-4">
                                          Total Pendapatan Deal Klien (
                                          {row.dealCount} proyek Deal dari{' '}
                                          {row.projects.length} proyek)
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                          {row.totalArea} m²
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#1a1a1a]">
                                          {formatRupiah(row.totalDealValue)}
                                        </td>
                                        <td className="py-2.5 pl-3" />
                                      </tr>
                                    </tfoot>
                                  )}
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.type === 'client'
            ? 'Hapus Data Klien'
            : 'Hapus Proyek Klien'
        }
        question="Apakah Anda yakin untuk menghapus data ini?"
        itemDetail={
          pendingDelete?.type === 'client'
            ? `Klien: ${pendingDelete.name}${
                pendingDelete.projectCount > 0
                  ? ` (beserta ${pendingDelete.projectCount} proyek terkait akan ikut terhapus)`
                  : ''
              }`
            : pendingDelete?.type === 'project'
              ? `Proyek: ${pendingDelete.name} (${pendingDelete.code}) — Klien ${pendingDelete.clientName}`
              : undefined
        }
        confirmLabel="Ya, Hapus Data"
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.type === 'client') {
            onDeleteClient(pendingDelete.id);
          } else {
            onDeleteProject(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
