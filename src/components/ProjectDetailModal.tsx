import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Folder,
  FolderTree,
  MessageCircle,
  MessageSquarePlus,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  createProjectFolderBundle,
  DriveAuthExpiredError,
  PROJECT_SUBFOLDERS,
} from '../services/googleDriveApi';
import {
  Project,
  RabCategory,
  RabItem,
  StageConfig,
  StageId,
  TaskStatus,
  TeamMember,
  TeamTask,
} from '../types/journey';
import { STAGE_ORDER } from '../data/initialData';
import {
  calculateRabTotal,
  formatDateId,
  formatRupiah,
  getActivePicId,
  getMemberName,
  getProjectCommitmentFee,
  getProjectDealValue,
  getProjectValue,
  getStageIndex,
  isProjectDeal,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface ProjectDetailModalProps {
  project: Project;
  stages: StageConfig[];
  team: TeamMember[];
  projectTasks: TeamTask[];
  driveAccessToken: string | null;
  onClose: () => void;
  onUpdateProject: (updated: Project) => void;
  onMoveStage: (projectId: string, targetStage: StageId) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenProjectTaskModal: (
    projectId: string,
    stage: StageId,
    existingTask?: TeamTask
  ) => void;
  onUpdateTask: (task: TeamTask) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenDriveView: (folder?: { id: string; name: string }) => void;
  onDriveAuthExpired: () => void;
}

const TASK_STATUSES: TaskStatus[] = [
  'Belum Mulai',
  'Sedang Dikerjakan',
  'Menunggu Review',
  'Selesai',
];

const RAB_CATEGORIES: RabCategory[] = [
  'Persiapan & Bongkaran',
  'Struktur & Sipil',
  'Arsitektur & Finishing',
  'Interior & Custom Furniture',
  'MEP & Pencahayaan',
  'Lainnya',
];

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  stages,
  team,
  projectTasks,
  driveAccessToken,
  onClose,
  onUpdateProject,
  onMoveStage,
  onDeleteProject,
  onOpenProjectTaskModal,
  onUpdateTask,
  onDeleteTask,
  onOpenDriveView,
  onDriveAuthExpired,
}) => {
  const [viewingStage, setViewingStage] = useState<StageId>(
    project.currentStage
  );
  const [noteText, setNoteText] = useState('');
  const [pendingDelete, setPendingDelete] = useState<
    | { type: 'project' }
    | { type: 'task'; id: string; title: string; assigneeName: string }
    | { type: 'rab'; id: string; description: string }
    | null
  >(null);
  const [confirmCreateDrive, setConfirmCreateDrive] = useState(false);
  const [creatingDriveFolder, setCreatingDriveFolder] = useState(false);
  const [driveErr, setDriveErr] = useState<string | null>(null);

  const involvedMembers = useMemo(() => {
    const idSet = new Set<string>();
    const activePic = getActivePicId(project);
    if (activePic) idSet.add(activePic);
    projectTasks.forEach((t) => {
      if (t.assigneeId) idSet.add(t.assigneeId);
    });
    return Array.from(idSet)
      .map((id) => team.find((m) => m.id === id))
      .filter((m): m is TeamMember => Boolean(m));
  }, [project, projectTasks, team]);

  const completedTaskCount = useMemo(
    () => projectTasks.filter((t) => t.status === 'Selesai').length,
    [projectTasks]
  );

  const handleTaskStatusChange = (task: TeamTask, nextStatus: TaskStatus) => {
    let nextProgress = task.progress;
    if (nextStatus === 'Selesai') nextProgress = 100;
    else if (nextStatus === 'Belum Mulai') nextProgress = 0;
    else if (nextStatus === 'Sedang Dikerjakan' && nextProgress === 0)
      nextProgress = 25;
    else if (nextStatus === 'Sedang Dikerjakan' && nextProgress === 100)
      nextProgress = 75;
    else if (nextStatus === 'Menunggu Review' && nextProgress < 80)
      nextProgress = 90;

    onUpdateTask({
      ...task,
      status: nextStatus,
      progress: nextProgress,
    });
  };

  const handleTaskProgressChange = (task: TeamTask, nextProgress: number) => {
    let nextStatus: TaskStatus = task.status;
    if (nextProgress === 100) nextStatus = 'Selesai';
    else if (nextProgress === 0) nextStatus = 'Belum Mulai';
    else if (task.status === 'Belum Mulai' || task.status === 'Selesai') {
      nextStatus = 'Sedang Dikerjakan';
    }
    onUpdateTask({
      ...task,
      progress: nextProgress,
      status: nextStatus,
    });
  };

  // New RAB item inputs
  const [newRabCat, setNewRabCat] = useState<RabCategory>(
    'Arsitektur & Finishing'
  );
  const [newRabDesc, setNewRabDesc] = useState('');
  const [newRabVol, setNewRabVol] = useState('1');
  const [newRabUnit, setNewRabUnit] = useState<RabItem['unit']>('m²');
  const [newRabPrice, setNewRabPrice] = useState('');

  useEffect(() => {
    setViewingStage(project.currentStage);
    setPendingDelete(null);
  }, [project.id]);

  const currentStageIdx = getStageIndex(project.currentStage);
  const viewingStageCfg = stages.find((s) => s.id === viewingStage)!;
  const nextStageId =
    currentStageIdx < STAGE_ORDER.length - 1
      ? STAGE_ORDER[currentStageIdx + 1]
      : null;

  const updateStageData = <K extends StageId>(
    stage: K,
    patch: Partial<Project['stageData'][K]>
  ) => {
    onUpdateProject({
      ...project,
      stageData: {
        ...project.stageData,
        [stage]: {
          ...project.stageData[stage],
          ...patch,
        },
      },
    });
  };

  const handleAddRabItem = (e: React.FormEvent) => {
    e.preventDefault();
    const vol = Number(newRabVol) || 0;
    const price = Number(newRabPrice) || 0;
    if (!newRabDesc.trim() || vol <= 0 || price <= 0) return;

    const item: RabItem = {
      id: `rab-${Date.now()}`,
      category: newRabCat,
      description: newRabDesc.trim(),
      volume: vol,
      unit: newRabUnit,
      unitPrice: price,
    };

    updateStageData('rab', {
      items: [...project.stageData.rab.items, item],
    });
    setNewRabDesc('');
    setNewRabVol('1');
    setNewRabPrice('');
  };

  const handleRemoveRabItem = (itemId: string) => {
    updateStageData('rab', {
      items: project.stageData.rab.items.filter((i) => i.id !== itemId),
    });
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    onUpdateProject({
      ...project,
      notes: [
        {
          id: `note-${Date.now()}`,
          date: today,
          author: 'Direktur Elanor Diraya',
          stage: viewingStage,
          content: noteText.trim(),
        },
        ...project.notes,
      ],
    });
    setNoteText('');
  };

  const rabSubtotal = calculateRabTotal(project.stageData.rab.items);
  const rabMarginValue = Math.round(
    rabSubtotal * (project.stageData.rab.marginPercent / 100)
  );
  const rabGrandTotal = rabSubtotal + rabMarginValue;

  const handleCopyRabToQuote = () => {
    const valToUse = rabSubtotal > 0 ? rabGrandTotal : getProjectValue(project);
    const nextQuoteNo =
      project.stageData.penawaran.quoteNumber ||
      `SPH/ED/2026/${project.code.split('-').pop()}`;
    onUpdateProject({
      ...project,
      stageData: {
        ...project.stageData,
        penawaran: {
          ...project.stageData.penawaran,
          quoteNumber: nextQuoteNo,
          quotedValue: valToUse,
        },
      },
    });
    setViewingStage('penawaran');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1a1a1a]/55 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#faf8f5] h-full overflow-y-auto flex flex-col border-l border-[#1a1a1a]/20 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drawer Header */}
        <div className="px-6 py-5 border-b border-[#1a1a1a]/12 flex items-start justify-between gap-4 sticky top-0 bg-[#faf8f5] z-20">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55">
              <span className="font-semibold text-[#1a1a1a]">
                {project.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>{project.location}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{project.areaSqm} m²</span>
            </div>
            <h2 className="font-serif text-3xl font-semibold text-[#1a1a1a] leading-tight mt-1">
              {project.projectName}
            </h2>
            <p className="text-xs text-[#1a1a1a]/65 mt-1">
              {project.clientName} ·{' '}
              <span className="font-mono">{project.clientPhone}</span>
              {project.clientEmail ? ` · ${project.clientEmail}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Status proyek"
              value={project.outcome}
              onChange={(e) =>
                onUpdateProject({
                  ...project,
                  outcome: e.target.value as Project['outcome'],
                })
              }
              className="px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] bg-white border border-[#1a1a1a]/20 rounded-full text-[#1a1a1a] focus:outline-none focus:border-[#1a1a1a]"
            >
              <option value="aktif">Status: Aktif</option>
              <option value="selesai">Status: Selesai</option>
              <option value="batal">Status: Batal</option>
            </select>

            <button
              onClick={onClose}
              aria-label="Tutup detail proyek"
              className="p-2 text-[#1a1a1a]/50 hover:text-[#1a1a1a] hover:bg-[#1a1a1a]/5 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 7-Stage Interactive Journey Stepper */}
        <div className="px-6 py-4 bg-[#f2efeb] border-b border-[#1a1a1a]/12">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
            <p className="text-xs text-[#1a1a1a]/65">
              Tahap Aktif Saat Ini:{' '}
              <span className="text-[#1a1a1a] font-semibold">
                {
                  stages.find((s) => s.id === project.currentStage)
                    ?.fullTitle
                }
              </span>{' '}
              <span className="font-mono text-[#1a1a1a]/55 tabular-nums">
                ({project.daysInCurrentStage} hari)
              </span>
            </p>
            {nextStageId && project.outcome === 'aktif' && (
              <button
                onClick={() => {
                  onMoveStage(project.id, nextStageId);
                  setViewingStage(nextStageId);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap shrink-0"
              >
                <span>
                  Lanjut ke{' '}
                  {stages.find((s) => s.id === nextStageId)?.shortLabel}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5">
            {stages.map((s) => {
              const idx = getStageIndex(s.id);
              const isCompleted = idx < currentStageIdx;
              const isCurrent = s.id === project.currentStage;
              const isViewing = s.id === viewingStage;

              return (
                <button
                  key={s.id}
                  onClick={() => setViewingStage(s.id)}
                  className={`px-2.5 py-2 text-left border transition-colors ${
                    isViewing
                      ? 'bg-[#1a1a1a] border-[#1a1a1a] text-[#f2efeb]'
                      : isCurrent
                        ? 'bg-white border-[#1a1a1a]/45 text-[#1a1a1a]'
                        : 'bg-white/60 border-[#1a1a1a]/10 text-[#1a1a1a]/65 hover:bg-white hover:border-[#1a1a1a]/30'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span
                      className={
                        isViewing ? 'text-[#f2efeb]/65' : 'text-[#1a1a1a]/40'
                      }
                    >
                      0{s.order}
                    </span>
                    {isCompleted ? (
                      <Check
                        className={`w-3 h-3 ${
                          isViewing ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      />
                    ) : isCurrent ? (
                      <span
                        className={`text-[9px] uppercase tracking-wider font-semibold ${
                          isViewing ? 'text-[#f2efeb]' : 'text-[#1a1a1a]'
                        }`}
                      >
                        Aktif
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs font-medium mt-0.5 truncate">
                    {s.shortLabel}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Editable Stage Workspace */}
        <div className="p-6 space-y-8 flex-1">
          {/* Active Stage Editor Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b-2 border-[#1a1a1a]">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
                {viewingStageCfg.fullTitle}
              </h3>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/55 mt-1">
                Divisi Penanggung Jawab: {viewingStageCfg.division} · Target
                SLA: <span className="tabular-nums">{viewingStageCfg.targetSlaDays} hari</span>
              </p>
            </div>

            {viewingStage !== project.currentStage && (
              <button
                onClick={() => onMoveStage(project.id, viewingStage)}
                className="px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] bg-white border border-[#1a1a1a]/30 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap shrink-0"
              >
                Jadikan Tahap Aktif
              </button>
            )}
          </div>

          {/* PIC Assignment Row for Viewed Stage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                PIC Penanggung Jawab Tahap Ini
              </label>
              <select
                value={project.stageData[viewingStage].picId}
                onChange={(e) =>
                  updateStageData(viewingStage, {
                    picId: e.target.value,
                  } as Partial<Project['stageData'][typeof viewingStage]>)
                }
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
              >
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.division}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                {viewingStage === 'survey'
                  ? 'Biaya Komitmen Survey'
                  : isProjectDeal(project)
                    ? 'Nilai Kontrak Deal'
                    : 'Nilai Proyek'}
              </label>
              <div className="px-3 py-2 text-sm font-mono tabular-nums bg-zinc-50 border border-zinc-200 rounded-md">
                {viewingStage === 'kontak' ? (
                  <span className="font-sans text-zinc-500 font-normal">
                    Belum ada nilai proyek (Komunikasi Awal)
                  </span>
                ) : viewingStage === 'survey' ? (
                  getProjectCommitmentFee(project) > 0 ? (
                    <span className="font-semibold text-zinc-900">
                      {formatRupiah(getProjectCommitmentFee(project))}
                      <span
                        className={`ml-2 font-sans text-xs font-medium ${
                          project.stageData.survey.surveyFeePaid
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        ·{' '}
                        {project.stageData.survey.surveyFeePaid
                          ? 'Sudah dibayar'
                          : 'Belum dibayar'}
                      </span>
                    </span>
                  ) : (
                    <span className="font-sans text-zinc-500 font-normal">
                      Belum ada biaya komitmen
                    </span>
                  )
                ) : viewingStage === 'desain' ? (
                  <span className="font-sans text-zinc-500 font-normal">
                    Belum ada nilai proyek (Tahap Desain)
                  </span>
                ) : isProjectDeal(project) ? (
                  <span className="font-semibold text-emerald-700">
                    {formatRupiah(getProjectDealValue(project))}
                  </span>
                ) : getProjectValue(project) > 0 ? (
                  <span className="font-semibold text-zinc-900">
                    {formatRupiah(getProjectValue(project))}
                  </span>
                ) : (
                  <span className="font-sans text-zinc-500 font-normal">
                    Belum dihitung di RAB / Penawaran
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* STAGE 1: KONTAK AWAL */}
          {viewingStage === 'kontak' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Tingkat Urgensi Klien
                  </label>
                  <select
                    value={project.stageData.kontak.urgency}
                    onChange={(e) =>
                      updateStageData('kontak', {
                        urgency: e.target.value as
                          | 'Tinggi'
                          | 'Sedang'
                          | 'Fleksibel',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  >
                    <option value="Tinggi">Tinggi (Segera bangun)</option>
                    <option value="Sedang">Sedang (1–3 bulan)</option>
                    <option value="Fleksibel">Fleksibel (Eksplorasi)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Tanggal Kontak Masuk
                  </label>
                  <input
                    type="date"
                    value={project.stageData.kontak.contactDate}
                    onChange={(e) =>
                      updateStageData('kontak', { contactDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Ringkasan Kebutuhan &amp; Brief Awal Klien
                </label>
                <textarea
                  rows={3}
                  value={project.stageData.kontak.briefSummary}
                  onChange={(e) =>
                    updateStageData('kontak', { briefSummary: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  placeholder="Catat gaya arsitektur/interior yang diinginkan, jumlah ruang, dan target waktu..."
                />
              </div>
              <p className="text-[11px] text-zinc-500">
                Pada tahap Kontak Awal tidak ada nilai proyek karena masih dalam tahap komunikasi &amp; kualifikasi awal.
              </p>
            </div>
          )}

          {/* STAGE 2: SURVEY LOKASI */}
          {viewingStage === 'survey' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Jadwal Kunjungan Survey
                  </label>
                  <input
                    type="date"
                    value={project.stageData.survey.scheduledDate}
                    onChange={(e) =>
                      updateStageData('survey', {
                        scheduledDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Biaya Komitmen (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={project.stageData.survey.commitmentFee ?? 0}
                    onChange={(e) =>
                      updateStageData('survey', {
                        commitmentFee: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    placeholder="Contoh: 2500000"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1 font-mono tabular-nums">
                    {(project.stageData.survey.commitmentFee ?? 0) > 0
                      ? formatRupiah(project.stageData.survey.commitmentFee ?? 0)
                      : 'Belum ada nilai proyek di tahap survey — catat biaya komitmen di sini.'}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-md space-y-2.5">
                <label className="flex items-center gap-2.5 text-sm text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.stageData.survey.surveyFeePaid}
                    onChange={(e) =>
                      updateStageData('survey', {
                        surveyFeePaid: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#1a1a1a]"
                  />
                  <span>Biaya komitmen sudah dibayar klien</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.stageData.survey.completed}
                    onChange={(e) =>
                      updateStageData('survey', {
                        completed: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#1a1a1a]"
                  />
                  <span>Kunjungan survey lokasi sudah selesai</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.stageData.survey.measurementDone}
                    onChange={(e) =>
                      updateStageData('survey', {
                        measurementDone: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#1a1a1a]"
                  />
                  <span>Pengukuran &amp; dokumentasi foto eksisting lengkap</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Catatan Teknis Kondisi Lapangan (Struktur, MEP, Akses Material)
                </label>
                <textarea
                  rows={3}
                  value={project.stageData.survey.siteConditionNotes}
                  onChange={(e) =>
                    updateStageData('survey', {
                      siteConditionNotes: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  placeholder="Catat akses truk, aturan jam kerja komplek/gedung, kondisi tanah/dinding eksisting..."
                />
              </div>
            </div>
          )}

          {/* STAGE 3: DESAIN */}
          {viewingStage === 'desain' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-500">
                Tahap Desain belum memiliki nilai proyek. Nilai proyek mulai disusun pada tahap 04 Penyusunan RAB setelah gambar kerja disetujui.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-md">
                {(
                  [
                    ['conceptMoodboard', '01. Moodboard & Konsep Material Disetujui'],
                    ['layout2dApproved', '02. Denah / Layout 2D Disetujui Klien'],
                    ['render3dApproved', '03. Visualisasi 3D Render Disetujui Final'],
                    ['workingDrawingsDone', '04. Gambar Kerja (DED) Siap Hitung RAB'],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="inline-flex items-center gap-2.5 text-sm text-zinc-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={project.stageData.desain[field]}
                      onChange={(e) =>
                        updateStageData('desain', { [field]: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#1a1a1a]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Jumlah Revisi Desain
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateStageData('desain', {
                          revisionCount: Math.max(
                            0,
                            project.stageData.desain.revisionCount - 1
                          ),
                        })
                      }
                      className="px-3 py-2 text-sm border border-zinc-200 rounded-md hover:bg-zinc-50"
                    >
                      −
                    </button>
                    <span className="flex-1 text-center font-mono text-sm font-semibold tabular-nums py-2 bg-zinc-50 border border-zinc-200 rounded-md">
                      {project.stageData.desain.revisionCount}x
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateStageData('desain', {
                          revisionCount:
                            project.stageData.desain.revisionCount + 1,
                        })
                      }
                      className="px-3 py-2 text-sm border border-zinc-200 rounded-md hover:bg-zinc-50"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Catatan Desain &amp; Spesifikasi Material Kunci
                  </label>
                  <textarea
                    rows={3}
                    value={project.stageData.desain.designNotes}
                    onChange={(e) =>
                      updateStageData('desain', { designNotes: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                    placeholder="Catat poin revisi utama, preferensi material, dan persetujuan klien..."
                  />
                </div>
              </div>
            </div>
          )}

          {/* STAGE 4: PENYUSUNAN RAB (WITH LIVE ITEM BUILDER) */}
          {viewingStage === 'rab' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Status Dokumen RAB
                  </label>
                  <select
                    value={project.stageData.rab.rabStatus}
                    onChange={(e) =>
                      updateStageData('rab', {
                        rabStatus: e.target.value as
                          | 'Belum Mulai'
                          | 'Proses Hitung'
                          | 'Review Pimpinan'
                          | 'Final',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  >
                    <option value="Belum Mulai">Belum Mulai</option>
                    <option value="Proses Hitung">Proses Hitung</option>
                    <option value="Review Pimpinan">Review Pimpinan</option>
                    <option value="Final">Final (Disetujui)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Target Margin Proyek (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={project.stageData.rab.marginPercent}
                    onChange={(e) =>
                      updateStageData('rab', {
                        marginPercent: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Tanggal Selesai RAB
                  </label>
                  <input
                    type="date"
                    value={project.stageData.rab.rabCompletedDate}
                    onChange={(e) =>
                      updateStageData('rab', {
                        rabCompletedDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>

              {/* RAB Table */}
              <div className="border border-zinc-200 rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                        <th className="py-2.5 px-3">Kategori &amp; Uraian Pekerjaan</th>
                        <th className="py-2.5 px-3 text-right">Volume</th>
                        <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                        <th className="py-2.5 px-3 text-right">Subtotal</th>
                        <th className="py-2.5 px-2 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {project.stageData.rab.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-6 px-3 text-center text-zinc-400"
                          >
                            Belum ada rincian item RAB. Tambahkan item pekerjaan di bawah.
                          </td>
                        </tr>
                      ) : (
                        project.stageData.rab.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-3">
                              <p className="font-medium text-zinc-900">
                                {item.description}
                              </p>
                              <p className="text-[11px] text-zinc-500">
                                {item.category}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-700 whitespace-nowrap">
                              {item.volume} {item.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-700 whitespace-nowrap">
                              {formatRupiah(item.unitPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-zinc-900 whitespace-nowrap">
                              {formatRupiah(item.volume * item.unitPrice)}
                            </td>
                            <td className="py-2.5 px-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDelete({
                                    type: 'rab',
                                    id: item.id,
                                    description: `${item.description} (${item.category})`,
                                  })
                                }
                                aria-label="Hapus item RAB"
                                className="p-1 text-zinc-400 hover:text-red-600 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Add New RAB Item Row */}
                <form
                  onSubmit={handleAddRabItem}
                  className="p-3 bg-zinc-50 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-12 gap-2"
                >
                  <select
                    value={newRabCat}
                    onChange={(e) =>
                      setNewRabCat(e.target.value as RabCategory)
                    }
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded"
                  >
                    {RAB_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newRabDesc}
                    onChange={(e) => setNewRabDesc(e.target.value)}
                    placeholder="Uraian pekerjaan..."
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded"
                  />
                  <div className="sm:col-span-2 flex gap-1">
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      value={newRabVol}
                      onChange={(e) => setNewRabVol(e.target.value)}
                      placeholder="Vol"
                      className="w-1/2 px-2 py-1.5 text-xs font-mono bg-white border border-zinc-200 rounded"
                    />
                    <select
                      value={newRabUnit}
                      onChange={(e) =>
                        setNewRabUnit(e.target.value as RabItem['unit'])
                      }
                      className="w-1/2 px-1 py-1.5 text-xs bg-white border border-zinc-200 rounded"
                    >
                      <option value="m²">m²</option>
                      <option value="m¹">m¹</option>
                      <option value="ls">ls</option>
                      <option value="unit">unit</option>
                      <option value="titik">titik</option>
                    </select>
                  </div>
                  <input
                    type="number"
                    value={newRabPrice}
                    onChange={(e) => setNewRabPrice(e.target.value)}
                    placeholder="Harga Rp"
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono bg-white border border-zinc-200 rounded"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium text-white bg-[#1a1a1a] hover:bg-[#2c3e50] rounded transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>

                {/* RAB Financial Summary Footer */}
                <div className="px-4 py-3.5 bg-white border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
                    <div>
                      <span className="text-zinc-500">HPP / Biaya Dasar: </span>
                      <span className="font-mono font-medium text-zinc-900 tabular-nums">
                        {formatRupiah(rabSubtotal)}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500">
                        Estimasi Margin ({project.stageData.rab.marginPercent}%):{' '}
                      </span>
                      <span className="font-mono font-medium text-emerald-700 tabular-nums">
                        {formatRupiah(rabMarginValue)}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500">Total Rekomendasi Penawaran: </span>
                      <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                        {formatRupiah(rabGrandTotal)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyRabToQuote}
                    className="px-3 py-1.5 text-xs font-medium text-[#1a1a1a] border border-[#1a1a1a]/40 hover:bg-[#1a1a1a]/5 rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    Salin ke Penawaran
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 5: PENAWARAN & NEGOSIASI */}
          {viewingStage === 'penawaran' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Nomor Surat Penawaran (SPH)
                  </label>
                  <input
                    type="text"
                    value={project.stageData.penawaran.quoteNumber}
                    onChange={(e) =>
                      updateStageData('penawaran', {
                        quoteNumber: e.target.value,
                      })
                    }
                    placeholder="SPH/ED/XII/2026/..."
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Status Penawaran
                  </label>
                  <select
                    value={project.stageData.penawaran.quoteStatus}
                    onChange={(e) =>
                      updateStageData('penawaran', {
                        quoteStatus: e.target.value as
                          | 'Draft'
                          | 'Terkirim'
                          | 'Negosiasi'
                          | 'Deal'
                          | 'Batal',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Terkirim">Terkirim ke Klien</option>
                    <option value="Negosiasi">Sedang Negosiasi</option>
                    <option value="Deal">Deal (SPK Disepakati)</option>
                    <option value="Batal">Batal / Tidak Lanjut</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Jadwal Follow-Up Berikutnya
                  </label>
                  <input
                    type="date"
                    value={project.stageData.penawaran.nextFollowUpDate}
                    onChange={(e) =>
                      updateStageData('penawaran', {
                        nextFollowUpDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Nilai Penawaran Awal (Rp)
                  </label>
                  <input
                    type="number"
                    value={project.stageData.penawaran.quotedValue}
                    onChange={(e) =>
                      updateStageData('penawaran', {
                        quotedValue: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Nilai Deal / Kontrak Final (Rp)
                  </label>
                  <input
                    type="number"
                    value={project.stageData.penawaran.finalDealValue}
                    onChange={(e) =>
                      updateStageData('penawaran', {
                        finalDealValue: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Skema Termin Pembayaran
                </label>
                <input
                  type="text"
                  value={project.stageData.penawaran.paymentTerms}
                  onChange={(e) =>
                    updateStageData('penawaran', {
                      paymentTerms: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Catatan Negosiasi &amp; Kesepakatan Ruang Lingkup
                </label>
                <textarea
                  rows={3}
                  value={project.stageData.penawaran.negotiationNotes}
                  onChange={(e) =>
                    updateStageData('penawaran', {
                      negotiationNotes: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                />
              </div>
            </div>
          )}

          {/* STAGE 6: EKSEKUSI PROYEK */}
          {viewingStage === 'eksekusi' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Tanggal Mulai Pelaksanaan
                  </label>
                  <input
                    type="date"
                    value={project.stageData.eksekusi.startDate}
                    onChange={(e) =>
                      updateStageData('eksekusi', { startDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Target Tanggal Serah Terima (BAST)
                  </label>
                  <input
                    type="date"
                    value={project.stageData.eksekusi.targetEndDate}
                    onChange={(e) =>
                      updateStageData('eksekusi', {
                        targetEndDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 bg-zinc-50 border border-zinc-200 rounded-md">
                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <span className="font-medium text-zinc-700">
                      Progres Fisik Lapangan
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-zinc-900">
                      {project.stageData.eksekusi.physicalProgress}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={project.stageData.eksekusi.physicalProgress}
                    onChange={(e) =>
                      updateStageData('eksekusi', {
                        physicalProgress: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#1a1a1a]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <span className="font-medium text-zinc-700">
                      Progres Pembayaran Termin Masuk
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-zinc-900">
                      {project.stageData.eksekusi.paymentProgress}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={project.stageData.eksekusi.paymentProgress}
                    onChange={(e) =>
                      updateStageData('eksekusi', {
                        paymentProgress: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#1a1a1a]"
                  />
                  <p className="text-[11px] mt-1.5 text-zinc-600">
                    {project.stageData.eksekusi.physicalProgress >
                    project.stageData.eksekusi.paymentProgress + 10 ? (
                      <span className="text-amber-700 font-medium">
                        Perhatian arus kas: progres fisik melebihi termin terbayar
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-medium">
                        Arus kas termin selaras dengan progres lapangan
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Milestone Pekerjaan Aktif Saat Ini
                </label>
                <input
                  type="text"
                  value={project.stageData.eksekusi.currentMilestone}
                  onChange={(e) =>
                    updateStageData('eksekusi', {
                      currentMilestone: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Kendala Lapangan / Pengadaan Material
                </label>
                <textarea
                  rows={3}
                  value={project.stageData.eksekusi.siteIssues}
                  onChange={(e) =>
                    updateStageData('eksekusi', { siteIssues: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                />
              </div>
            </div>
          )}

          {/* STAGE 7: PASCA EKSEKUSI */}
          {viewingStage === 'pasca' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Tanggal Serah Terima (BAST)
                  </label>
                  <input
                    type="date"
                    value={project.stageData.pasca.bastDate}
                    onChange={(e) =>
                      updateStageData('pasca', { bastDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Masa Retensi / Garansi (Bulan)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={project.stageData.pasca.retentionMonths}
                    onChange={(e) =>
                      updateStageData('pasca', {
                        retentionMonths: Number(e.target.value) || 3,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Status Masa Garansi
                  </label>
                  <select
                    value={project.stageData.pasca.warrantyStatus}
                    onChange={(e) =>
                      updateStageData('pasca', {
                        warrantyStatus: e.target.value as
                          | 'Aktif - Aman'
                          | 'Ada Komplain'
                          | 'Selesai Retensi',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  >
                    <option value="Aktif - Aman">Aktif - Aman</option>
                    <option value="Ada Komplain">Ada Komplain / Perbaikan</option>
                    <option value="Selesai Retensi">Selesai Retensi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Skor Kepuasan Klien (1–5)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() =>
                          updateStageData('pasca', { satisfactionScore: score })
                        }
                        className={`flex-1 py-2 text-xs font-mono font-semibold rounded border transition-colors ${
                          project.stageData.pasca.satisfactionScore === score
                            ? 'bg-[#1a1a1a] text-white border-[#1a1a1a]'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        {score} / 5
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    Potensi Referral / Repeat Order
                  </label>
                  <select
                    value={project.stageData.pasca.referralPotential}
                    onChange={(e) =>
                      updateStageData('pasca', {
                        referralPotential: e.target.value as
                          | 'Tinggi'
                          | 'Sedang'
                          | 'Belum Diketahui',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                  >
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Belum Diketahui">Belum Diketahui</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Catatan Perbaikan Garansi / Testimoni Klien
                </label>
                <textarea
                  rows={3}
                  value={project.stageData.pasca.complaintNotes}
                  onChange={(e) =>
                    updateStageData('pasca', { complaintNotes: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a]"
                />
              </div>
            </div>
          )}

          {/* Tim & Pembagian Tugas Proyek (Multi-Orang) */}
          <div className="pt-6 border-t border-zinc-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1a1a1a]" />
                  <span>Tim &amp; Pembagian Tugas Proyek</span>
                </h4>
                <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                  {involvedMembers.length} orang terlibat · {completedTaskCount}/
                  {projectTasks.length} tugas selesai
                  {involvedMembers.length > 0 && (
                    <>
                      {' · '}
                      <span className="text-zinc-700">
                        {involvedMembers.map((m) => m.name).join(', ')}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenProjectTaskModal(project.id, viewingStage)
                }
                disabled={team.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Beri Tugas ke Beberapa Orang</span>
              </button>
            </div>

            {projectTasks.length === 0 ? (
              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-zinc-600">
                  Belum ada pembagian tugas untuk proyek ini. Anda dapat memilih beberapa anggota tim sekaligus dan mengirim instruksinya ke WhatsApp masing-masing.
                </p>
              </div>
            ) : (
              <div className="border border-zinc-200 rounded-md divide-y divide-zinc-100 bg-white">
                {projectTasks.map((task) => {
                  const assignee = team.find((m) => m.id === task.assigneeId);
                  const assigneeName = getMemberName(team, task.assigneeId);
                  const stageLabel =
                    stages.find((s) => s.id === task.stage)?.shortLabel ??
                    'Umum';
                  const isDone = task.status === 'Selesai';

                  return (
                    <div
                      key={task.id}
                      className={`p-3.5 space-y-2.5 ${
                        isDone ? 'bg-zinc-50/70' : ''
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                            <span className="font-semibold text-zinc-900">
                              {assigneeName}
                            </span>
                            {assignee?.division && (
                              <span>· {assignee.division}</span>
                            )}
                            <span>· Tahap {stageLabel}</span>
                            <span
                              className={
                                task.priority === 'Tinggi'
                                  ? 'text-red-600 font-medium'
                                  : ''
                              }
                            >
                              · Prioritas {task.priority}
                            </span>
                            <span className="font-mono tabular-nums">
                              · Target {formatDateId(task.dueDate)}
                            </span>
                          </div>
                          <p
                            className={`text-sm font-medium mt-1 ${
                              isDone
                                ? 'line-through text-zinc-400'
                                : 'text-zinc-900'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.description && (
                            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">
                              {task.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenProjectTaskModal(
                                project.id,
                                task.stage ?? viewingStage,
                                task
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200 hover:bg-emerald-50 rounded transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Kirim WA</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                type: 'task',
                                id: task.id,
                                title: task.title,
                                assigneeName,
                              })
                            }
                            title="Hapus tugas ini"
                            className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            handleTaskStatusChange(
                              task,
                              e.target.value as TaskStatus
                            )
                          }
                          aria-label={`Status tugas ${task.title}`}
                          className="px-2.5 py-1 text-xs border border-zinc-200 rounded bg-white text-zinc-800 focus:outline-none focus:border-[#1a1a1a]"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2 flex-1 min-w-[140px] max-w-[220px]">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={task.progress}
                            onChange={(e) =>
                              handleTaskProgressChange(
                                task,
                                Number(e.target.value)
                              )
                            }
                            aria-label={`Progres tugas ${task.title}`}
                            className="flex-1 accent-[#1a1a1a] h-1.5 cursor-pointer"
                          />
                          <span className="text-xs font-mono tabular-nums text-zinc-700 w-9 text-right">
                            {task.progress}%
                          </span>
                        </div>

                        {task.lastSentWaAt && (
                          <span className="text-[11px] text-emerald-700">
                            WA terkirim · {formatDateId(task.lastSentWaAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Google Drive Project Folder Section */}
          <div className="pt-6 border-t border-zinc-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-zinc-900">
                  Dokumen Google Drive Proyek
                </h4>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Arsip gambar kerja, 3D render, RAB, SPK, dan dokumentasi foto lapangan di Google Drive.
                </p>
              </div>

              {project.driveFolderId ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenDriveView({
                        id: project.driveFolderId!,
                        name: project.driveFolderName || project.projectName,
                      });
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1a1a1a] border border-[#1a1a1a]/40 hover:bg-[#1a1a1a]/5 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Folder className="w-3.5 h-3.5" />
                    <span>Kelola di Menu Drive</span>
                  </button>
                  {project.driveFolderUrl && (
                    <a
                      href={project.driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <span>Buka di Drive</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ) : driveAccessToken ? (
                <button
                  type="button"
                  onClick={() => {
                    setDriveErr(null);
                    setConfirmCreateDrive(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderTree className="w-3.5 h-3.5" />
                  <span>Buat Folder 5-SOP di Drive</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onOpenDriveView();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1a1a1a] border border-[#1a1a1a]/40 hover:bg-[#1a1a1a]/5 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>Hubungkan Google Drive</span>
                </button>
              )}
            </div>

            {project.driveFolderId && (
              <div className="px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-md text-xs text-zinc-700 flex items-center justify-between gap-3">
                <span className="truncate">
                  Folder tertaut:{' '}
                  <strong className="text-zinc-900">
                    {project.driveFolderName || project.projectName}
                  </strong>
                </span>
                <span className="font-mono text-[11px] text-emerald-700 shrink-0">
                  Terhubung
                </span>
              </div>
            )}

            {driveErr && (
              <p className="text-xs text-red-600">{driveErr}</p>
            )}

            {confirmCreateDrive && driveAccessToken && (
              <div className="p-4 bg-zinc-50 border border-zinc-300 rounded-md space-y-3">
                <p className="text-xs font-semibold text-zinc-900">
                  Konfirmasi Pembuatan Folder Proyek di Google Drive
                </p>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Buat folder utama{' '}
                  <strong>
                    &ldquo;{project.code} - {project.projectName}&rdquo;
                  </strong>{' '}
                  beserta 5 sub-folder SOP berikut di My Drive Anda?
                </p>
                <ul className="text-[11px] font-mono text-zinc-600 space-y-0.5 pl-2">
                  {PROJECT_SUBFOLDERS.map((sf) => (
                    <li key={sf}>• {sf}</li>
                  ))}
                </ul>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={creatingDriveFolder}
                    onClick={async () => {
                      setCreatingDriveFolder(true);
                      setDriveErr(null);
                      try {
                        const folderName = `${project.code} - ${project.projectName}`;
                        const { rootFolder } = await createProjectFolderBundle(
                          driveAccessToken,
                          folderName
                        );
                        onUpdateProject({
                          ...project,
                          driveFolderId: rootFolder.id,
                          driveFolderName: rootFolder.name,
                          driveFolderUrl:
                            rootFolder.webViewLink ||
                            `https://drive.google.com/drive/folders/${rootFolder.id}`,
                        });
                        setConfirmCreateDrive(false);
                      } catch (err) {
                        if (err instanceof DriveAuthExpiredError) {
                          setConfirmCreateDrive(false);
                          onDriveAuthExpired();
                        } else {
                          setDriveErr(
                            err instanceof Error
                              ? err.message
                              : 'Gagal membuat folder proyek di Google Drive.'
                          );
                        }
                      } finally {
                        setCreatingDriveFolder(false);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-md disabled:opacity-60"
                  >
                    {creatingDriveFolder
                      ? 'Membuat Folder...'
                      : 'Ya, Buat Folder di Drive'}
                  </button>
                  <button
                    type="button"
                    disabled={creatingDriveFolder}
                    onClick={() => setConfirmCreateDrive(false)}
                    className="px-2.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Team Coordination Notes Log */}
          <div className="pt-6 border-t border-zinc-200 space-y-4">
            <h4 className="text-sm font-semibold text-zinc-900">
              Catatan Progres &amp; Arahan Pimpinan
            </h4>

            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={`Tulis catatan koordinasi untuk tahap ${viewingStageCfg.shortLabel}...`}
                className="flex-1 px-3 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-md focus:outline-none focus:border-[#1a1a1a] focus:bg-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>Simpan Catatan</span>
              </button>
            </form>

            {project.notes.length === 0 ? (
              <p className="text-xs text-zinc-400">
                Belum ada catatan koordinasi untuk proyek ini.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-md">
                {project.notes.map((n) => (
                  <div key={n.id} className="px-4 py-3 text-sm">
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span className="font-medium text-zinc-800">
                        {n.author}
                      </span>
                      <span className="font-mono">
                        {stages.find((s) => s.id === n.stage)?.shortLabel} ·{' '}
                        {formatDateId(n.date)}
                      </span>
                    </div>
                    <p className="text-zinc-700 mt-1 leading-relaxed">
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer: Delete Safeguard & Quick Close */}
        <div className="px-6 py-4 border-t border-[#1a1a1a]/12 bg-[#f2efeb] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPendingDelete({ type: 'project' })}
            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/60 hover:text-red-700 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus Proyek</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a] bg-white border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap cursor-pointer"
          >
            Selesai &amp; Tutup
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.type === 'project'
            ? 'Hapus Proyek'
            : pendingDelete?.type === 'task'
              ? 'Hapus Tugas Proyek'
              : 'Hapus Item RAB'
        }
        question="Apakah Anda yakin untuk menghapus data ini?"
        itemDetail={
          pendingDelete?.type === 'project'
            ? `Proyek: ${project.projectName} (${project.code}) — Klien ${project.clientName}. Data proyek akan dihapus permanen.`
            : pendingDelete?.type === 'task'
              ? `Tugas: ${pendingDelete.title} — PIC: ${pendingDelete.assigneeName}`
              : pendingDelete?.type === 'rab'
                ? `Item RAB: ${pendingDelete.description}`
                : undefined
        }
        confirmLabel="Ya, Hapus Data"
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.type === 'project') {
            onDeleteProject(project.id);
          } else if (pendingDelete.type === 'task') {
            onDeleteTask(pendingDelete.id);
          } else if (pendingDelete.type === 'rab') {
            handleRemoveRabItem(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
