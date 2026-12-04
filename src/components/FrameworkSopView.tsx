import React, { useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import { StageConfig, StageId } from '../types/journey';
import { ConfirmDialog } from './ConfirmDialog';

export type ClearTarget = 'all' | 'projects' | 'clients' | 'team' | 'tasks';

interface FrameworkSopViewProps {
  stages: StageConfig[];
  counts: {
    projects: number;
    clients: number;
    team: number;
    tasks: number;
  };
  onUpdateStageSla: (stageId: StageId, targetSlaDays: number) => void;
  onExportCsv: () => void;
  onClearData: (target: ClearTarget) => void;
  onResetDemoData: () => void;
}

export const FrameworkSopView: React.FC<FrameworkSopViewProps> = ({
  stages,
  counts,
  onUpdateStageSla,
  onExportCsv,
  onClearData,
  onResetDemoData,
}) => {
  const [confirmAction, setConfirmAction] = useState<
    ClearTarget | 'reset' | null
  >(null);

  return (
    <div className="space-y-10">
      {/* Variation 3 Editorial Hero */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#1a1a1a]/10">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-2">
            Standar Operasional &amp; Pengelolaan Data
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Kerangka &amp; SOP
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 pb-1">
          <button
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] font-semibold text-[#1a1a1a] bg-transparent border border-[#1a1a1a]/35 hover:bg-[#1a1a1a] hover:text-[#f2efeb] rounded-full transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Laporan CSV</span>
          </button>
        </div>
      </section>

      {/* Three Core Design Pillars */}
      <section className="bg-white/65 border border-[#1a1a1a]/12">
        <div className="px-6 py-5 border-b border-[#1a1a1a]/15">
          <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
            Arsitektur Kerangka Sistem — Elanor Diraya
          </h2>
          <p className="text-xs text-[#1a1a1a]/55 mt-1">
            Dirancang khusus untuk alur kerja Design &amp; Build konstruksi dan interior agar enak dilihat pimpinan, enak diisi tim, dan mudah dianalisa.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1a1a1a]/10">
          <div className="p-6">
            <p className="font-mono text-[11px] text-[#1a1a1a]/45">01</p>
            <h3 className="font-serif text-xl font-semibold text-[#1a1a1a] mt-1">
              Enak Dilihat (Fokus Pimpinan)
            </h3>
            <p className="text-xs text-[#1a1a1a]/65 mt-2 leading-relaxed">
              Setiap konsumen tampil sebagai satu perjalanan utuh melintasi 7 tahap. Pendapatan Deal, biaya komitmen, luas m², PIC aktif, dan durasi hari selalu sejajar rapi.
            </p>
          </div>

          <div className="p-6">
            <p className="font-mono text-[11px] text-[#1a1a1a]/45">02</p>
            <h3 className="font-serif text-xl font-semibold text-[#1a1a1a] mt-1">
              Enak Diisi (Input per Divisi)
            </h3>
            <p className="text-xs text-[#1a1a1a]/65 mt-2 leading-relaxed">
              Sales mencatat brief kontak awal, Surveyor mencatat biaya komitmen &amp; hasil ukur, Desainer melacak revisi, Estimator menyusun RAB, dan PM memperbarui progres fisik vs termin.
            </p>
          </div>

          <div className="p-6">
            <p className="font-mono text-[11px] text-[#1a1a1a]/45">03</p>
            <h3 className="font-serif text-xl font-semibold text-[#1a1a1a] mt-1">
              Mudah Dianalisa (SLA &amp; Konversi)
            </h3>
            <p className="text-xs text-[#1a1a1a]/65 mt-2 leading-relaxed">
              Sistem otomatis menghitung konversi penawaran ke Deal, pendapatan riil per klien, proyek melewati target hari (SLA), hingga beban kerja tiap anggota tim.
            </p>
          </div>
        </div>
      </section>

      {/* 7-Stage SOP & Editable SLA Blueprint */}
      <section className="bg-white/65 border border-[#1a1a1a]/12">
        <div className="px-6 py-4 border-b-2 border-[#1a1a1a]">
          <h2 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
            Standar Operasional (SOP) &amp; Target SLA 7 Tahap
          </h2>
          <p className="text-xs text-[#1a1a1a]/55 mt-0.5">
            Ubah target SLA (hari) di bawah untuk langsung menyesuaikan deteksi hambatan (bottleneck) di Ringkasan Eksekutif dan Papan Journey.
          </p>
        </div>

        <div className="divide-y divide-[#1a1a1a]/10">
          {stages.map((stage) => (
            <div
              key={stage.id}
              className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Stage Identity & Editable SLA */}
              <div className="lg:col-span-3 space-y-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/45">
                    Tahap 0{stage.order} · {stage.division}
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-[#1a1a1a] mt-1">
                    {stage.shortLabel}
                  </h3>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/55 mb-1.5">
                    Target SLA Maksimal
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={stage.targetSlaDays}
                      onChange={(e) =>
                        onUpdateStageSla(
                          stage.id,
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                      className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#1a1a1a]/20 focus:outline-none focus:border-[#1a1a1a]"
                    />
                    <span className="text-xs text-[#1a1a1a]/55">hari kerja</span>
                  </div>
                </div>
              </div>

              {/* Required Inputs */}
              <div className="lg:col-span-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60 mb-2">
                  Input Wajib Tim
                </p>
                <ul className="space-y-1.5 text-xs text-[#1a1a1a]/75 leading-relaxed">
                  {stage.requiredInputs.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#1a1a1a]/40 font-mono">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Deliverables */}
              <div className="lg:col-span-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60 mb-2">
                  Syarat Lanjut Tahap
                </p>
                <ul className="space-y-1.5 text-xs text-[#1a1a1a]/75 leading-relaxed">
                  {stage.deliverables.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#1a1a1a] font-mono">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Executive Analysis Focus */}
              <div className="lg:col-span-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60 mb-2">
                  Fokus Analisa Pimpinan
                </p>
                <p className="text-xs text-[#1a1a1a]/75 leading-relaxed bg-[#f2efeb]/80 border border-[#1a1a1a]/12 p-3">
                  {stage.analysisMetric}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Data Management & Delete Options Card */}
      <section className="bg-white/65 border border-[#1a1a1a]/12 divide-y divide-[#1a1a1a]/10">
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              Kelola &amp; Hapus Data Tersimpan
            </h3>
            <p className="text-xs text-[#1a1a1a]/60 mt-1">
              Hapus data contoh satu per satu di tiap menu, kosongkan per kategori di bawah, atau bersihkan seluruh data sekaligus untuk mulai mengisi data asli Elanor Diraya.
            </p>
            <p className="text-xs font-mono tabular-nums text-[#1a1a1a]/75 mt-2">
              Tersimpan: {counts.projects} Proyek · {counts.clients} Klien ·{' '}
              {counts.team} Anggota Tim · {counts.tasks} Tugas Tim
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmAction('all')}
              disabled={
                counts.projects === 0 &&
                counts.clients === 0 &&
                counts.team === 0 &&
                counts.tasks === 0
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-40 rounded-full transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Semua Data</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1a1a1a] border border-[#1a1a1a]/30 hover:bg-[#1a1a1a] hover:text-[#f2efeb] rounded-full transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Muat Data Contoh</span>
            </button>
          </div>
        </div>

        {/* Granular Category Clear Strip */}
        <div className="px-6 py-4 bg-[#f2efeb]/50 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/60">
            Kosongkan per kategori:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['projects', `Proyek (${counts.projects})`, counts.projects],
                ['clients', `Klien (${counts.clients})`, counts.clients],
                ['team', `Tim (${counts.team})`, counts.team],
                ['tasks', `Tugas (${counts.tasks})`, counts.tasks],
              ] as const
            ).map(([target, label, count]) => (
              <button
                key={target}
                type="button"
                disabled={count === 0}
                onClick={() => setConfirmAction(target)}
                className="px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#1a1a1a]/75 bg-white/80 border border-[#1a1a1a]/20 hover:border-red-700 hover:text-red-700 disabled:opacity-40 rounded-full transition-colors whitespace-nowrap cursor-pointer"
              >
                Hapus {label}
              </button>
            ))}
          </div>
        </div>

      </section>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'reset'
            ? 'Muat Data Contoh'
            : 'Konfirmasi Hapus Data'
        }
        question={
          confirmAction === 'reset'
            ? 'Apakah Anda yakin ingin mengembalikan seluruh data ke data simulasi awal Elanor Diraya?'
            : 'Apakah Anda yakin untuk menghapus data ini?'
        }
        itemDetail={
          confirmAction === 'all'
            ? `SEMUA data (${counts.projects} Proyek, ${counts.clients} Klien, ${counts.team} Anggota Tim, dan ${counts.tasks} Tugas) akan dihapus permanen agar aplikasi bersih dari nol.`
            : confirmAction === 'projects'
              ? `Seluruh ${counts.projects} data proyek yang tersimpan akan dihapus permanen.`
              : confirmAction === 'clients'
                ? `Seluruh ${counts.clients} data klien beserta proyek yang terkait akan dihapus permanen.`
                : confirmAction === 'team'
                  ? `Seluruh ${counts.team} anggota tim beserta daftar tugasnya akan dihapus permanen.`
                  : confirmAction === 'tasks'
                    ? `Seluruh ${counts.tasks} tugas tim akan dihapus permanen.`
                    : undefined
        }
        confirmLabel={
          confirmAction === 'reset'
            ? 'Ya, Muat Data Contoh'
            : 'Ya, Hapus Permanen'
        }
        destructive={confirmAction !== 'reset'}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction === 'reset') {
            onResetDemoData();
          } else {
            onClearData(confirmAction);
          }
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
