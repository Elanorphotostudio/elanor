import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  List,
  Search,
  X,
} from 'lucide-react';
import {
  Project,
  ProjectCategory,
  StageConfig,
  StageId,
  TeamMember,
  TeamTask,
} from '../types/journey';
import { STAGE_ORDER } from '../data/initialData';
import {
  formatRupiah,
  getActivePicId,
  getMemberName,
  getProjectCommitmentFee,
  getProjectValue,
  getStageCompletionScore,
  getStageIndex,
} from '../utils/format';

interface PipelineBoardProps {
  projects: Project[];
  stages: StageConfig[];
  team: TeamMember[];
  tasks: TeamTask[];
  highlightedStage: StageId | null;
  onClearHighlightedStage: () => void;
  onSelectProject: (projectId: string) => void;
  onMoveProjectStage: (projectId: string, nextStage: StageId) => void;
  onOpenNewProject: () => void;
}

export const PipelineBoard: React.FC<PipelineBoardProps> = ({
  projects,
  stages,
  team,
  tasks,
  highlightedStage,
  onClearHighlightedStage,
  onSelectProject,
  onMoveProjectStage,
  onOpenNewProject,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProjectCategory | 'all'>(
    'all'
  );
  const [picFilter, setPicFilter] = useState<string>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<
    'aktif' | 'semua' | 'arsip'
  >('aktif');
  const [displayMode, setDisplayMode] = useState<'board' | 'table'>('board');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (outcomeFilter === 'aktif' && p.outcome !== 'aktif') return false;
      if (outcomeFilter === 'arsip' && p.outcome === 'aktif') return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (picFilter !== 'all' && getActivePicId(p) !== picFilter) return false;
      if (highlightedStage && p.currentStage !== highlightedStage) return false;
      if (q) {
        const hay =
          `${p.code} ${p.clientName} ${p.projectName} ${p.location} ${p.leadSource}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    projects,
    searchQuery,
    categoryFilter,
    picFilter,
    outcomeFilter,
    highlightedStage,
  ]);

  const visibleStages = highlightedStage
    ? stages.filter((s) => s.id === highlightedStage)
    : stages;

  const hasFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    picFilter !== 'all' ||
    highlightedStage !== null;

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setPicFilter('all');
    onClearHighlightedStage();
  };

  return (
    <div className="space-y-6">
      {/* Variation 3 Editorial Hero */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#1a1a1a]/10">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-2">
            7 Tahap Perjalanan Konsumen
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Papan Journey
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-8 pb-1">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1">
              Proyek Ditampilkan
            </span>
            <span className="font-mono text-xl font-light text-[#1a1a1a] tabular-nums">
              {String(filteredProjects.length).padStart(2, '0')} Entri
            </span>
          </div>
        </div>
      </section>

      {/* Unified Translucent Filter & Display Toolbar */}
      <div className="bg-white/45 border border-[#1a1a1a]/12 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#1a1a1a]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari klien, proyek, lokasi..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-[#1a1a1a]/15 rounded-full focus:outline-none focus:border-[#1a1a1a] transition-colors"
            />
          </div>

          <select
            aria-label="Filter kategori proyek"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ProjectCategory | 'all')
            }
            className="px-3.5 py-2 text-xs bg-white/80 border border-[#1a1a1a]/20 rounded-full text-[#1a1a1a] focus:outline-none focus:border-[#1a1a1a]"
          >
            <option value="all">Semua Layanan</option>
            <option value="Design & Build">Design &amp; Build</option>
            <option value="Konstruksi">Konstruksi</option>
            <option value="Interior">Interior</option>
            <option value="Renovasi">Renovasi</option>
          </select>

          <select
            aria-label="Filter PIC aktif"
            value={picFilter}
            onChange={(e) => setPicFilter(e.target.value)}
            className="px-3.5 py-2 text-xs bg-white/80 border border-[#1a1a1a]/20 rounded-full text-[#1a1a1a] focus:outline-none focus:border-[#1a1a1a]"
          >
            <option value="all">Semua PIC Tim</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          {highlightedStage && (
            <button
              onClick={onClearHighlightedStage}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                Tahap:{' '}
                {stages.find((s) => s.id === highlightedStage)?.shortLabel}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}

          {hasFilters && !highlightedStage && (
            <button
              onClick={resetFilters}
              className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/60 hover:text-[#1a1a1a] whitespace-nowrap cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 justify-between lg:justify-end">
          {/* Status segmented buttons */}
          <div className="flex items-center gap-1">
            {(
              [
                ['aktif', 'Aktif'],
                ['semua', 'Semua'],
                ['arsip', 'Arsip'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setOutcomeFilter(val)}
                className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outcomeFilter === val
                    ? 'bg-[#1a1a1a] text-[#f2efeb]'
                    : 'text-[#1a1a1a]/65 border border-[#1a1a1a]/20 hover:border-[#1a1a1a]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Board vs Table switch */}
          <div className="flex items-center gap-1 border border-[#1a1a1a]/20 rounded-full p-0.5 bg-white/60">
            <button
              onClick={() => setDisplayMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                displayMode === 'board'
                  ? 'bg-[#1a1a1a] text-[#f2efeb]'
                  : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Papan</span>
            </button>
            <button
              onClick={() => setDisplayMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                displayMode === 'table'
                  ? 'bg-[#1a1a1a] text-[#f2efeb]'
                  : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
              }`}
            >
              <List className="w-3 h-3" />
              <span>Tabel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty Search Result */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white/60 border border-[#1a1a1a]/12 p-14 text-center space-y-3">
          <p className="font-serif text-2xl font-semibold text-[#1a1a1a]">
            Tidak ada proyek yang sesuai dengan filter saat ini
          </p>
          <p className="text-xs text-[#1a1a1a]/55">
            Coba ubah kata kunci pencarian, status proyek, atau tambahkan konsumen baru.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1a1a1a] border border-[#1a1a1a]/30 rounded-full hover:bg-white whitespace-nowrap cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
            <button
              onClick={onOpenNewProject}
              className="px-5 py-2 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full whitespace-nowrap cursor-pointer"
            >
              Catat Konsumen Baru
            </button>
          </div>
        </div>
      ) : displayMode === 'board' ? (
        /* 7-Stage Horizontal Journey Board */
        <div className="overflow-x-auto pipeline-scroll pb-3">
          <div
            className="grid gap-4 min-w-max"
            style={{
              gridTemplateColumns: `repeat(${visibleStages.length}, minmax(290px, 305px))`,
            }}
          >
            {visibleStages.map((stage) => {
              const stageProjects = filteredProjects.filter(
                (p) => p.currentStage === stage.id
              );
              const totalValue = stageProjects.reduce(
                (sum, p) => sum + getProjectValue(p),
                0
              );
              const totalCommitment =
                stage.id === 'survey'
                  ? stageProjects.reduce(
                      (sum, p) => sum + getProjectCommitmentFee(p),
                      0
                    )
                  : 0;

              return (
                <div
                  key={stage.id}
                  className="bg-[#e8e3dc]/65 border border-[#1a1a1a]/12 flex flex-col max-h-[calc(100vh-250px)]"
                >
                  {/* Stage Column Header */}
                  <div className="px-4 py-3.5 border-b-2 border-[#1a1a1a] bg-[#faf8f5]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-[11px] font-mono text-[#1a1a1a]/45 tabular-nums">
                          0{stage.order}
                        </span>
                        <h3 className="font-serif text-lg font-semibold text-[#1a1a1a] truncate">
                          {stage.shortLabel}
                        </h3>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#1a1a1a] shrink-0">
                        {String(stageProjects.length).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[#1a1a1a]/55">
                      <span className="truncate">{stage.division}</span>
                      <span className="font-mono tabular-nums text-[#1a1a1a] shrink-0">
                        {stage.id === 'kontak' || stage.id === 'desain' ? (
                          <span className="font-sans text-[#1a1a1a]/35">—</span>
                        ) : stage.id === 'survey' ? (
                          totalCommitment > 0 ? (
                            `Komitmen ${formatRupiah(totalCommitment, true)}`
                          ) : (
                            <span className="font-sans text-[#1a1a1a]/35">—</span>
                          )
                        ) : totalValue > 0 ? (
                          formatRupiah(totalValue, true)
                        ) : (
                          '—'
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Stage Cards List */}
                  <div className="p-3 space-y-3 overflow-y-auto flex-1">
                    {stageProjects.length === 0 ? (
                      <div className="py-8 px-3 text-center text-xs text-zinc-400">
                        Belum ada proyek di tahap ini
                      </div>
                    ) : (
                      stageProjects.map((project) => {
                        const stageIdx = getStageIndex(project.currentStage);
                        const prevStage =
                          stageIdx > 0 ? STAGE_ORDER[stageIdx - 1] : null;
                        const nextStage =
                          stageIdx < STAGE_ORDER.length - 1
                            ? STAGE_ORDER[stageIdx + 1]
                            : null;
                        const isOverdue =
                          project.outcome === 'aktif' &&
                          project.daysInCurrentStage > stage.targetSlaDays;
                        const activePicId = getActivePicId(project);
                        const picName = getMemberName(team, activePicId);
                        const projectTasks = tasks.filter(
                          (t) => t.projectId === project.id
                        );
                        const extraTeamCount = new Set(
                          projectTasks
                            .map((t) => t.assigneeId)
                            .filter((id) => id && id !== activePicId)
                        ).size;
                        const openProjectTasks = projectTasks.filter(
                          (t) => t.status !== 'Selesai'
                        ).length;
                        const score = getStageCompletionScore(
                          project,
                          project.currentStage
                        );

                        return (
                          <div
                            key={project.id}
                            onClick={() => onSelectProject(project.id)}
                            className="bg-[#faf8f5] border border-[#1a1a1a]/15 hover:border-[#1a1a1a] p-3.5 cursor-pointer transition-colors group"
                          >
                            {/* Quiet unboxed metadata line */}
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#1a1a1a]/50">
                              <span className="truncate">
                                {project.code} · {project.category}
                              </span>
                              {project.outcome === 'batal' ? (
                                <span className="text-red-700 font-medium shrink-0">
                                  Batal
                                </span>
                              ) : project.outcome === 'selesai' ? (
                                <span className="text-emerald-800 font-medium shrink-0">
                                  Selesai
                                </span>
                              ) : null}
                            </div>

                            {/* Primary Title & Client */}
                            <h4 className="font-serif text-[1.1rem] font-semibold text-[#1a1a1a] mt-1.5 leading-snug group-hover:text-[#2c3e50] transition-colors">
                              {project.projectName}
                            </h4>
                            <p className="text-xs text-[#1a1a1a]/60 mt-0.5 truncate">
                              {project.clientName} · {project.location}
                            </p>

                            {/* Financial Value & Checklist Progress */}
                            <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-baseline justify-between gap-2">
                              {project.currentStage === 'kontak' ||
                              project.currentStage === 'desain' ? (
                                <span className="text-xs text-zinc-400">
                                  Belum ada nilai proyek
                                </span>
                              ) : project.currentStage === 'survey' ? (
                                getProjectCommitmentFee(project) > 0 ? (
                                  <span className="text-xs font-mono font-semibold text-zinc-800 tabular-nums">
                                    Komitmen{' '}
                                    {formatRupiah(
                                      getProjectCommitmentFee(project),
                                      true
                                    )}
                                    {project.stageData.survey.surveyFeePaid && (
                                      <span className="font-sans font-normal text-emerald-700 ml-1">
                                        · Lunas
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-xs text-zinc-400">
                                    Biaya komitmen belum diisi
                                  </span>
                                )
                              ) : (
                                <span className="text-sm font-mono font-semibold text-zinc-900 tabular-nums">
                                  {getProjectValue(project) > 0
                                    ? formatRupiah(getProjectValue(project), true)
                                    : '—'}
                                </span>
                              )}
                              <span className="text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
                                {project.areaSqm} m² · Data {score.done}/{score.total}
                              </span>
                            </div>

                            {/* Stage-specific micro insight */}
                            {project.currentStage === 'desain' && (
                              <p className="text-[11px] text-zinc-500 mt-1.5 tabular-nums">
                                Revisi desain ke-{project.stageData.desain.revisionCount}
                              </p>
                            )}
                            {project.currentStage === 'rab' && (
                              <p className="text-[11px] text-zinc-600 mt-1.5">
                                Status RAB: {project.stageData.rab.rabStatus}
                              </p>
                            )}
                            {project.currentStage === 'penawaran' && (
                              <p className="text-[11px] text-zinc-600 mt-1.5">
                                Status Penawaran:{' '}
                                {project.stageData.penawaran.quoteStatus}
                              </p>
                            )}
                            {project.currentStage === 'eksekusi' && (
                              <div className="mt-2">
                                <div className="flex justify-between text-[11px] text-zinc-500 mb-1 tabular-nums">
                                  <span>Fisik {project.stageData.eksekusi.physicalProgress}%</span>
                                  <span>Termin {project.stageData.eksekusi.paymentProgress}%</span>
                                </div>
                                <div className="h-1.5 bg-zinc-100 rounded-sm overflow-hidden">
                                  <div
                                    className="h-full bg-[#1E3A5F]"
                                    style={{
                                      width: `${project.stageData.eksekusi.physicalProgress}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Footer: PIC, SLA duration & quick move buttons */}
                            <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2">
                              <div className="min-w-0 text-[11px]">
                                <p className="text-zinc-700 font-medium truncate">
                                  {picName}
                                  {extraTeamCount > 0 && (
                                    <span className="text-[#1a1a1a] font-normal">
                                      {' '}
                                      +{extraTeamCount} tim
                                    </span>
                                  )}
                                  {openProjectTasks > 0 && (
                                    <span className="text-zinc-500 font-normal">
                                      {' '}
                                      · {openProjectTasks} tugas
                                    </span>
                                  )}
                                </p>
                                <p
                                  className={`font-mono tabular-nums ${
                                    isOverdue
                                      ? 'text-red-600 font-medium'
                                      : 'text-zinc-500'
                                  }`}
                                >
                                  {project.daysInCurrentStage} hr / {stage.targetSlaDays} hr
                                  {isOverdue ? ' · Lewat SLA' : ''}
                                </p>
                              </div>

                              {project.outcome === 'aktif' && (
                                <div
                                  className="flex items-center gap-1 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {prevStage && (
                                    <button
                                      type="button"
                                      title="Kembalikan ke tahap sebelumnya"
                                      onClick={() =>
                                        onMoveProjectStage(project.id, prevStage)
                                      }
                                      className="p-1.5 text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 rounded transition-colors"
                                    >
                                      <ArrowLeft className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {nextStage && (
                                    <button
                                      type="button"
                                      title="Lanjutkan ke tahap berikutnya"
                                      onClick={() =>
                                        onMoveProjectStage(project.id, nextStage)
                                      }
                                      className="p-1.5 text-[#1a1a1a] hover:bg-[#1a1a1a]/10 rounded transition-colors"
                                    >
                                      <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* High-Density Editorial Ledger Table View */
        <div className="bg-white/60 border border-[#1a1a1a]/12 px-5 sm:px-6 py-2 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-[#1a1a1a] font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]">
                <th className="py-3.5 pr-3">Kode &amp; Proyek</th>
                <th className="py-3.5 px-3">Klien &amp; Lokasi</th>
                <th className="py-3.5 px-3">Layanan</th>
                <th className="py-3.5 px-3">Tahap Saat Ini</th>
                <th className="py-3.5 px-3">PIC &amp; Tim</th>
                <th className="py-3.5 px-3 text-right">Luas</th>
                <th className="py-3.5 px-3 text-right">Nilai / Komitmen</th>
                <th className="py-3.5 pl-3 text-right">Durasi SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1a1a]/10">
              {filteredProjects.map((project) => {
                const stageCfg = stages.find(
                  (s) => s.id === project.currentStage
                );
                const isOverdue =
                  project.outcome === 'aktif' &&
                  stageCfg !== undefined &&
                  project.daysInCurrentStage > stageCfg.targetSlaDays;
                const activePicId = getActivePicId(project);
                const picName = getMemberName(team, activePicId);
                const projectTasks = tasks.filter(
                  (t) => t.projectId === project.id
                );
                const extraTeamCount = new Set(
                  projectTasks
                    .map((t) => t.assigneeId)
                    .filter((id) => id && id !== activePicId)
                ).size;

                return (
                  <tr
                    key={project.id}
                    onClick={() => onSelectProject(project.id)}
                    className="hover:bg-zinc-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <p className="font-medium text-zinc-900">
                        {project.projectName}
                      </p>
                      <p className="text-xs text-zinc-500 font-mono">
                        {project.code} · {project.leadSource}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-zinc-800">{project.clientName}</p>
                      <p className="text-xs text-zinc-500">{project.location}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-zinc-700">
                      {project.category}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <span className="font-mono text-zinc-400 mr-1.5">
                        0{stageCfg?.order}
                      </span>
                      <span className="font-medium text-zinc-900">
                        {stageCfg?.shortLabel}
                      </span>
                      {project.outcome !== 'aktif' && (
                        <span
                          className={`ml-1.5 ${
                            project.outcome === 'batal'
                              ? 'text-red-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          · {project.outcome === 'batal' ? 'Batal' : 'Selesai'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-zinc-700">
                      <span>{picName}</span>
                      {extraTeamCount > 0 && (
                        <span className="text-[#1a1a1a]">
                          {' '}
                          +{extraTeamCount} tim
                        </span>
                      )}
                      {projectTasks.length > 0 && (
                        <span className="block text-[11px] text-zinc-400 tabular-nums">
                          {projectTasks.length} tugas
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-zinc-700">
                      {project.areaSqm} m²
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-zinc-900">
                      {project.currentStage === 'kontak' ||
                      project.currentStage === 'desain' ? (
                        <span className="font-sans text-xs font-normal text-zinc-400">
                          —
                        </span>
                      ) : project.currentStage === 'survey' ? (
                        getProjectCommitmentFee(project) > 0 ? (
                          <span className="text-xs text-zinc-700">
                            Komitmen{' '}
                            {formatRupiah(
                              getProjectCommitmentFee(project),
                              true
                            )}
                          </span>
                        ) : (
                          <span className="font-sans text-xs font-normal text-zinc-400">
                            —
                          </span>
                        )
                      ) : getProjectValue(project) > 0 ? (
                        formatRupiah(getProjectValue(project), true)
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums text-xs">
                      <span
                        className={
                          isOverdue
                            ? 'text-red-600 font-semibold'
                            : 'text-zinc-700'
                        }
                      >
                        {project.daysInCurrentStage} hr
                      </span>
                      <span className="text-zinc-400">
                        {' '}
                        / {stageCfg?.targetSlaDays} hr
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
