import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ChevronRight,
  Clock,
  TrendingUp,
} from 'lucide-react';
import {
  LeadSource,
  Project,
  ProjectCategory,
  StageConfig,
  StageId,
  TeamMember,
} from '../types/journey';
import {
  formatRupiah,
  getActivePicId,
  getMemberName,
  getProjectCommitmentFee,
  getProjectDealValue,
  getProjectValue,
  hasReachedStage,
  isProjectDeal,
} from '../utils/format';

interface OverviewAnalyticsProps {
  projects: Project[];
  stages: StageConfig[];
  team: TeamMember[];
  onSelectProject: (projectId: string) => void;
  onJumpToStage: (stageId: StageId) => void;
  onOpenNewProject: () => void;
}

export const OverviewAnalytics: React.FC<OverviewAnalyticsProps> = ({
  projects,
  stages,
  team,
  onSelectProject,
  onJumpToStage,
  onOpenNewProject,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const metrics = useMemo(() => {
    const activeProjects = projects.filter((p) => p.outcome === 'aktif');
    const dealProjects = projects.filter((p) => isProjectDeal(p));
    const reachedQuote = projects.filter((p) => hasReachedStage(p, 'penawaran'));
    const conversionRate =
      reachedQuote.length > 0
        ? Math.round((dealProjects.length / reachedQuote.length) * 100)
        : 0;

    const totalActivePipelineValue = activeProjects.reduce(
      (sum, p) => sum + getProjectValue(p),
      0
    );
    const totalDealValue = dealProjects.reduce(
      (sum, p) => sum + getProjectDealValue(p),
      0
    );

    const cycleDaysList = dealProjects
      .map((p) => {
        const preExecStages: StageId[] = [
          'kontak',
          'survey',
          'desain',
          'rab',
          'penawaran',
        ];
        return p.stageHistory
          .filter((h) => preExecStages.includes(h.stage) && h.daysSpent)
          .reduce((acc, h) => acc + (h.daysSpent ?? 0), 0);
      })
      .filter((d) => d > 0);

    const avgLeadToDealDays =
      cycleDaysList.length > 0
        ? Math.round(
            cycleDaysList.reduce((a, b) => a + b, 0) / cycleDaysList.length
          )
        : 0;

    const overdueProjects = activeProjects.filter((p) => {
      const cfg = stages.find((s) => s.id === p.currentStage);
      return cfg ? p.daysInCurrentStage > cfg.targetSlaDays : false;
    });

    const attentionProjects = activeProjects
      .map((p) => {
        const cfg = stages.find((s) => s.id === p.currentStage);
        const isOverdue = cfg ? p.daysInCurrentStage > cfg.targetSlaDays : false;
        const needsRabReview =
          p.currentStage === 'rab' &&
          p.stageData.rab.rabStatus === 'Review Pimpinan';
        const isNegotiating =
          p.currentStage === 'penawaran' &&
          p.stageData.penawaran.quoteStatus === 'Negosiasi';
        const highRevision =
          p.currentStage === 'desain' && p.stageData.desain.revisionCount >= 3;

        let reason = '';
        let severity: 'critical' | 'warning' = 'warning';

        if (isOverdue) {
          reason = `Melewati SLA (${p.daysInCurrentStage} hr / target ${cfg?.targetSlaDays} hr)`;
          severity = 'critical';
        } else if (needsRabReview) {
          reason = 'Menunggu review & approval margin RAB Pimpinan';
          severity = 'warning';
        } else if (isNegotiating) {
          reason = 'Tahap negosiasi penawaran — butuh follow-up final';
          severity = 'warning';
        } else if (highRevision) {
          reason = `Revisi desain ke-${p.stageData.desain.revisionCount} — perlu penguncian ruang lingkup`;
          severity = 'warning';
        }

        return reason ? { project: p, reason, severity } : null;
      })
      .filter(
        (
          item
        ): item is {
          project: Project;
          reason: string;
          severity: 'critical' | 'warning';
        } => item !== null
      );

    return {
      activeCount: activeProjects.length,
      dealCount: dealProjects.length,
      totalActivePipelineValue,
      totalDealValue,
      conversionRate,
      reachedQuoteCount: reachedQuote.length,
      avgLeadToDealDays,
      overdueCount: overdueProjects.length,
      attentionProjects,
    };
  }, [projects, stages]);

  const funnelData = useMemo(() => {
    const totalProjects = projects.length || 1;
    return stages.map((stage) => {
      const currentlyInStage = projects.filter(
        (p) => p.outcome !== 'batal' && p.currentStage === stage.id
      );
      const reachedStage = projects.filter((p) => hasReachedStage(p, stage.id));
      const stageValue = currentlyInStage.reduce(
        (sum, p) => sum + getProjectValue(p),
        0
      );
      const stageCommitment =
        stage.id === 'survey'
          ? currentlyInStage.reduce(
              (sum, p) => sum + getProjectCommitmentFee(p),
              0
            )
          : 0;

      const durations = projects
        .flatMap((p) => {
          const hist = p.stageHistory
            .filter((h) => h.stage === stage.id && h.daysSpent !== undefined)
            .map((h) => h.daysSpent as number);
          if (p.currentStage === stage.id && p.outcome === 'aktif') {
            hist.push(p.daysInCurrentStage);
          }
          return hist;
        })
        .filter((d) => d > 0);

      const avgDays =
        durations.length > 0
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : 0;

      const overdueInStage = currentlyInStage.filter(
        (p) => p.outcome === 'aktif' && p.daysInCurrentStage > stage.targetSlaDays
      ).length;

      return {
        stage,
        activeCount: currentlyInStage.length,
        reachedCount: reachedStage.length,
        reachPercent: Math.round((reachedStage.length / totalProjects) * 100),
        stageValue,
        stageCommitment,
        avgDays,
        overdueInStage,
      };
    });
  }, [projects, stages]);

  const leadSourceStats = useMemo(() => {
    const sources: LeadSource[] = [
      'Referral Klien',
      'Instagram',
      'Website / Google',
      'Partner Arsitek',
      'Walk-in Studio',
    ];
    return sources
      .map((source) => {
        const list = projects.filter((p) => p.leadSource === source);
        const deals = list.filter((p) => isProjectDeal(p));
        const totalValue = deals.reduce(
          (sum, p) => sum + getProjectDealValue(p),
          0
        );
        return {
          source,
          count: list.length,
          deals: deals.length,
          winRate: list.length > 0 ? Math.round((deals.length / list.length) * 100) : 0,
          totalValue,
        };
      })
      .filter((s) => s.count > 0)
      .sort((a, b) => b.totalValue - a.totalValue);
  }, [projects]);

  const categoryStats = useMemo(() => {
    const categories: ProjectCategory[] = [
      'Design & Build',
      'Interior',
      'Konstruksi',
      'Renovasi',
    ];
    const grandTotal =
      projects
        .filter((p) => p.outcome !== 'batal')
        .reduce((s, p) => s + getProjectValue(p), 0) || 1;

    return categories
      .map((cat) => {
        const list = projects.filter(
          (p) => p.category === cat && p.outcome !== 'batal'
        );
        const totalValue = list.reduce((s, p) => s + getProjectValue(p), 0);
        const avgArea =
          list.length > 0
            ? Math.round(list.reduce((s, p) => s + p.areaSqm, 0) / list.length)
            : 0;
        return {
          category: cat,
          count: list.length,
          totalValue,
          sharePercent: Math.round((totalValue / grandTotal) * 100),
          avgArea,
        };
      })
      .filter((c) => c.count > 0)
      .sort((a, b) => b.totalValue - a.totalValue);
  }, [projects]);

  const featuredProjects = useMemo(
    () => projects.filter((p) => Boolean(p.coverImage)).slice(0, 3),
    [projects]
  );

  if (projects.length === 0) {
    return (
      <div className="py-20 text-center border-y border-[#1a1a1a]/15 space-y-4">
        <h1 className="font-serif text-4xl font-semibold text-[#1a1a1a]">
          Belum ada data konsumen tercatat
        </h1>
        <p className="text-sm text-[#1a1a1a]/60 max-w-md mx-auto">
          Mulai catat calon konsumen pertama Elanor Diraya untuk memantau
          perjalanan proyek dari kontak awal hingga pasca eksekusi.
        </p>
        <button
          onClick={onOpenNewProject}
          className="mt-2 px-6 py-2.5 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors cursor-pointer"
        >
          Catat Konsumen Pertama
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Variation 3 Editorial Hero & Summary Ribbon */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#1a1a1a]/10">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-2">
            Ikhtisar Operasional &amp; Konversi
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Ringkasan Eksekutif
          </h1>
        </div>

        <div className="flex flex-wrap items-end gap-8 sm:gap-10 pb-1">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1">
              Total Kontrak Deal
            </span>
            <span className="font-mono text-xl font-semibold text-[#1a1a1a] tabular-nums">
              {formatRupiah(metrics.totalDealValue, true)}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1">
              Win Rate
            </span>
            <span className="font-mono text-xl font-light text-[#1a1a1a] tabular-nums">
              {metrics.conversionRate}%
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50 mb-1">
              Lewat SLA
            </span>
            <span
              className={`font-mono text-xl font-semibold tabular-nums ${
                metrics.overdueCount > 0 ? 'text-red-700' : 'text-emerald-800'
              }`}
            >
              {metrics.overdueCount} Proyek
            </span>
          </div>
        </div>
      </section>

      {/* Executive KPI Strip — warm paper with editorial hairline dividers */}
      <section aria-label="Ringkasan Kinerja Utama">
        <div className="bg-white/65 border border-[#1a1a1a]/12 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#1a1a1a]/10">
          <div className="p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">
              Nilai Pipeline Aktif
            </p>
            <p className="mt-2.5 text-2xl font-semibold text-[#1a1a1a] font-mono tabular-nums tracking-tight">
              {formatRupiah(metrics.totalActivePipelineValue, true)}
            </p>
            <p className="mt-1.5 text-xs text-[#1a1a1a]/55 tabular-nums">
              {metrics.activeCount} proyek sedang berjalan
            </p>
          </div>

          <div className="p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">
              Total Kontrak Deal
            </p>
            <p className="mt-2.5 text-2xl font-semibold text-[#1a1a1a] font-mono tabular-nums tracking-tight">
              {formatRupiah(metrics.totalDealValue, true)}
            </p>
            <p className="mt-1.5 text-xs text-[#1a1a1a]/55 tabular-nums">
              {metrics.dealCount} proyek tahap eksekusi &amp; pasca
            </p>
          </div>

          <div className="p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">
              Konversi Penawaran
            </p>
            <p className="mt-2.5 text-2xl font-semibold text-[#1a1a1a] font-mono tabular-nums tracking-tight">
              {metrics.conversionRate}%
            </p>
            <p className="mt-1.5 text-xs text-[#1a1a1a]/55 tabular-nums">
              {metrics.dealCount} deal dari {metrics.reachedQuoteCount} penawaran
            </p>
          </div>

          <div className="p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">
              Siklus Kontak ke Deal
            </p>
            <p className="mt-2.5 text-2xl font-semibold text-[#1a1a1a] font-mono tabular-nums tracking-tight">
              {metrics.avgLeadToDealDays}{' '}
              <span className="text-xs font-sans font-normal text-[#1a1a1a]/55">
                hari
              </span>
            </p>
            <p className="mt-1.5 text-xs text-[#1a1a1a]/55">
              Kontak awal hingga tanda tangan SPK
            </p>
          </div>

          <div className="p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">
              Melewati Target SLA
            </p>
            <p
              className={`mt-2.5 text-2xl font-semibold font-mono tabular-nums tracking-tight ${
                metrics.overdueCount > 0 ? 'text-red-700' : 'text-emerald-800'
              }`}
            >
              {metrics.overdueCount}{' '}
              <span className="text-xs font-sans font-normal text-[#1a1a1a]/55">
                proyek
              </span>
            </p>
            <p className="mt-1.5 text-xs text-[#1a1a1a]/55">
              {metrics.overdueCount > 0
                ? 'Perlu evaluasi hambatan tim'
                : 'Semua tahap sesuai target SLA'}
            </p>
          </div>
        </div>
      </section>

      {/* Primary Visual Anchor: 7-Stage Customer Journey Funnel Ledger */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1a1a1a]">
              Corong Perjalanan Konsumen (7 Tahap)
            </h2>
            <p className="text-xs text-[#1a1a1a]/55 mt-1">
              Klik tahap mana pun untuk membuka proyek pada tahap tersebut di Papan Journey.
            </p>
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55 flex items-center gap-1.5 shrink-0">
            <TrendingUp className="w-3.5 h-3.5 text-[#1a1a1a]" />
            <span>Volume · Nilai Rp · Durasi SLA</span>
          </div>
        </div>

        <div className="overflow-x-auto bg-white/55 border border-[#1a1a1a]/12 px-5 sm:px-6 py-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-[#1a1a1a] font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]">
                <th className="py-3.5 pr-4">Tahap &amp; Divisi PIC</th>
                <th className="py-3.5 px-4 w-56">Sebaran Historis</th>
                <th className="py-3.5 px-4 text-right">Aktif</th>
                <th className="py-3.5 px-4 text-right">Nilai Tahap Aktif</th>
                <th className="py-3.5 px-4 text-right">Rata-rata / SLA</th>
                <th className="py-3.5 pl-4 text-right">Status Alur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1a1a]/10 text-sm">
              {funnelData.map(
                ({
                  stage,
                  activeCount,
                  reachedCount,
                  reachPercent,
                  stageValue,
                  stageCommitment,
                  avgDays,
                  overdueInStage,
                }) => {
                  const slaExceededAvg =
                    avgDays > 0 && avgDays > stage.targetSlaDays;
                  return (
                    <tr
                      key={stage.id}
                      onClick={() => onJumpToStage(stage.id)}
                      className="hover:bg-white/75 cursor-pointer transition-colors group"
                    >
                      <td className="py-4 pr-4">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono text-[11px] text-[#1a1a1a]/45 tabular-nums">
                            0{stage.order}
                          </span>
                          <span className="font-serif text-lg font-semibold text-[#1a1a1a] group-hover:text-[#2c3e50] transition-colors">
                            {stage.shortLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#1a1a1a]/55 pl-7 mt-0.5">
                          {stage.division}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-1.5 bg-[#1a1a1a]/10 overflow-hidden">
                            <div
                              className="h-full bg-[#1a1a1a] transition-all duration-300"
                              style={{ width: `${Math.max(reachPercent, 6)}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-[#1a1a1a]/70 w-16 text-right">
                            {reachedCount} ({reachPercent}%)
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums font-medium text-[#1a1a1a]">
                        {String(activeCount).padStart(2, '0')} proyek
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#1a1a1a]">
                        {stage.id === 'survey' && stageCommitment > 0 ? (
                          <span className="text-xs text-[#1a1a1a]/70">
                            Komitmen {formatRupiah(stageCommitment, true)}
                          </span>
                        ) : stageValue > 0 ? (
                          formatRupiah(stageValue, true)
                        ) : (
                          <span className="text-[#1a1a1a]/30">—</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-xs">
                        <span
                          className={
                            slaExceededAvg
                              ? 'text-amber-800 font-semibold'
                              : 'text-[#1a1a1a]'
                          }
                        >
                          {avgDays > 0 ? `${avgDays} hr` : '—'}
                        </span>
                        <span className="text-[#1a1a1a]/40">
                          {' '}
                          / {stage.targetSlaDays} hr
                        </span>
                      </td>
                      <td className="py-4 pl-4 text-right text-xs">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {overdueInStage > 0 ? (
                            <span className="font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 border border-red-700 text-red-700">
                              {overdueInStage} lewat SLA
                            </span>
                          ) : activeCount > 0 ? (
                            <span className="font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 border border-[#1a1a1a]/30 text-[#1a1a1a]/75">
                              Sesuai jadwal
                            </span>
                          ) : (
                            <span className="text-[#1a1a1a]/35">Kosong</span>
                          )}
                          <ChevronRight className="w-3.5 h-3.5 text-[#1a1a1a]/40 group-hover:text-[#1a1a1a]" />
                        </div>
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Column Split: Director Attention Queue & Visual Project Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Attention List */}
        <section className="lg:col-span-5 bg-white/65 border border-[#1a1a1a]/12 flex flex-col">
          <div className="px-6 py-4 border-b border-[#1a1a1a]/15 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
                Daftar Perhatian Pimpinan
              </h2>
              <p className="text-xs text-[#1a1a1a]/55 mt-0.5">
                Proyek butuh keputusan, approval RAB, atau melewati SLA
              </p>
            </div>
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          </div>

          <div className="divide-y divide-[#1a1a1a]/10 flex-1">
            {metrics.attentionProjects.length === 0 ? (
              <div className="p-6 text-sm text-[#1a1a1a]/60">
                Tidak ada hambatan kritis saat ini. Semua tahap proyek berjalan sesuai target SLA.
              </div>
            ) : (
              metrics.attentionProjects.map(({ project, reason, severity }) => {
                const stageCfg = stages.find((s) => s.id === project.currentStage);
                const picName = getMemberName(team, getActivePicId(project));
                return (
                  <button
                    key={project.id}
                    onClick={() => onSelectProject(project.id)}
                    className="w-full text-left px-6 py-4 hover:bg-white/80 transition-colors flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#1a1a1a]/50">
                        <span>{project.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{stageCfg?.shortLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{picName}</span>
                      </div>
                      <p className="font-serif text-lg font-semibold text-[#1a1a1a] mt-1 truncate">
                        {project.projectName}
                      </p>
                      <p
                        className={`text-xs mt-1 flex items-center gap-1.5 ${
                          severity === 'critical'
                            ? 'text-red-700 font-medium'
                            : 'text-amber-800 font-medium'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{reason}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono tabular-nums font-medium text-[#1a1a1a]">
                        {getProjectValue(project) > 0 ? (
                          formatRupiah(getProjectValue(project), true)
                        ) : project.currentStage === 'survey' &&
                          getProjectCommitmentFee(project) > 0 ? (
                          <span className="text-[#1a1a1a]/70">
                            Komitmen{' '}
                            {formatRupiah(
                              getProjectCommitmentFee(project),
                              true
                            )}
                          </span>
                        ) : (
                          <span className="font-sans font-normal text-[#1a1a1a]/40">
                            Belum ada nilai
                          </span>
                        )}
                      </p>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] mt-2 font-semibold">
                        Tinjau <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Visual Showcase of Featured Active Design & Build Projects */}
        <section className="lg:col-span-7 bg-white/65 border border-[#1a1a1a]/12 flex flex-col">
          <div className="px-6 py-4 border-b border-[#1a1a1a]/15 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
                Sorotan Proyek Utama Berjalan
              </h2>
              <p className="text-xs text-[#1a1a1a]/55 mt-0.5">
                Portofolio aktif bernilai tinggi pada tahap RAB, Penawaran, dan Eksekusi
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55 tabular-nums">
              {featuredProjects.length} proyek utama
            </span>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-5 flex-1">
            {featuredProjects.map((project) => {
              const stageCfg = stages.find((s) => s.id === project.currentStage);
              const picName = getMemberName(team, getActivePicId(project));
              const imgFailed = failedImages[project.id];

              return (
                <button
                  key={project.id}
                  onClick={() => onSelectProject(project.id)}
                  className="text-left group flex flex-col border border-[#1a1a1a]/15 overflow-hidden hover:border-[#1a1a1a] transition-colors bg-[#faf8f5] cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#e8e3dc] overflow-hidden relative">
                    {project.coverImage && !imgFailed ? (
                      <img
                        src={project.coverImage}
                        alt={project.projectName}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [project.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[#e8e3dc] text-[#1a1a1a]/40 p-4 text-center">
                        <Building2 className="w-6 h-6 mb-1.5" />
                        <span className="text-xs text-[#1a1a1a]/55">
                          {project.category}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/55">
                        {project.category} · {stageCfg?.shortLabel}
                      </p>
                      <h3 className="font-serif text-lg leading-snug font-semibold text-[#1a1a1a] mt-1 line-clamp-2 group-hover:text-[#2c3e50] transition-colors">
                        {project.projectName}
                      </h3>
                      <p className="text-xs text-[#1a1a1a]/55 mt-1 truncate">
                        {project.location} · {project.areaSqm} m²
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#1a1a1a]/10">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-mono font-semibold text-[#1a1a1a] tabular-nums">
                          {formatRupiah(getProjectValue(project), true)}
                        </span>
                        <span className="text-xs text-[#1a1a1a]/55 truncate">
                          {picName.split(' ')[0]}
                        </span>
                      </div>
                      {project.currentStage === 'eksekusi' && (
                        <div className="mt-2">
                          <div className="flex justify-between text-[11px] text-[#1a1a1a]/55 mb-1 tabular-nums">
                            <span>Progres Fisik</span>
                            <span className="font-mono font-medium text-[#1a1a1a]">
                              {project.stageData.eksekusi.physicalProgress}%
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#1a1a1a]/10 overflow-hidden">
                            <div
                              className="h-full bg-[#1a1a1a]"
                              style={{
                                width: `${project.stageData.eksekusi.physicalProgress}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Analysis Split: Lead Source ROI & Project Category Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white/65 border border-[#1a1a1a]/12">
          <div className="px-6 py-4 border-b border-[#1a1a1a]/15">
            <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              Analisa Sumber Konsumen
            </h2>
            <p className="text-xs text-[#1a1a1a]/55 mt-0.5">
              Mengukur saluran akuisisi dengan kontribusi nilai Deal dan konversi tertinggi
            </p>
          </div>
          <div className="overflow-x-auto px-6 py-2">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-[#1a1a1a] font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]">
                  <th className="py-3 pr-3">Sumber Lead</th>
                  <th className="py-3 px-3 text-right">Lead</th>
                  <th className="py-3 px-3 text-right">Deal</th>
                  <th className="py-3 px-3 text-right">Win Rate</th>
                  <th className="py-3 pl-3 text-right">Nilai Deal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1a1a]/10">
                {leadSourceStats.map((row) => (
                  <tr key={row.source} className="hover:bg-white/70">
                    <td className="py-3.5 pr-3 font-medium text-[#1a1a1a]">
                      {row.source}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#1a1a1a]/75">
                      {row.count}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#1a1a1a]/75">
                      {row.deals}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#1a1a1a]">
                      {row.winRate}%
                    </td>
                    <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-[#1a1a1a]">
                      {row.totalValue > 0
                        ? formatRupiah(row.totalValue, true)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white/65 border border-[#1a1a1a]/12">
          <div className="px-6 py-4 border-b border-[#1a1a1a]/15">
            <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              Komposisi Layanan Proyek
            </h2>
            <p className="text-xs text-[#1a1a1a]/55 mt-0.5">
              Distribusi nilai aktif berdasarkan jenis pekerjaan Elanor Diraya
            </p>
          </div>
          <div className="p-6 space-y-5">
            {categoryStats.map((cat) => (
              <div key={cat.category}>
                <div className="flex items-baseline justify-between text-sm mb-1.5">
                  <div>
                    <span className="font-serif text-lg font-semibold text-[#1a1a1a]">
                      {cat.category}
                    </span>
                    <span className="text-xs text-[#1a1a1a]/55 ml-2">
                      {cat.count} proyek · rata-rata {cat.avgArea} m²
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-xs text-[#1a1a1a]/75">
                    <span className="font-semibold text-[#1a1a1a]">
                      {formatRupiah(cat.totalValue, true)}
                    </span>{' '}
                    ({cat.sharePercent}%)
                  </div>
                </div>
                <div className="h-1.5 bg-[#1a1a1a]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#1a1a1a]"
                    style={{ width: `${Math.max(cat.sharePercent, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
