export type StageId =
  | 'kontak'
  | 'survey'
  | 'desain'
  | 'rab'
  | 'penawaran'
  | 'eksekusi'
  | 'pasca';

export type ProjectCategory =
  | 'Design & Build'
  | 'Konstruksi'
  | 'Interior'
  | 'Renovasi';

export type LeadSource =
  | 'Referral Klien'
  | 'Instagram'
  | 'Website / Google'
  | 'Partner Arsitek'
  | 'Walk-in Studio';

export type TeamDivision =
  | 'Sales & Konsultasi'
  | 'Tim Survey'
  | 'Tim Desain'
  | 'Tim Estimator (RAB)'
  | 'Pimpinan & Negosiasi'
  | 'Tim Eksekusi (PM)'
  | 'After-Sales';

export type RabCategory =
  | 'Persiapan & Bongkaran'
  | 'Struktur & Sipil'
  | 'Arsitektur & Finishing'
  | 'Interior & Custom Furniture'
  | 'MEP & Pencahayaan'
  | 'Lainnya';

export interface RabItem {
  id: string;
  category: RabCategory;
  description: string;
  volume: number;
  unit: 'm²' | 'm¹' | 'ls' | 'unit' | 'titik';
  unitPrice: number;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  division: TeamDivision;
  maxActiveProjects: number;
  phone: string;
  email: string;
}

export interface StageConfig {
  id: StageId;
  order: number;
  shortLabel: string;
  fullTitle: string;
  division: TeamDivision;
  targetSlaDays: number;
  requiredInputs: string[];
  deliverables: string[];
  analysisMetric: string;
}

export interface ActivityNote {
  id: string;
  date: string;
  author: string;
  stage: StageId;
  content: string;
}

export interface StageHistoryEntry {
  stage: StageId;
  enteredAt: string;
  completedAt?: string;
  daysSpent?: number;
}

export interface ProjectStageData {
  kontak: {
    initialBudget?: number;
    briefSummary: string;
    urgency: 'Tinggi' | 'Sedang' | 'Fleksibel';
    contactDate: string;
    picId: string;
  };
  survey: {
    scheduledDate: string;
    completed: boolean;
    siteConditionNotes: string;
    measurementDone: boolean;
    commitmentFee: number;
    surveyFeePaid: boolean;
    picId: string;
  };
  desain: {
    conceptMoodboard: boolean;
    layout2dApproved: boolean;
    render3dApproved: boolean;
    workingDrawingsDone: boolean;
    revisionCount: number;
    designNotes: string;
    picId: string;
  };
  rab: {
    items: RabItem[];
    marginPercent: number;
    rabStatus: 'Belum Mulai' | 'Proses Hitung' | 'Review Pimpinan' | 'Final';
    rabCompletedDate: string;
    picId: string;
  };
  penawaran: {
    quoteNumber: string;
    quotedValue: number;
    finalDealValue: number;
    quoteStatus: 'Draft' | 'Terkirim' | 'Negosiasi' | 'Deal' | 'Batal';
    paymentTerms: string;
    nextFollowUpDate: string;
    negotiationNotes: string;
    picId: string;
  };
  eksekusi: {
    startDate: string;
    targetEndDate: string;
    physicalProgress: number;
    paymentProgress: number;
    currentMilestone: string;
    siteIssues: string;
    picId: string;
  };
  pasca: {
    bastDate: string;
    retentionMonths: number;
    warrantyStatus: 'Aktif - Aman' | 'Ada Komplain' | 'Selesai Retensi';
    complaintNotes: string;
    satisfactionScore: number;
    referralPotential: 'Tinggi' | 'Sedang' | 'Belum Diketahui';
    picId: string;
  };
}

export interface Client {
  id: string;
  name: string;
  company?: string;
  clientType: 'Individu' | 'Korporasi';
  phone: string;
  email: string;
  leadSource: LeadSource;
  notes?: string;
  createdAt: string;
}

export type TaskStatus =
  | 'Belum Mulai'
  | 'Sedang Dikerjakan'
  | 'Menunggu Review'
  | 'Selesai';

export type TaskPriority = 'Tinggi' | 'Sedang' | 'Normal';

export interface TeamTask {
  id: string;
  assigneeId: string;
  projectId?: string;
  stage?: StageId;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number;
  createdAt: string;
  lastSentWaAt?: string;
}

export interface Project {
  id: string;
  code: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  projectName: string;
  category: ProjectCategory;
  location: string;
  areaSqm: number;
  leadSource: LeadSource;
  createdAt: string;
  currentStage: StageId;
  stageEnteredAt: string;
  daysInCurrentStage: number;
  outcome: 'aktif' | 'selesai' | 'batal';
  cancelReason?: string;
  coverImage?: string;
  driveFolderId?: string;
  driveFolderName?: string;
  driveFolderUrl?: string;
  stageData: ProjectStageData;
  stageHistory: StageHistoryEntry[];
  notes: ActivityNote[];
}

export type ActiveView =
  | 'overview'
  | 'pipeline'
  | 'clients'
  | 'team'
  | 'drive'
  | 'framework';
