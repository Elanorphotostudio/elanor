import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  ListChecks,
  MessageCircle,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Project,
  StageConfig,
  TaskStatus,
  TeamDivision,
  TeamMember,
  TeamTask,
} from '../types/journey';
import {
  formatDateId,
  formatRupiah,
  getActivePicId,
  getInitials,
  getProjectCommitmentFee,
  getProjectValue,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface TeamWorkloadViewProps {
  team: TeamMember[];
  projects: Project[];
  stages: StageConfig[];
  tasks: TeamTask[];
  onSelectProject: (projectId: string) => void;
  onAddTeamMember: (member: TeamMember) => void;
  onDeleteTeamMember: (memberId: string) => void;
  onReassignPic: (projectId: string, newPicId: string) => void;
  onOpenTaskModal: (assigneeId?: string, existingTask?: TeamTask) => void;
  onUpdateTask: (task: TeamTask) => void;
  onDeleteTask: (taskId: string) => void;
}

const DIVISIONS: TeamDivision[] = [
  'Sales & Konsultasi',
  'Tim Survey',
  'Tim Desain',
  'Tim Estimator (RAB)',
  'Pimpinan & Negosiasi',
  'Tim Eksekusi (PM)',
  'After-Sales',
];

const TASK_STATUSES: TaskStatus[] = [
  'Belum Mulai',
  'Sedang Dikerjakan',
  'Menunggu Review',
  'Selesai',
];

export const TeamWorkloadView: React.FC<TeamWorkloadViewProps> = ({
  team,
  projects,
  stages,
  tasks,
  onSelectProject,
  onAddTeamMember,
  onDeleteTeamMember,
  onReassignPic,
  onOpenTaskModal,
  onUpdateTask,
  onDeleteTask,
}) => {
  const [subTab, setSubTab] = useState<'members' | 'tasks'>('members');
  const [pendingDelete, setPendingDelete] = useState<
    | { type: 'member'; id: string; name: string; taskCount: number }
    | { type: 'task'; id: string; title: string; assigneeName?: string }
    | null
  >(null);
  const [divisionFilter, setDivisionFilter] = useState<TeamDivision | 'all'>(
    'all'
  );
  const [taskStatusFilter, setTaskStatusFilter] = useState<
    'aktif' | 'semua' | 'review' | 'selesai'
  >('aktif');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newDivision, setNewDivision] = useState<TeamDivision>('Tim Desain');
  const [newMax, setNewMax] = useState('3');
  const [newPhone, setNewPhone] = useState('');

  const activeProjects = useMemo(
    () => projects.filter((p) => p.outcome === 'aktif'),
    [projects]
  );

  const taskSummary = useMemo(() => {
    const ongoing = tasks.filter((t) => t.status !== 'Selesai').length;
    const review = tasks.filter((t) => t.status === 'Menunggu Review').length;
    const done = tasks.filter((t) => t.status === 'Selesai').length;
    return { ongoing, review, done, total: tasks.length };
  }, [tasks]);

  const memberStats = useMemo(() => {
    return team
      .filter((m) => divisionFilter === 'all' || m.division === divisionFilter)
      .map((member) => {
        const assignedActive = activeProjects.filter(
          (p) => getActivePicId(p) === member.id
        );
        const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
        const openTasks = memberTasks.filter((t) => t.status !== 'Selesai');
        const completedTasks = memberTasks.filter(
          (t) => t.status === 'Selesai'
        );

        const totalValue = assignedActive.reduce(
          (sum, p) => sum + getProjectValue(p),
          0
        );
        const overdueCount = assignedActive.filter((p) => {
          const cfg = stages.find((s) => s.id === p.currentStage);
          return cfg ? p.daysInCurrentStage > cfg.targetSlaDays : false;
        }).length;

        const utilization =
          member.maxActiveProjects > 0
            ? Math.round(
                (assignedActive.length / member.maxActiveProjects) * 100
              )
            : 0;

        let loadLabel: 'Tersedia' | 'Optimal' | 'Overload' = 'Tersedia';
        if (assignedActive.length > member.maxActiveProjects) {
          loadLabel = 'Overload';
        } else if (assignedActive.length >= member.maxActiveProjects) {
          loadLabel = 'Optimal';
        }

        return {
          member,
          assignedActive,
          memberTasks,
          openTasks,
          completedTasks,
          totalValue,
          overdueCount,
          utilization,
          loadLabel,
        };
      });
  }, [team, activeProjects, tasks, stages, divisionFilter]);

  const filteredAllTasks = useMemo(() => {
    return tasks.filter((t) => {
      const assignee = team.find((m) => m.id === t.assigneeId);
      if (
        divisionFilter !== 'all' &&
        assignee &&
        assignee.division !== divisionFilter
      ) {
        return false;
      }
      if (taskStatusFilter === 'aktif' && t.status === 'Selesai') return false;
      if (taskStatusFilter === 'review' && t.status !== 'Menunggu Review')
        return false;
      if (taskStatusFilter === 'selesai' && t.status !== 'Selesai')
        return false;
      return true;
    });
  }, [tasks, team, divisionFilter, taskStatusFilter]);

  const handleStatusChange = (task: TeamTask, nextStatus: TaskStatus) => {
    let nextProgress = task.progress;
    if (nextStatus === 'Selesai') nextProgress = 100;
    else if (nextStatus === 'Belum Mulai') nextProgress = 0;
    else if (nextStatus === 'Sedang Dikerjakan' && task.progress === 0)
      nextProgress = 30;
    else if (nextStatus === 'Menunggu Review' && task.progress < 80)
      nextProgress = 90;

    onUpdateTask({ ...task, status: nextStatus, progress: nextProgress });
  };

  const handleProgressChange = (task: TeamTask, nextProgress: number) => {
    let nextStatus = task.status;
    if (nextProgress >= 100) nextStatus = 'Selesai';
    else if (nextProgress === 0) nextStatus = 'Belum Mulai';
    else if (task.status === 'Belum Mulai' || task.status === 'Selesai')
      nextStatus = 'Sedang Dikerjakan';

    onUpdateTask({ ...task, progress: nextProgress, status: nextStatus });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRole.trim()) return;
    onAddTeamMember({
      id: `tm-${Date.now()}`,
      name: newName.trim(),
      role: newRole.trim(),
      division: newDivision,
      maxActiveProjects: Math.max(1, Number(newMax) || 3),
      phone: newPhone.trim() || '-',
      email: `${newName.trim().toLowerCase().replace(/\s+/g, '.')}@elanordiraya.id`,
    });
    setNewName('');
    setNewRole('');
    setNewPhone('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Hero & Summary Ribbon */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-6 border-b border-[#1a1a1a]/10">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-3">
            Sumber Daya &amp; Penugasan · 7 Divisi Design &amp; Build
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Tim &amp; Tugas
          </h1>
        </div>

        <div className="flex flex-wrap items-end gap-8 sm:gap-12 pb-1">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50 mb-1.5">
              Anggota Tim
            </span>
            <span className="text-xl sm:text-2xl font-light text-[#1a1a1a] font-mono tabular-nums">
              {team.length}{' '}
              <span className="text-xs font-sans text-[#1a1a1a]/50">Orang</span>
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50 mb-1.5">
              Tugas Berjalan
            </span>
            <span className="text-xl sm:text-2xl font-light text-[#1a1a1a] font-mono tabular-nums">
              {taskSummary.ongoing}{' '}
              <span className="text-xs font-sans text-[#1a1a1a]/50">
                / {taskSummary.total}
              </span>
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50 mb-1.5">
              Menunggu Review
            </span>
            <span
              className={`text-xl sm:text-2xl font-light font-mono tabular-nums ${
                taskSummary.review > 0 ? 'text-amber-800' : 'text-[#1a1a1a]'
              }`}
            >
              {taskSummary.review}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50 mb-1.5">
              Tugas Selesai
            </span>
            <span className="text-xl sm:text-2xl font-light text-emerald-800 font-mono tabular-nums">
              {taskSummary.done}
            </span>
          </div>
        </div>
      </section>

      {/* Action Bar: View Switch, Division Filter, WhatsApp Task Button, Add Member */}
      <div className="bg-white/45 border-y border-[#1a1a1a]/12 py-3.5 px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#e8e3dc]/80 rounded-full border border-[#1a1a1a]/10">
            <button
              type="button"
              onClick={() => setSubTab('members')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] rounded-full transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'members'
                  ? 'bg-[#1a1a1a] text-[#f2efeb]'
                  : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Daftar Tim &amp; Tugas</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('tasks')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] rounded-full transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'tasks'
                  ? 'bg-[#1a1a1a] text-[#f2efeb]'
                  : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Semua Tugas ({taskSummary.ongoing} aktif)</span>
            </button>
          </div>

          <select
            aria-label="Filter divisi tim"
            value={divisionFilter}
            onChange={(e) =>
              setDivisionFilter(e.target.value as TeamDivision | 'all')
            }
            className="px-4 py-2 text-xs font-medium bg-white/85 border border-[#1a1a1a]/15 rounded-full text-[#1a1a1a] focus:outline-none focus:border-[#1a1a1a]"
          >
            <option value="all">Semua Divisi ({team.length})</option>
            {DIVISIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {subTab === 'tasks' && (
            <div className="flex items-center gap-1 p-1 bg-[#e8e3dc]/80 rounded-full border border-[#1a1a1a]/10">
              {(
                [
                  ['aktif', 'Aktif'],
                  ['review', 'Perlu Review'],
                  ['selesai', 'Selesai'],
                  ['semua', 'Semua'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTaskStatusFilter(val)}
                  className={`px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] rounded-full transition-colors whitespace-nowrap ${
                    taskStatusFilter === val
                      ? 'bg-[#1a1a1a] text-[#f2efeb]'
                      : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a] bg-white/80 border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Tambah Anggota</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenTaskModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb] bg-emerald-800 hover:bg-emerald-900 rounded-full transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Beri Tugas &amp; Kirim WA</span>
          </button>
        </div>
      </div>

      {/* Inline Add Member Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddMember}
          className="bg-white/75 border border-[#1a1a1a]/15 p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#1a1a1a]/10 pb-3">
            <h3 className="font-serif text-xl font-semibold text-[#1a1a1a]">
              Tambah Anggota Tim Baru
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55 hover:text-[#1a1a1a]"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama Lengkap *"
              className="px-3.5 py-2 text-xs bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
            />
            <input
              type="text"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Jabatan *"
              className="px-3.5 py-2 text-xs bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
            />
            <select
              value={newDivision}
              onChange={(e) => setNewDivision(e.target.value as TeamDivision)}
              className="px-3.5 py-2 text-xs bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
            >
              {DIVISIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="No. WhatsApp (08xx...)"
              className="px-3.5 py-2 text-xs font-mono bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
            />
            <input
              type="number"
              min={1}
              max={15}
              value={newMax}
              onChange={(e) => setNewMax(e.target.value)}
              placeholder="Maks Proyek"
              className="px-3.5 py-2 text-xs font-mono bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      )}

      {/* VIEW 1: PER ANGGOTA TIM (Projects + Task Progress + WhatsApp Dispatch) */}
      {subTab === 'members' ? (
        memberStats.length === 0 ? (
          <div className="bg-white/65 border border-[#1a1a1a]/12 p-12 text-center space-y-4">
            <p className="font-serif text-xl text-[#1a1a1a]">
              {team.length === 0
                ? 'Belum ada anggota tim tersimpan'
                : 'Tidak ada anggota tim di divisi yang dipilih'}
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap"
            >
              Tambah Anggota Tim Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {memberStats.map(
              ({
                member,
                assignedActive,
                memberTasks,
                openTasks,
                totalValue,
                overdueCount,
                utilization,
                loadLabel,
              }) => (
                <div
                  key={member.id}
                  className="bg-white/65 border border-[#1a1a1a]/12 flex flex-col"
                >
                  {/* Member Header */}
                  <div className="p-5 border-b border-[#1a1a1a]/10 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-11 h-11 bg-[#1a1a1a] text-[#f2efeb] flex items-center justify-center text-xs font-mono font-medium tracking-wider shrink-0">
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-serif text-xl font-semibold text-[#1a1a1a] leading-tight truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs text-[#1a1a1a]/65 mt-0.5">
                          {member.role} · {member.division}
                        </p>
                        <p className="text-[11px] font-mono text-[#1a1a1a]/50 mt-0.5">
                          WA: {member.phone}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenTaskModal(member.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-emerald-900 bg-emerald-50/90 hover:bg-emerald-100 border border-emerald-700/30 rounded-full transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>Kirim Tugas WA</span>
                        </button>
                        <button
                          type="button"
                          title={`Hapus anggota tim ${member.name}`}
                          onClick={() =>
                            setPendingDelete({
                              type: 'member',
                              id: member.id,
                              name: member.name,
                              taskCount: memberTasks.length,
                            })
                          }
                          className="p-1.5 text-[#1a1a1a]/40 hover:text-red-700 hover:bg-red-50/80 border border-[#1a1a1a]/15 rounded-full transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span
                        className={`inline-block font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 border tabular-nums ${
                          loadLabel === 'Overload'
                            ? 'border-red-700 text-red-700 bg-red-50/60'
                            : loadLabel === 'Optimal'
                              ? 'border-amber-800 text-amber-900 bg-amber-50/60'
                              : 'border-[#1a1a1a]/30 text-[#1a1a1a]/75'
                        }`}
                      >
                        {assignedActive.length}/{member.maxActiveProjects} proyek ·{' '}
                        {loadLabel} ({utilization}%)
                      </span>
                    </div>
                  </div>

                  {/* Capacity & Active Value Strip */}
                  <div className="px-5 py-2.5 bg-[#f2efeb]/75 border-b border-[#1a1a1a]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-mono text-[11px] tabular-nums text-[#1a1a1a]/65">
                      Nilai proyek aktif:{' '}
                      <strong className="text-[#1a1a1a]">
                        {formatRupiah(totalValue, true)}
                      </strong>
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span className="text-[#1a1a1a]/65">
                        {openTasks.length} tugas berjalan
                      </span>
                      {overdueCount > 0 && (
                        <span className="text-red-700 font-medium">
                          · {overdueCount} lewat SLA
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Member's Specific Tasks & Progress Tracker */}
                  <div className="px-5 py-4 border-b border-[#1a1a1a]/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60">
                        Daftar Tugas &amp; Progres ({memberTasks.length})
                      </h4>
                      <button
                        type="button"
                        onClick={() => onOpenTaskModal(member.id)}
                        className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] hover:text-[#2c3e50] underline underline-offset-4"
                      >
                        + Tambah Tugas
                      </button>
                    </div>

                    {memberTasks.length === 0 ? (
                      <p className="text-xs text-[#1a1a1a]/45 py-1 italic">
                        Belum ada tugas khusus tercatat untuk{' '}
                        {member.name.split(' ')[0]}.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {memberTasks.map((task) => {
                          const linkedPrj = projects.find(
                            (p) => p.id === task.projectId
                          );
                          return (
                            <div
                              key={task.id}
                              className="p-3.5 bg-[#faf8f5] border border-[#1a1a1a]/10 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p
                                    className={`text-xs font-medium leading-snug ${
                                      task.status === 'Selesai'
                                        ? 'line-through text-[#1a1a1a]/40'
                                        : 'text-[#1a1a1a]'
                                    }`}
                                  >
                                    {task.title}
                                  </p>
                                  <p className="text-[11px] text-[#1a1a1a]/55 mt-0.5">
                                    {linkedPrj ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onSelectProject(linkedPrj.id)
                                        }
                                        className="hover:text-[#1a1a1a] hover:underline text-left font-medium"
                                      >
                                        {linkedPrj.projectName}
                                      </button>
                                    ) : (
                                      'Tugas Internal'
                                    )}
                                    {' · '}
                                    <span className="font-mono">
                                      Target {formatDateId(task.dueDate)}
                                    </span>
                                    {task.priority === 'Tinggi' && (
                                      <span className="text-red-700 font-medium">
                                        {' '}
                                        · Prioritas Tinggi
                                      </span>
                                    )}
                                    {task.lastSentWaAt && (
                                      <span className="text-emerald-800">
                                        {' '}
                                        · WA terkirim{' '}
                                        {formatDateId(task.lastSentWaAt)}
                                      </span>
                                    )}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    title="Follow-up tugas ini via WhatsApp"
                                    onClick={() =>
                                      onOpenTaskModal(member.id, task)
                                    }
                                    className="p-1.5 text-emerald-800 hover:bg-emerald-100/80 rounded-full transition-colors"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Hapus tugas"
                                    onClick={() =>
                                      setPendingDelete({
                                        type: 'task',
                                        id: task.id,
                                        title: task.title,
                                        assigneeName: member.name,
                                      })
                                    }
                                    className="p-1.5 text-[#1a1a1a]/35 hover:text-red-700 rounded-full transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Interactive Status + Progress Control */}
                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                <select
                                  aria-label="Status tugas"
                                  value={task.status}
                                  onChange={(e) =>
                                    handleStatusChange(
                                      task,
                                      e.target.value as TaskStatus
                                    )
                                  }
                                  className={`px-2.5 py-1 text-[11px] font-medium bg-white border border-[#1a1a1a]/15 focus:outline-none focus:border-[#1a1a1a] ${
                                    task.status === 'Selesai'
                                      ? 'text-emerald-800'
                                      : task.status === 'Menunggu Review'
                                        ? 'text-amber-800'
                                        : 'text-[#1a1a1a]'
                                  }`}
                                >
                                  {TASK_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>

                                <div className="flex items-center gap-2 flex-1 min-w-[130px]">
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={task.progress}
                                    onChange={(e) =>
                                      handleProgressChange(
                                        task,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="flex-1 accent-[#1a1a1a] h-1.5"
                                  />
                                  <span className="text-[11px] font-mono tabular-nums font-medium text-[#1a1a1a] w-9 text-right">
                                    {task.progress}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Member's Assigned Active Projects */}
                  <div className="px-5 py-4 flex-1">
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60 mb-2.5">
                      Proyek Dipegang sebagai PIC Aktif ({assignedActive.length})
                    </h4>
                    {assignedActive.length === 0 ? (
                      <p className="text-xs text-[#1a1a1a]/45 italic">
                        Tidak ada proyek aktif yang dipegang sebagai PIC utama
                        saat ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#1a1a1a]/10">
                        {assignedActive.map((prj) => {
                          const stageCfg = stages.find(
                            (s) => s.id === prj.currentStage
                          );
                          const isOverdue =
                            stageCfg !== undefined &&
                            prj.daysInCurrentStage > stageCfg.targetSlaDays;

                          return (
                            <div
                              key={prj.id}
                              className="py-2.5 flex items-center justify-between gap-3"
                            >
                              <button
                                type="button"
                                onClick={() => onSelectProject(prj.id)}
                                className="text-left min-w-0 flex-1 group"
                              >
                                <p className="font-serif text-base font-semibold text-[#1a1a1a] truncate group-hover:text-[#2c3e50]">
                                  {prj.projectName}
                                </p>
                                <p className="text-[11px] text-[#1a1a1a]/55 font-mono tabular-nums">
                                  {stageCfg?.shortLabel} ·{' '}
                                  {prj.daysInCurrentStage} hr
                                  {isOverdue ? ' · Lewat SLA' : ''}
                                  {getProjectValue(prj) > 0
                                    ? ` · ${formatRupiah(getProjectValue(prj), true)}`
                                    : prj.currentStage === 'survey' &&
                                        getProjectCommitmentFee(prj) > 0
                                      ? ` · Komitmen ${formatRupiah(getProjectCommitmentFee(prj), true)}`
                                      : ''}
                                </p>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <select
                                  aria-label={`Alihkan PIC ${prj.projectName}`}
                                  value={member.id}
                                  onChange={(e) =>
                                    onReassignPic(prj.id, e.target.value)
                                  }
                                  className="px-2 py-1 text-[11px] bg-white border border-[#1a1a1a]/15 text-[#1a1a1a]/80 max-w-[122px]"
                                >
                                  {team.map((tm) => (
                                    <option key={tm.id} value={tm.id}>
                                      PIC: {tm.name.split(' ')[0]}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => onSelectProject(prj.id)}
                                  aria-label="Buka proyek"
                                  className="p-1 text-[#1a1a1a]/40 hover:text-[#1a1a1a]"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )
      ) : (
        /* VIEW 2: ALL TEAM TASKS EDITORIAL LEDGER TABLE */
        <div className="bg-white/65 border border-[#1a1a1a]/12 overflow-x-auto">
          {filteredAllTasks.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#1a1a1a]/55">
              Tidak ada tugas pada filter ini. Klik &ldquo;Beri Tugas &amp;
              Kirim WA&rdquo; untuk menambahkan penugasan baru.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#1a1a1a] font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55">
                  <th className="py-3.5 pl-6 pr-3 font-medium">Anggota Tim</th>
                  <th className="py-3.5 px-3 font-medium">
                    Tugas &amp; Proyek Terkait
                  </th>
                  <th className="py-3.5 px-3 font-medium">Target Selesai</th>
                  <th className="py-3.5 px-3 font-medium">Status</th>
                  <th className="py-3.5 px-3 w-44 font-medium">Progres</th>
                  <th className="py-3.5 pl-3 pr-6 text-right font-medium">
                    Aksi WA
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1a1a]/10 text-xs">
                {filteredAllTasks.map((task) => {
                  const member = team.find((m) => m.id === task.assigneeId);
                  const linkedPrj = projects.find(
                    (p) => p.id === task.projectId
                  );
                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-white/60 transition-colors"
                    >
                      <td className="py-4 pl-6 pr-3 whitespace-nowrap">
                        <p className="font-serif text-base font-semibold text-[#1a1a1a]">
                          {member?.name ?? '—'}
                        </p>
                        <p className="text-[11px] text-[#1a1a1a]/55">
                          {member?.division}
                        </p>
                      </td>
                      <td className="py-4 px-3 max-w-md">
                        <p className="font-medium text-[#1a1a1a]">
                          {task.title}
                        </p>
                        <p className="text-[11px] text-[#1a1a1a]/55 mt-0.5">
                          {linkedPrj ? linkedPrj.projectName : 'Internal Studio'}
                          {task.priority === 'Tinggi'
                            ? ' · Prioritas Tinggi'
                            : ''}
                        </p>
                      </td>
                      <td className="py-4 px-3 font-mono tabular-nums text-[#1a1a1a]/75 whitespace-nowrap">
                        {formatDateId(task.dueDate)}
                      </td>
                      <td className="py-4 px-3 whitespace-nowrap">
                        <select
                          aria-label="Ubah status tugas"
                          value={task.status}
                          onChange={(e) =>
                            handleStatusChange(
                              task,
                              e.target.value as TaskStatus
                            )
                          }
                          className="px-2.5 py-1 text-xs bg-white border border-[#1a1a1a]/15 text-[#1a1a1a]"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-4 px-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={task.progress}
                            onChange={(e) =>
                              handleProgressChange(task, Number(e.target.value))
                            }
                            className="flex-1 accent-[#1a1a1a]"
                          />
                          <span className="font-mono tabular-nums font-medium text-[#1a1a1a] w-9 text-right">
                            {task.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenTaskModal(task.assigneeId, task)
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-700/30 rounded-full transition-colors"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>Kirim WA</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                type: 'task',
                                id: task.id,
                                title: task.title,
                                assigneeName: member?.name,
                              })
                            }
                            aria-label="Hapus tugas"
                            className="p-1.5 text-[#1a1a1a]/35 hover:text-red-700 rounded-full cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.type === 'member'
            ? 'Hapus Anggota Tim'
            : 'Hapus Tugas Tim'
        }
        question="Apakah Anda yakin untuk menghapus data ini?"
        itemDetail={
          pendingDelete?.type === 'member'
            ? `Anggota tim: ${pendingDelete.name}${
                pendingDelete.taskCount > 0
                  ? ` (beserta ${pendingDelete.taskCount} tugas yang ditugaskan)`
                  : ''
              }`
            : pendingDelete?.type === 'task'
              ? `Tugas: ${pendingDelete.title}${
                  pendingDelete.assigneeName
                    ? ` — PIC: ${pendingDelete.assigneeName}`
                    : ''
                }`
              : undefined
        }
        confirmLabel="Ya, Hapus Data"
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.type === 'member') {
            onDeleteTeamMember(pendingDelete.id);
          } else {
            onDeleteTask(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
