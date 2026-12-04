import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Users,
  X,
} from 'lucide-react';
import {
  Project,
  StageConfig,
  StageId,
  TaskPriority,
  TeamMember,
  TeamTask,
} from '../types/journey';
import {
  buildWhatsAppTaskMessage,
  buildWhatsAppUrl,
  formatDateId,
} from '../utils/format';

interface WhatsAppTaskModalProps {
  team: TeamMember[];
  projects: Project[];
  stages: StageConfig[];
  initialAssigneeId?: string;
  initialProjectId?: string;
  initialStage?: StageId;
  existingTask?: TeamTask | null;
  onClose: () => void;
  onSaveTasks: (tasks: TeamTask[]) => void;
}

export const WhatsAppTaskModal: React.FC<WhatsAppTaskModalProps> = ({
  team,
  projects,
  stages,
  initialAssigneeId,
  initialProjectId,
  initialStage,
  existingTask,
  onClose,
  onSaveTasks,
}) => {
  const isEditMode = Boolean(existingTask);

  const initialSelectedIds = useMemo(() => {
    if (existingTask?.assigneeId) return [existingTask.assigneeId];
    if (initialAssigneeId) return [initialAssigneeId];
    return team[0]?.id ? [team[0].id] : [];
  }, [existingTask, initialAssigneeId, team]);

  const [selectedAssigneeIds, setSelectedAssigneeIds] =
    useState<string[]>(initialSelectedIds);
  const [customPhone, setCustomPhone] = useState(
    () => team.find((m) => m.id === initialSelectedIds[0])?.phone ?? ''
  );
  const [projectId, setProjectId] = useState(
    existingTask?.projectId ?? initialProjectId ?? ''
  );
  const [stage, setStage] = useState<StageId | ''>(() => {
    if (existingTask?.stage) return existingTask.stage;
    if (initialStage) return initialStage;
    if (initialProjectId) {
      return (
        projects.find((p) => p.id === initialProjectId)?.currentStage ?? ''
      );
    }
    return '';
  });
  const [title, setTitle] = useState(existingTask?.title ?? '');
  const [description, setDescription] = useState(
    existingTask?.description ?? ''
  );
  const [dueDate, setDueDate] = useState(
    existingTask?.dueDate ??
      new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [priority, setPriority] = useState<TaskPriority>(
    existingTask?.priority ?? 'Tinggi'
  );
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savedTasksForDispatch, setSavedTasksForDispatch] = useState<
    TeamTask[] | null
  >(null);
  const [error, setError] = useState('');

  const selectedMembers = useMemo(
    () => team.filter((m) => selectedAssigneeIds.includes(m.id)),
    [team, selectedAssigneeIds]
  );

  const singleMember =
    selectedMembers.length === 1 ? selectedMembers[0] : undefined;

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projects, projectId]
  );

  const stageLabel = useMemo(() => {
    if (!stage) return undefined;
    return stages.find((s) => s.id === stage)?.shortLabel;
  }, [stage, stages]);

  const toggleAssignee = (memberId: string) => {
    if (isEditMode) {
      setSelectedAssigneeIds([memberId]);
      const found = team.find((m) => m.id === memberId);
      if (found) setCustomPhone(found.phone);
      return;
    }

    setSelectedAssigneeIds((prev) => {
      const exists = prev.includes(memberId);
      const next = exists
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId];
      if (next.length === 1) {
        const found = team.find((m) => m.id === next[0]);
        if (found) setCustomPhone(found.phone);
      }
      return next;
    });
  };

  const handleProjectChange = (nextProjId: string) => {
    setProjectId(nextProjId);
    const prj = projects.find((p) => p.id === nextProjId);
    if (prj) {
      setStage(prj.currentStage);
    }
  };

  const buildMessageForMember = (member: TeamMember) => {
    return buildWhatsAppTaskMessage({
      assigneeName: member.name,
      taskTitle: title.trim() || '(Judul tugas belum diisi)',
      description,
      dueDate,
      priority,
      projectName: selectedProject?.projectName,
      projectLocation: selectedProject?.location,
      stageLabel,
      currentProgress: existingTask?.progress,
      currentStatus: existingTask?.status,
    });
  };

  const groupPreviewMessage = useMemo(() => {
    if (singleMember) {
      return buildMessageForMember(singleMember);
    }
    const names =
      selectedMembers.length > 0
        ? selectedMembers.map((m) => `${m.name} (${m.division})`).join(', ')
        : 'Tim Elanor Diraya';
    const lines: string[] = [
      'Halo Tim Elanor Diraya,',
      '',
      '*PENUGASAN PROYEK — ELANOR DIRAYA*',
      `• Penerima Tugas (${selectedMembers.length} orang): ${names}`,
      `• Tugas: ${title.trim() || '(Judul tugas belum diisi)'}`,
    ];
    if (selectedProject) {
      lines.push(
        `• Proyek: ${selectedProject.projectName} (${selectedProject.location})`
      );
    }
    if (stageLabel) {
      lines.push(`• Tahap: ${stageLabel}`);
    }
    lines.push(`• Prioritas: ${priority}`);
    lines.push(
      `• Target Selesai: ${dueDate ? formatDateId(dueDate) : 'Segera'}`
    );
    if (description.trim()) {
      lines.push('', '*Instruksi / Detail:*', description.trim());
    }
    lines.push(
      '',
      'Mohon masing-masing mengonfirmasi penerimaan tugas dan melaporkan update progresnya ya. Terima kasih.',
      '— Pimpinan Elanor Diraya'
    );
    return lines.join('\n');
  }, [
    singleMember,
    selectedMembers,
    title,
    selectedProject,
    stageLabel,
    priority,
    dueDate,
    description,
    existingTask,
  ]);

  const singleWaUrl = useMemo(() => {
    if (!singleMember) return '';
    return buildWhatsAppUrl(
      customPhone || singleMember.phone,
      buildMessageForMember(singleMember)
    );
  }, [singleMember, customPhone, title, description, dueDate, priority, selectedProject, stageLabel, existingTask]);

  const buildTasksToSave = (markWaSent: boolean): TeamTask[] | null => {
    if (selectedAssigneeIds.length === 0) {
      setError('Pilih minimal satu anggota tim penerima tugas.');
      return null;
    }
    if (!title.trim()) {
      setError('Mohon isi judul tugas terlebih dahulu.');
      return null;
    }
    setError('');
    const today = new Date().toISOString().slice(0, 10);

    if (existingTask) {
      return [
        {
          ...existingTask,
          assigneeId: selectedAssigneeIds[0],
          projectId: projectId || undefined,
          stage: stage || undefined,
          title: title.trim(),
          description: description.trim(),
          dueDate,
          priority,
          lastSentWaAt: markWaSent ? today : existingTask.lastSentWaAt,
        },
      ];
    }

    const baseTs = Date.now();
    return selectedAssigneeIds.map((memberId, index) => ({
      id: `tsk-${baseTs}-${index}`,
      assigneeId: memberId,
      projectId: projectId || undefined,
      stage: stage || undefined,
      title: title.trim(),
      description: description.trim(),
      dueDate,
      priority,
      status: 'Belum Mulai',
      progress: 0,
      createdAt: today,
      lastSentWaAt: markWaSent ? today : undefined,
    }));
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const list = buildTasksToSave(false);
    if (!list) return;
    onSaveTasks(list);
    if (list.length > 1) {
      setSavedTasksForDispatch(list);
      setSavedNotice(true);
    } else {
      onClose();
    }
  };

  const handleCopyMessage = async () => {
    const list = buildTasksToSave(true);
    if (!list) return;
    try {
      await navigator.clipboard.writeText(groupPreviewMessage);
      setCopied(true);
      onSaveTasks(list);
      setSavedTasksForDispatch(list);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      onSaveTasks(list);
      setSavedTasksForDispatch(list);
    }
  };

  const handleSingleWhatsAppClick = (
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    const list = buildTasksToSave(true);
    if (!list) {
      e.preventDefault();
      return;
    }
    onSaveTasks(list);
  };

  const handleSaveForMultiWa = () => {
    const list = buildTasksToSave(true);
    if (!list) return;
    onSaveTasks(list);
    setSavedTasksForDispatch(list);
    setSavedNotice(true);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#1a1a1a]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#faf8f5] border border-[#1a1a1a]/20 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#1a1a1a]/12 flex items-start justify-between sticky top-0 bg-[#faf8f5] z-10">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1a1a1a]/50 mb-1">
              Delegasi &amp; Dispatch WhatsApp
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              {isEditMode
                ? 'Follow-Up & Edit Tugas Tim via WhatsApp'
                : 'Beri Tugas ke 1 atau Beberapa Anggota Tim'}
            </h2>
            <p className="text-xs text-[#1a1a1a]/60 mt-1">
              {isEditMode
                ? 'Perbarui detail tugas atau kirim pengingat langsung ke WhatsApp PIC.'
                : 'Centang satu atau beberapa orang yang mengerjakan proyek ini — tiap orang otomatis mendapat daftar tugasnya sendiri & link kirim WhatsApp.'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup form tugas"
            className="p-2 text-[#1a1a1a]/50 hover:text-[#1a1a1a] hover:bg-[#1a1a1a]/5 rounded-full"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Post-Save Multi-Person WhatsApp Dispatch View */}
        {savedTasksForDispatch && savedTasksForDispatch.length > 1 ? (
          <div className="p-6 space-y-5">
            <div className="px-4 py-3 bg-emerald-50/90 border border-emerald-700/25 text-xs text-emerald-950">
              <strong>
                {savedTasksForDispatch.length} tugas berhasil disimpan
              </strong>{' '}
              untuk proyek{' '}
              <strong>
                {selectedProject?.projectName ?? 'Internal Studio'}
              </strong>
              . Kirim pesan WhatsApp ke masing-masing anggota tim di bawah ini,
              atau salin pesan grup.
            </div>

            <div className="divide-y divide-[#1a1a1a]/12 border border-[#1a1a1a]/15 bg-white/80">
              {selectedMembers.map((member) => {
                const msg = buildMessageForMember(member);
                const href = buildWhatsAppUrl(member.phone, msg);
                return (
                  <div
                    key={member.id}
                    className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-serif text-lg font-semibold text-[#1a1a1a]">
                        {member.name}
                      </p>
                      <p className="text-xs text-[#1a1a1a]/55">
                        {member.division} ·{' '}
                        <span className="font-mono">{member.phone}</span>
                      </p>
                    </div>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-emerald-800 hover:bg-emerald-900 rounded-full transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Kirim WA ke {member.name.split(' ')[0]}</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(groupPreviewMessage);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2200);
                  } catch {
                    // ignore clipboard error
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] bg-white border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-800" />
                    <span className="text-emerald-800">Pesan Grup Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Format Pesan Grup WA</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full"
              >
                Selesai &amp; Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveSubmit} className="p-6">
            {error && (
              <div className="mb-4 px-3.5 py-2.5 text-xs text-red-800 bg-red-50/90 border border-red-200">
                {error}
              </div>
            )}
            {savedNotice && (
              <div className="mb-4 px-3.5 py-2.5 text-xs text-emerald-900 bg-emerald-50/90 border border-emerald-700/25">
                Tugas berhasil disimpan ke daftar kerja tim.
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Task & Multi-Assignee Picker */}
              <div className="lg:col-span-7 space-y-4">
                {/* Multi-Assignee Checkbox Grid */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/70 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#1a1a1a]" />
                      <span>
                        Pilih Penerima Tugas ({selectedAssigneeIds.length} orang
                        dipilih) *
                      </span>
                    </label>
                    {!isEditMode && team.length > 1 && (
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedAssigneeIds(team.map((m) => m.id))
                          }
                          className="text-[#1a1a1a] hover:underline"
                        >
                          Pilih Semua
                        </button>
                        <span className="text-[#1a1a1a]/25">·</span>
                        <button
                          type="button"
                          onClick={() => setSelectedAssigneeIds([])}
                          className="text-[#1a1a1a]/50 hover:text-[#1a1a1a]"
                        >
                          Kosongkan
                        </button>
                      </div>
                    )}
                  </div>

                  {team.length === 0 ? (
                    <div className="p-3 text-xs text-[#1a1a1a]/60 bg-[#f2efeb] border border-[#1a1a1a]/12">
                      Belum ada anggota tim terdaftar. Tambahkan anggota tim
                      terlebih dahulu di menu Daftar Tim &amp; Tugas.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2.5 bg-[#f2efeb]/80 border border-[#1a1a1a]/12">
                      {team.map((m) => {
                        const checked = selectedAssigneeIds.includes(m.id);
                        return (
                          <label
                            key={m.id}
                            className={`flex items-start gap-2.5 p-2.5 border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-white border-[#1a1a1a] text-[#1a1a1a]'
                                : 'bg-white/60 border-[#1a1a1a]/10 text-[#1a1a1a]/75 hover:bg-white'
                            }`}
                          >
                            <input
                              type={isEditMode ? 'radio' : 'checkbox'}
                              checked={checked}
                              onChange={() => toggleAssignee(m.id)}
                              className="mt-0.5 accent-[#1a1a1a]"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate">
                                {m.name}
                              </p>
                              <p className="text-[11px] text-[#1a1a1a]/55 truncate">
                                {m.division}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Single WA Phone Override when 1 person selected */}
                {singleMember && (
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                      Nomor WhatsApp {singleMember.name}
                    </label>
                    <input
                      type="text"
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                      Proyek Terkait
                    </label>
                    <select
                      value={projectId}
                      onChange={(e) => handleProjectChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                    >
                      <option value="">Tugas Umum / Internal Studio</option>
                      {projects
                        .filter((p) => p.outcome !== 'batal')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {p.projectName}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                      Tahap Pekerjaan
                    </label>
                    <select
                      value={stage}
                      onChange={(e) =>
                        setStage(e.target.value as StageId | '')
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                    >
                      <option value="">Pilih Tahap (Opsional)</option>
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>
                          0{s.order}. {s.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Judul Tugas *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Koordinasi gambar kerja DED & cek volume RAB lantai 2"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                    Instruksi Detail &amp; Pembagian Kerja
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tuliskan arahan teknis atau pembagian peran masing-masing anggota tim..."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                      Target Tanggal Selesai (Deadline)
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/65 mb-1">
                      Prioritas Tugas
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as TaskPriority)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
                    >
                      <option value="Tinggi">Tinggi (Prioritas Utama)</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Normal">Normal</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Column: Live WhatsApp Preview */}
              <div className="lg:col-span-5 flex flex-col">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/70 flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-800" />
                    <span>
                      {selectedMembers.length > 1
                        ? `Pratinjau Pesan Grup (${selectedMembers.length} orang)`
                        : 'Pratinjau Pesan WhatsApp'}
                    </span>
                  </span>
                </div>

                <div className="flex-1 bg-white/85 border border-[#1a1a1a]/12 p-4 text-xs text-[#1a1a1a]/85 whitespace-pre-wrap leading-relaxed font-sans">
                  {groupPreviewMessage}
                </div>

                <p className="text-[11px] text-[#1a1a1a]/55 mt-2">
                  {selectedMembers.length > 1
                    ? 'Saat disimpan, sistem membuat tugas terpisah untuk tiap orang agar progres mereka bisa dipantau masing-masing, lalu menampilkan tombol Kirim WA per orang.'
                    : 'Klik "Kirim via WhatsApp" untuk menyimpan tugas sekaligus membuka chat WhatsApp tujuan.'}
                </p>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 pt-4 border-t border-[#1a1a1a]/12 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60 hover:text-[#1a1a1a]"
              >
                Batal
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] bg-white border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap"
                >
                  {selectedMembers.length > 1
                    ? `Simpan untuk ${selectedMembers.length} Orang`
                    : 'Simpan Tugas Saja'}
                </button>

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] bg-white border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-800" />
                      <span className="text-emerald-800">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>
                        {selectedMembers.length > 1
                          ? 'Simpan & Salin Pesan Grup'
                          : 'Simpan & Salin Pesan WA'}
                      </span>
                    </>
                  )}
                </button>

                {selectedMembers.length > 1 ? (
                  <button
                    type="button"
                    onClick={handleSaveForMultiWa}
                    className="inline-flex items-center gap-1.5 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-emerald-800 hover:bg-emerald-900 rounded-full transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>
                      Simpan &amp; Kirim WA ({selectedMembers.length} Orang)
                    </span>
                  </button>
                ) : (
                  <a
                    href={singleWaUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleSingleWhatsAppClick}
                    className="inline-flex items-center gap-1.5 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-emerald-800 hover:bg-emerald-900 rounded-full transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Simpan &amp; Kirim via WhatsApp</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
