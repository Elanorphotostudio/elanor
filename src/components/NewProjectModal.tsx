import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  Client,
  LeadSource,
  Project,
  ProjectCategory,
  TeamMember,
} from '../types/journey';

interface NewProjectModalProps {
  clients: Client[];
  team: TeamMember[];
  nextCodeNumber: number;
  initialClientId?: string | null;
  onClose: () => void;
  onCreateProject: (project: Project, newClient?: Client) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  clients,
  team,
  nextCodeNumber,
  initialClientId,
  onClose,
  onCreateProject,
}) => {
  const defaultSales =
    team.find((m) => m.division === 'Sales & Konsultasi')?.id ??
    team[0]?.id ??
    '';
  const defaultSurvey =
    team.find((m) => m.division === 'Tim Survey')?.id ?? defaultSales;
  const defaultDesign =
    team.find((m) => m.division === 'Tim Desain')?.id ?? defaultSales;
  const defaultRab =
    team.find((m) => m.division === 'Tim Estimator (RAB)')?.id ?? defaultSales;
  const defaultDirector =
    team.find((m) => m.division === 'Pimpinan & Negosiasi')?.id ?? defaultSales;
  const defaultPm =
    team.find((m) => m.division === 'Tim Eksekusi (PM)')?.id ?? defaultSales;
  const defaultAfter =
    team.find((m) => m.division === 'After-Sales')?.id ?? defaultSales;

  const [clientMode, setClientMode] = useState<'new' | 'existing'>(
    initialClientId ? 'existing' : 'new'
  );
  const [selectedClientId, setSelectedClientId] = useState(
    initialClientId || clients[0]?.id || ''
  );

  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientType, setClientType] = useState<'Individu' | 'Korporasi'>(
    'Individu'
  );
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');

  const [projectName, setProjectName] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Design & Build');
  const [leadSource, setLeadSource] = useState<LeadSource>('Referral Klien');
  const [location, setLocation] = useState('');
  const [areaSqm, setAreaSqm] = useState('200');
  const [urgency, setUrgency] = useState<'Tinggi' | 'Sedang' | 'Fleksibel'>(
    'Sedang'
  );
  const [briefSummary, setBriefSummary] = useState('');
  const [picId, setPicId] = useState(defaultSales);
  const [error, setError] = useState('');

  const chosenExistingClient =
    clientMode === 'existing'
      ? clients.find((c) => c.id === selectedClientId)
      : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (clientMode === 'new' && !clientName.trim()) {
      setError('Mohon isi nama konsumen baru.');
      return;
    }
    if (clientMode === 'existing' && !chosenExistingClient) {
      setError('Mohon pilih klien yang sudah terdaftar.');
      return;
    }
    if (!projectName.trim() || !location.trim()) {
      setError('Mohon lengkapi nama proyek dan lokasi proyek.');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const code = `ED-2026-${String(nextCodeNumber).padStart(3, '0')}`;

    let createdClient: Client | undefined;
    let resolvedClientId = '';
    let resolvedClientName = '';
    let resolvedClientPhone = '-';
    let resolvedClientEmail = '';
    let resolvedLeadSource = leadSource;

    if (clientMode === 'existing' && chosenExistingClient) {
      resolvedClientId = chosenExistingClient.id;
      resolvedClientName = chosenExistingClient.name;
      resolvedClientPhone = chosenExistingClient.phone;
      resolvedClientEmail = chosenExistingClient.email;
      resolvedLeadSource = chosenExistingClient.leadSource;
    } else {
      resolvedClientId = `cli-${Date.now()}`;
      resolvedClientName = clientName.trim();
      resolvedClientPhone = clientPhone.trim() || '-';
      resolvedClientEmail = clientEmail.trim();
      createdClient = {
        id: resolvedClientId,
        name: resolvedClientName,
        company: clientCompany.trim() || undefined,
        clientType,
        phone: resolvedClientPhone,
        email: resolvedClientEmail,
        leadSource,
        createdAt: today,
      };
    }

    const newProject: Project = {
      id: `prj-${Date.now()}`,
      code,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      clientPhone: resolvedClientPhone,
      clientEmail: resolvedClientEmail,
      projectName: projectName.trim(),
      category,
      location: location.trim(),
      areaSqm: Math.max(10, Number(areaSqm) || 100),
      leadSource: resolvedLeadSource,
      createdAt: today,
      currentStage: 'kontak',
      stageEnteredAt: today,
      daysInCurrentStage: 1,
      outcome: 'aktif',
      stageData: {
        kontak: {
          briefSummary: briefSummary.trim(),
          urgency,
          contactDate: today,
          picId,
        },
        survey: {
          scheduledDate: '',
          completed: false,
          siteConditionNotes: '',
          measurementDone: false,
          commitmentFee: 0,
          surveyFeePaid: false,
          picId: defaultSurvey,
        },
        desain: {
          conceptMoodboard: false,
          layout2dApproved: false,
          render3dApproved: false,
          workingDrawingsDone: false,
          revisionCount: 0,
          designNotes: '',
          picId: defaultDesign,
        },
        rab: {
          items: [],
          marginPercent: 22,
          rabStatus: 'Belum Mulai',
          rabCompletedDate: '',
          picId: defaultRab,
        },
        penawaran: {
          quoteNumber: '',
          quotedValue: 0,
          finalDealValue: 0,
          quoteStatus: 'Draft',
          paymentTerms: 'DP 30% · Termin 1 (30%) · Termin 2 (30%) · BAST (10%)',
          nextFollowUpDate: '',
          negotiationNotes: '',
          picId: defaultDirector,
        },
        eksekusi: {
          startDate: '',
          targetEndDate: '',
          physicalProgress: 0,
          paymentProgress: 0,
          currentMilestone: 'Belum dimulai',
          siteIssues: '',
          picId: defaultPm,
        },
        pasca: {
          bastDate: '',
          retentionMonths: 3,
          warrantyStatus: 'Aktif - Aman',
          complaintNotes: '',
          satisfactionScore: 0,
          referralPotential: 'Belum Diketahui',
          picId: defaultAfter,
        },
      },
      stageHistory: [{ stage: 'kontak', enteredAt: today }],
      notes: [],
    };

    onCreateProject(newProject, createdClient);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1a1a1a]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#faf8f5] border border-[#1a1a1a]/20 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#1a1a1a]/12 flex items-start justify-between sticky top-0 bg-[#faf8f5] z-10">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1a1a1a]/50 mb-1">
              Tahap 01 · Kontak Awal
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              Catat Proyek / Konsumen Baru
            </h2>
            <p className="text-xs text-[#1a1a1a]/60 mt-1">
              Bisa dikaitkan dengan klien lama (multi-proyek) atau mendaftarkan
              klien baru sekaligus.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup form"
            className="p-2 text-[#1a1a1a]/50 hover:text-[#1a1a1a] rounded-full hover:bg-[#1a1a1a]/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 text-xs text-red-800 bg-red-50/90 border border-red-200">
              {error}
            </div>
          )}

          {/* Client Mode Toggle */}
          <div className="flex items-center gap-1 p-1 bg-[#e8e3dc]/80 rounded-full border border-[#1a1a1a]/10 w-fit">
            <button
              type="button"
              onClick={() => setClientMode('new')}
              className={`px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] rounded-full transition-colors whitespace-nowrap ${
                clientMode === 'new'
                  ? 'bg-[#1a1a1a] text-[#f2efeb]'
                  : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
              }`}
            >
              Klien Baru
            </button>
            <button
              type="button"
              disabled={clients.length === 0}
              onClick={() => setClientMode('existing')}
              className={`px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] rounded-full transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                clientMode === 'existing'
                  ? 'bg-[#1a1a1a] text-[#f2efeb]'
                  : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
              }`}
            >
              Pilih Klien Sudah Terdaftar ({clients.length})
            </button>
          </div>

          {clientMode === 'existing' ? (
            <div className="p-4 bg-[#f2efeb]/80 border border-[#1a1a1a]/12 space-y-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65">
                Pilih Klien Elanor Diraya *
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` (${c.company})` : ''} — {c.phone}
                  </option>
                ))}
              </select>
              {chosenExistingClient && (
                <p className="text-[11px] text-[#1a1a1a]/60">
                  Proyek baru ini akan tercatat pada profil{' '}
                  <strong className="text-[#1a1a1a]">
                    {chosenExistingClient.name}
                  </strong>
                  . Total pendapatan klien di Daftar Klien otomatis bertambah
                  setelah proyek berstatus Deal.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3 p-4 bg-[#f2efeb]/80 border border-[#1a1a1a]/12">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Nama Konsumen / Pemilik *
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Contoh: Bpk. Handoko"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Nomor WhatsApp / Telepon
                  </label>
                  <input
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Tipe Klien
                  </label>
                  <select
                    value={clientType}
                    onChange={(e) =>
                      setClientType(e.target.value as 'Individu' | 'Korporasi')
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  >
                    <option value="Individu">Individu</option>
                    <option value="Korporasi">Korporasi</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Perusahaan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={clientCompany}
                    onChange={(e) => setClientCompany(e.target.value)}
                    placeholder="PT / Brand..."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Email (Opsional)
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Project Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                Nama Proyek *
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Contoh: Rumah Tinggal 2 Lantai Bintaro"
                className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                Lokasi Proyek *
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Bintaro Sektor 9, Tangerang Selatan"
                className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                Jenis Layanan
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ProjectCategory)
                }
                className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              >
                <option value="Design & Build">Design &amp; Build</option>
                <option value="Konstruksi">Konstruksi</option>
                <option value="Interior">Interior</option>
                <option value="Renovasi">Renovasi</option>
              </select>
            </div>
            {clientMode === 'new' && (
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                  Sumber Lead
                </label>
                <select
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value as LeadSource)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                >
                  <option value="Referral Klien">Referral Klien</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Website / Google">Website / Google</option>
                  <option value="Partner Arsitek">Partner Arsitek</option>
                  <option value="Walk-in Studio">Walk-in Studio</option>
                </select>
              </div>
            )}
            <div className={clientMode === 'existing' ? 'sm:col-span-2' : ''}>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                PIC Kontak Awal
              </label>
              <select
                value={picId}
                onChange={(e) => setPicId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              >
                {team.length === 0 ? (
                  <option value="">Belum ada anggota tim</option>
                ) : (
                  team.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                Perkiraan Luas (m²)
              </label>
              <input
                type="number"
                value={areaSqm}
                onChange={(e) => setAreaSqm(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                Urgensi Proyek
              </label>
              <select
                value={urgency}
                onChange={(e) =>
                  setUrgency(
                    e.target.value as 'Tinggi' | 'Sedang' | 'Fleksibel'
                  )
                }
                className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
              >
                <option value="Tinggi">Tinggi</option>
                <option value="Sedang">Sedang</option>
                <option value="Fleksibel">Fleksibel</option>
              </select>
            </div>
          </div>

          <p className="text-[11px] text-[#1a1a1a]/55">
            Tahap Kontak Awal belum memiliki nilai proyek. Biaya komitmen
            dicatat di tahap Survey, dan nilai proyek mulai dihitung di tahap
            RAB &amp; Penawaran.
          </p>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
              Ringkasan Brief Awal
            </label>
            <textarea
              rows={3}
              value={briefSummary}
              onChange={(e) => setBriefSummary(e.target.value)}
              placeholder="Kebutuhan ruang, gaya desain yang disukai, atau catatan penting dari percakapan pertama..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
            />
          </div>

          <div className="pt-4 border-t border-[#1a1a1a]/12 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/65 hover:text-[#1a1a1a]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap"
            >
              Simpan &amp; Buka Proyek
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
