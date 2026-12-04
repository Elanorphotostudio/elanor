import { Project, RabItem, StageId, TeamMember } from '../types/journey';
import { STAGE_ORDER } from '../data/initialData';

export function formatRupiah(value: number, compact = false): string {
  if (!value || Number.isNaN(value)) return 'Rp 0';
  if (compact) {
    const abs = Math.abs(value);
    if (abs >= 1_000_000_000) {
      const m = value / 1_000_000_000;
      return `Rp ${m.toFixed(m >= 10 ? 1 : 2).replace('.', ',')} M`;
    }
    if (abs >= 1_000_000) {
      const jt = value / 1_000_000;
      return `Rp ${jt.toFixed(jt >= 100 ? 0 : 1).replace('.', ',')} jt`;
    }
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function calculateRabTotal(items: RabItem[]): number {
  return items.reduce((sum, item) => sum + item.volume * item.unitPrice, 0);
}

const PRE_VALUATION_STAGES: StageId[] = ['kontak', 'survey', 'desain'];

export function hasProjectValueStage(stage: StageId): boolean {
  return !PRE_VALUATION_STAGES.includes(stage);
}

export function isProjectDeal(project: Project): boolean {
  if (project.outcome === 'batal') return false;
  return (
    project.stageData.penawaran.quoteStatus === 'Deal' ||
    project.currentStage === 'eksekusi' ||
    project.currentStage === 'pasca' ||
    project.outcome === 'selesai'
  );
}

export function getProjectCommitmentFee(project: Project): number {
  return project.stageData.survey.commitmentFee ?? 0;
}

export function calculateRabGrandTotal(project: Project): number {
  const subtotal = calculateRabTotal(project.stageData.rab.items);
  if (subtotal <= 0) return 0;
  const margin = Math.round(
    subtotal * ((project.stageData.rab.marginPercent || 0) / 100)
  );
  return subtotal + margin;
}

export function getProjectDealValue(project: Project): number {
  if (!isProjectDeal(project)) return 0;
  if (project.stageData.penawaran.finalDealValue > 0) {
    return project.stageData.penawaran.finalDealValue;
  }
  if (project.stageData.penawaran.quotedValue > 0) {
    return project.stageData.penawaran.quotedValue;
  }
  return calculateRabGrandTotal(project);
}

export function getProjectValue(project: Project): number {
  // Kontak Awal, Survey, dan Desain belum memiliki nilai proyek
  if (!hasProjectValueStage(project.currentStage)) {
    return 0;
  }
  if (isProjectDeal(project) && project.stageData.penawaran.finalDealValue > 0) {
    return project.stageData.penawaran.finalDealValue;
  }
  if (project.stageData.penawaran.quotedValue > 0) {
    return project.stageData.penawaran.quotedValue;
  }
  const rabGrand = calculateRabGrandTotal(project);
  if (rabGrand > 0) {
    return rabGrand;
  }
  return 0;
}

export function getActivePicId(project: Project): string {
  return project.stageData[project.currentStage].picId;
}

export function getMemberName(team: TeamMember[], id: string): string {
  return team.find((m) => m.id === id)?.name ?? 'Belum ditentukan';
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getStageIndex(stage: StageId): number {
  return STAGE_ORDER.indexOf(stage);
}

export function hasReachedStage(project: Project, targetStage: StageId): boolean {
  const targetIdx = getStageIndex(targetStage);
  const currentIdx = getStageIndex(project.currentStage);
  if (currentIdx >= targetIdx) return true;
  return project.stageHistory.some((h) => h.stage === targetStage);
}

export function getStageCompletionScore(project: Project, stage: StageId): { done: number; total: number } {
  const d = project.stageData;
  switch (stage) {
    case 'kontak': {
      const checks = [
        Boolean(project.clientName.trim()),
        Boolean(project.location.trim()),
        project.areaSqm > 0,
        Boolean(d.kontak.briefSummary.trim()),
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
    case 'survey': {
      const checks = [
        Boolean(d.survey.scheduledDate),
        d.survey.completed,
        d.survey.measurementDone,
        (d.survey.commitmentFee ?? 0) > 0 || d.survey.surveyFeePaid,
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
    case 'desain': {
      const checks = [
        d.desain.conceptMoodboard,
        d.desain.layout2dApproved,
        d.desain.render3dApproved,
        d.desain.workingDrawingsDone,
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
    case 'rab': {
      const checks = [
        d.rab.items.length > 0,
        d.rab.marginPercent > 0,
        d.rab.rabStatus === 'Review Pimpinan' || d.rab.rabStatus === 'Final',
        d.rab.rabStatus === 'Final',
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
    case 'penawaran': {
      const checks = [
        Boolean(d.penawaran.quoteNumber.trim()),
        d.penawaran.quotedValue > 0,
        d.penawaran.quoteStatus !== 'Draft',
        d.penawaran.quoteStatus === 'Deal',
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
    case 'eksekusi': {
      const checks = [
        Boolean(d.eksekusi.startDate),
        Boolean(d.eksekusi.targetEndDate),
        d.eksekusi.physicalProgress >= 50,
        d.eksekusi.physicalProgress >= 100,
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
    case 'pasca': {
      const checks = [
        Boolean(d.pasca.bastDate),
        d.pasca.satisfactionScore > 0,
        d.pasca.warrantyStatus !== 'Ada Komplain',
      ];
      return { done: checks.filter(Boolean).length, total: checks.length };
    }
  }
}

export function formatPhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return `62${digits}`;
}

export function buildWhatsAppTaskMessage(params: {
  assigneeName: string;
  taskTitle: string;
  description: string;
  dueDate: string;
  priority: string;
  projectName?: string;
  projectLocation?: string;
  stageLabel?: string;
  currentProgress?: number;
  currentStatus?: string;
}): string {
  const lines: string[] = [
    `Halo ${params.assigneeName},`,
    '',
    '*PENUGASAN TIM — ELANOR DIRAYA*',
    `• Tugas: ${params.taskTitle}`,
  ];

  if (params.projectName) {
    lines.push(
      `• Proyek: ${params.projectName}${
        params.projectLocation ? ` (${params.projectLocation})` : ''
      }`
    );
  }
  if (params.stageLabel) {
    lines.push(`• Tahap: ${params.stageLabel}`);
  }
  lines.push(`• Prioritas: ${params.priority}`);
  lines.push(
    `• Target Selesai: ${params.dueDate ? formatDateId(params.dueDate) : 'Segera'}`
  );
  if (params.currentStatus) {
    lines.push(
      `• Status Saat Ini: ${params.currentStatus} (${params.currentProgress ?? 0}%)`
    );
  }
  if (params.description.trim()) {
    lines.push('', '*Instruksi / Detail:*', params.description.trim());
  }
  lines.push(
    '',
    'Mohon konfirmasi penerimaan tugas dan laporkan update progresnya ya. Terima kasih.',
    '— Pimpinan Elanor Diraya'
  );

  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = formatPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

