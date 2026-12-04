import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  HardDrive,
  Kanban,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveView,
  Client,
  Project,
  StageConfig,
  StageId,
  TeamMember,
  TeamTask,
} from './types/journey';
import {
  INITIAL_CLIENTS,
  INITIAL_PROJECTS,
  INITIAL_STAGE_CONFIGS,
  INITIAL_TASKS,
  INITIAL_TEAM,
} from './data/initialData';
import { OverviewAnalytics } from './components/OverviewAnalytics';
import { PipelineBoard } from './components/PipelineBoard';
import { ClientsDirectoryView } from './components/ClientsDirectoryView';
import { TeamWorkloadView } from './components/TeamWorkloadView';
import { GoogleDriveView } from './components/GoogleDriveView';
import { ClearTarget, FrameworkSopView } from './components/FrameworkSopView';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { NewProjectModal } from './components/NewProjectModal';
import { WhatsAppTaskModal } from './components/WhatsAppTaskModal';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleDriveAuth';
import {
  getActivePicId,
  getMemberName,
  getProjectCommitmentFee,
  getProjectDealValue,
  getProjectValue,
} from './utils/format';

const STORAGE_KEYS = {
  projects: 'elanor_diraya_projects_v2',
  clients: 'elanor_diraya_clients_v2',
  team: 'elanor_diraya_team_v2',
  tasks: 'elanor_diraya_tasks_v2',
  stages: 'elanor_diraya_stages_v2',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getJakartaTimeLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Jakarta',
    }).format(new Date());
  } catch {
    return 'WIB';
  }
}

const VIEW_LABELS: Record<ActiveView, string> = {
  overview: 'Ringkasan',
  pipeline: 'Journey',
  clients: 'Klien',
  team: 'Tim & Tugas',
  drive: 'Drive',
  framework: 'SOP & Data',
};

export default function App() {
  const [clients, setClients] = useState<Client[]>(() =>
    loadFromStorage(STORAGE_KEYS.clients, INITIAL_CLIENTS)
  );
  const [projects, setProjects] = useState<Project[]>(() =>
    loadFromStorage(STORAGE_KEYS.projects, INITIAL_PROJECTS)
  );
  const [team, setTeam] = useState<TeamMember[]>(() =>
    loadFromStorage(STORAGE_KEYS.team, INITIAL_TEAM)
  );
  const [tasks, setTasks] = useState<TeamTask[]>(() =>
    loadFromStorage(STORAGE_KEYS.tasks, INITIAL_TASKS)
  );
  const [stages, setStages] = useState<StageConfig[]>(() =>
    loadFromStorage(STORAGE_KEYS.stages, INITIAL_STAGE_CONFIGS)
  );

  // Google Drive Auth state (access token kept strictly in memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const [isLoggingInDrive, setIsLoggingInDrive] = useState(false);
  const [driveAuthError, setDriveAuthError] = useState<string | null>(null);
  const [initialDriveFolder, setInitialDriveFolder] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [highlightedStage, setHighlightedStage] = useState<StageId | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [preselectedClientId, setPreselectedClientId] = useState<string | null>(
    null
  );
  const [taskModalState, setTaskModalState] = useState<{
    open: boolean;
    assigneeId?: string;
    projectId?: string;
    stage?: StageId;
    existingTask?: TeamTask | null;
  }>({ open: false });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jktTime, setJktTime] = useState<string>(() => getJakartaTimeLabel());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJktTime(getJakartaTimeLabel());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setDriveAccessToken(token);
      },
      () => {
        setGoogleUser(null);
        setDriveAccessToken(null);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoggingInDrive(true);
    setDriveAuthError(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setDriveAccessToken(result.accessToken);
    } catch (err) {
      setDriveAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan akun Google. Pastikan popup tidak diblokir browser.'
      );
    } finally {
      setIsLoggingInDrive(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setDriveAccessToken(null);
  };

  const handleDriveAuthExpired = useCallback(() => {
    clearAccessToken();
    setDriveAccessToken(null);
    setDriveAuthError(
      'Sesi Google Drive Anda telah berakhir. Silakan masuk kembali dengan akun Google.'
    );
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.clients, JSON.stringify(clients));
    } catch {
      // Ignore storage quota errors
    }
  }, [clients]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
    } catch {
      // Ignore storage quota errors
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.team, JSON.stringify(team));
    } catch {
      // Ignore storage quota errors
    }
  }, [team]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.stages, JSON.stringify(stages));
    } catch {
      // Ignore storage quota errors
    }
  }, [stages]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const nextCodeNumber = useMemo(() => {
    const maxNum = projects.reduce((max, p) => {
      const part = Number(p.code.split('-').pop());
      return Number.isNaN(part) ? max : Math.max(max, part);
    }, 61);
    return maxNum + 1;
  }, [projects]);

  const activeProjectsCount = useMemo(
    () => projects.filter((p) => p.outcome === 'aktif').length,
    [projects]
  );

  const openTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'Selesai').length,
    [tasks]
  );

  const handleUpdateProject = (updated: Project) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
  };

  const handleLinkProjectFolder = (
    projectId: string,
    folderId: string,
    folderName: string,
    folderUrl: string
  ) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              driveFolderId: folderId,
              driveFolderName: folderName,
              driveFolderUrl: folderUrl,
            }
          : p
      )
    );
  };

  const handleMoveProjectStage = (projectId: string, nextStage: StageId) => {
    const today = new Date().toISOString().slice(0, 10);
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId || p.currentStage === nextStage) return p;

        const updatedHistory = p.stageHistory.map((h) =>
          h.stage === p.currentStage && !h.completedAt
            ? {
                ...h,
                completedAt: today,
                daysSpent: Math.max(1, p.daysInCurrentStage),
              }
            : h
        );

        const alreadyHasNext = updatedHistory.some(
          (h) => h.stage === nextStage && !h.completedAt
        );
        if (!alreadyHasNext) {
          updatedHistory.push({ stage: nextStage, enteredAt: today });
        }

        return {
          ...p,
          currentStage: nextStage,
          stageEnteredAt: today,
          daysInCurrentStage: 1,
          stageHistory: updatedHistory,
        };
      })
    );
  };

  const handleCreateProject = (project: Project, newClient?: Client) => {
    if (newClient) {
      setClients((prev) => [newClient, ...prev]);
    }
    setProjects((prev) => [project, ...prev]);
    setIsNewModalOpen(false);
    setPreselectedClientId(null);
    setSelectedProjectId(project.id);
  };

  const handleCreateClient = (client: Client) => {
    setClients((prev) => [client, ...prev]);
  };

  const handleAddProjectForClient = (clientId: string) => {
    setPreselectedClientId(clientId);
    setIsNewModalOpen(true);
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setTasks((prev) =>
      prev.map((t) =>
        t.projectId === projectId ? { ...t, projectId: undefined } : t
      )
    );
    setSelectedProjectId(null);
  };

  const handleDeleteClient = (clientId: string) => {
    const removedProjectIds = new Set(
      projects.filter((p) => p.clientId === clientId).map((p) => p.id)
    );
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    setProjects((prev) => prev.filter((p) => p.clientId !== clientId));
    if (selectedProjectId && removedProjectIds.has(selectedProjectId)) {
      setSelectedProjectId(null);
    }
  };

  const handleAddTeamMember = (member: TeamMember) => {
    setTeam((prev) => [...prev, member]);
  };

  const handleDeleteTeamMember = (memberId: string) => {
    setTeam((prev) => prev.filter((m) => m.id !== memberId));
    setTasks((prev) => prev.filter((t) => t.assigneeId !== memberId));
  };

  const handleClearData = (target: ClearTarget) => {
    if (target === 'all') {
      setProjects([]);
      setClients([]);
      setTeam([]);
      setTasks([]);
      setSelectedProjectId(null);
      setHighlightedStage(null);
      return;
    }
    if (target === 'projects') {
      setProjects([]);
      setSelectedProjectId(null);
      setHighlightedStage(null);
      return;
    }
    if (target === 'clients') {
      setClients([]);
      setProjects([]);
      setSelectedProjectId(null);
      setHighlightedStage(null);
      return;
    }
    if (target === 'team') {
      setTeam([]);
      setTasks([]);
      return;
    }
    if (target === 'tasks') {
      setTasks([]);
    }
  };

  const handleReassignPic = (projectId: string, newPicId: string) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        const st = p.currentStage;
        return {
          ...p,
          stageData: {
            ...p.stageData,
            [st]: {
              ...p.stageData[st],
              picId: newPicId,
            },
          },
        };
      })
    );
  };

  const handleSaveTask = (task: TeamTask) => {
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id);
      if (exists) {
        return prev.map((t) => (t.id === task.id ? task : t));
      }
      return [task, ...prev];
    });
  };

  const handleSaveTasks = (incomingTasks: TeamTask[]) => {
    setTasks((prev) => {
      const incomingMap = new Map(incomingTasks.map((t) => [t.id, t]));
      const updatedExisting = prev.map((t) => incomingMap.get(t.id) ?? t);
      const existingIds = new Set(prev.map((t) => t.id));
      const brandNew = incomingTasks.filter((t) => !existingIds.has(t.id));
      return [...brandNew, ...updatedExisting];
    });
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleUpdateStageSla = (stageId: StageId, targetSlaDays: number) => {
    setStages((prev) =>
      prev.map((s) => (s.id === stageId ? { ...s, targetSlaDays } : s))
    );
  };

  const handleJumpToStage = (stageId: StageId) => {
    setHighlightedStage(stageId);
    setActiveView('pipeline');
  };

  const handleOpenDriveView = (folder?: { id: string; name: string }) => {
    if (folder) {
      setInitialDriveFolder(folder);
    }
    setActiveView('drive');
  };

  const handleResetDemoData = () => {
    setClients(INITIAL_CLIENTS);
    setProjects(INITIAL_PROJECTS);
    setTeam(INITIAL_TEAM);
    setTasks(INITIAL_TASKS);
    setStages(INITIAL_STAGE_CONFIGS);
    setHighlightedStage(null);
    setSelectedProjectId(null);
  };

  const buildBackupPayload = () => ({
    company: 'Elanor Diraya',
    exportedAt: new Date().toISOString(),
    clients,
    projects,
    team,
    tasks,
    stages,
  });

  const handleExportCsv = () => {
    const headers = [
      'Kode',
      'Nama Proyek',
      'Klien',
      'Telepon',
      'Layanan',
      'Lokasi',
      'Luas (m2)',
      'Sumber Lead',
      'Tahap Saat Ini',
      'Status',
      'PIC Aktif',
      'Biaya Komitmen (Rp)',
      'Nilai Proyek RAB/Penawaran (Rp)',
      'Nilai Deal (Rp)',
      'Hari di Tahap',
    ];

    const rows = projects.map((p) => {
      const stageName =
        stages.find((s) => s.id === p.currentStage)?.shortLabel ??
        p.currentStage;
      const pic = getMemberName(team, getActivePicId(p));
      return [
        p.code,
        p.projectName,
        p.clientName,
        p.clientPhone,
        p.category,
        p.location,
        String(p.areaSqm),
        p.leadSource,
        stageName,
        p.outcome,
        pic,
        String(getProjectCommitmentFee(p)),
        String(getProjectValue(p)),
        String(getProjectDealValue(p)),
        String(p.daysInCurrentStage),
      ];
    });

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `elanor-diraya-customer-journey-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const navItems: {
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    meta?: string;
  }[] = [
    { id: 'overview', label: VIEW_LABELS.overview, icon: BarChart3 },
    {
      id: 'pipeline',
      label: VIEW_LABELS.pipeline,
      icon: Kanban,
      meta: `${activeProjectsCount}`,
    },
    {
      id: 'clients',
      label: VIEW_LABELS.clients,
      icon: Briefcase,
      meta: `${clients.length}`,
    },
    {
      id: 'team',
      label: VIEW_LABELS.team,
      icon: Users,
      meta: `${openTasksCount}`,
    },
    {
      id: 'drive',
      label: VIEW_LABELS.drive,
      icon: HardDrive,
      meta: driveAccessToken ? 'Aktif' : undefined,
    },
    { id: 'framework', label: VIEW_LABELS.framework, icon: BookOpen },
  ];

  const handleSelectNav = (id: ActiveView) => {
    setActiveView(id);
    if (id !== 'pipeline') {
      setHighlightedStage(null);
    }
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f2efeb] text-[#1a1a1a] flex flex-col">
      {/* Variation 3 Editorial Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#f2efeb]/95 backdrop-blur-xs border-b border-[#1a1a1a]/10">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-10 lg:px-16 py-4 sm:py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-1.5 -ml-1.5 text-[#1a1a1a]/70 hover:text-[#1a1a1a] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectNav('overview')}
              className="font-serif italic font-semibold text-2xl sm:text-[1.8rem] leading-none tracking-tight text-[#1a1a1a] whitespace-nowrap"
            >
              Elanor Diraya.
            </button>
          </div>

          <nav
            className="hidden lg:flex items-center gap-7 xl:gap-9"
            aria-label="Menu utama"
          >
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectNav(item.id)}
                  className={`inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] font-semibold pb-1 transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'text-[#1a1a1a] opacity-100 border-b-2 border-[#1a1a1a]'
                      : 'text-[#1a1a1a] opacity-50 hover:opacity-90 border-b-2 border-transparent'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.meta && (
                    <span className="font-mono text-[10px] opacity-65 tabular-nums">
                      ({item.meta})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            <span className="hidden xl:inline font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55 tabular-nums whitespace-nowrap">
              {jktTime} / JKT
            </span>
            <button
              onClick={() => {
                setPreselectedClientId(null);
                setIsNewModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-[10px] uppercase tracking-[0.12em] font-semibold text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Proyek Baru</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1a1a1a]/40 lg:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 bg-[#f2efeb] h-full border-r border-[#1a1a1a]/15 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 flex items-center justify-between border-b border-[#1a1a1a]/10">
              <span className="font-serif italic text-2xl font-semibold text-[#1a1a1a]">
                Elanor Diraya.
              </span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 text-[#1a1a1a]/60 hover:text-[#1a1a1a]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-4 py-5 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 text-xs uppercase tracking-[0.14em] font-semibold transition-colors ${
                      active
                        ? 'bg-[#1a1a1a] text-[#f2efeb]'
                        : 'text-[#1a1a1a]/75 hover:bg-[#1a1a1a]/5 hover:text-[#1a1a1a]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.meta && (
                      <span className="font-mono text-[10px] tabular-nums opacity-75">
                        {item.meta}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="px-6 py-4 border-t border-[#1a1a1a]/10 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">
              {jktTime} / JKT
            </div>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto">
        {activeView === 'overview' && (
          <div className="px-5 sm:px-10 lg:px-16 py-8 sm:py-10">
            <OverviewAnalytics
              projects={projects}
              stages={stages}
              team={team}
              onSelectProject={setSelectedProjectId}
              onJumpToStage={handleJumpToStage}
              onOpenNewProject={() => {
                setPreselectedClientId(null);
                setIsNewModalOpen(true);
              }}
            />
          </div>
        )}

        {activeView === 'pipeline' && (
          <div className="px-5 sm:px-10 lg:px-16 py-8 sm:py-10">
            <PipelineBoard
              projects={projects}
              stages={stages}
              team={team}
              tasks={tasks}
              highlightedStage={highlightedStage}
              onClearHighlightedStage={() => setHighlightedStage(null)}
              onSelectProject={setSelectedProjectId}
              onMoveProjectStage={handleMoveProjectStage}
              onOpenNewProject={() => {
                setPreselectedClientId(null);
                setIsNewModalOpen(true);
              }}
            />
          </div>
        )}

        {activeView === 'clients' && (
          <ClientsDirectoryView
            clients={clients}
            projects={projects}
            stages={stages}
            team={team}
            onSelectProject={setSelectedProjectId}
            onAddProjectForClient={handleAddProjectForClient}
            onCreateClient={handleCreateClient}
            onDeleteClient={handleDeleteClient}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activeView === 'team' && (
          <div className="px-5 sm:px-10 lg:px-16 py-8 sm:py-10">
            <TeamWorkloadView
              team={team}
              projects={projects}
              stages={stages}
              tasks={tasks}
              onSelectProject={setSelectedProjectId}
              onAddTeamMember={handleAddTeamMember}
              onDeleteTeamMember={handleDeleteTeamMember}
              onReassignPic={handleReassignPic}
              onOpenTaskModal={(assigneeId, existingTask) =>
                setTaskModalState({
                  open: true,
                  assigneeId,
                  existingTask: existingTask ?? null,
                })
              }
              onUpdateTask={handleSaveTask}
              onDeleteTask={handleDeleteTask}
            />
          </div>
        )}

        {activeView === 'drive' && (
          <div className="px-5 sm:px-10 lg:px-16 py-8 sm:py-10">
            <GoogleDriveView
              user={googleUser}
              accessToken={driveAccessToken}
              isLoggingIn={isLoggingInDrive}
              authError={driveAuthError}
              onLogin={handleGoogleLogin}
              onLogout={handleGoogleLogout}
              onAuthExpired={handleDriveAuthExpired}
              projects={projects}
              initialFolder={initialDriveFolder}
              onClearInitialFolder={() => setInitialDriveFolder(null)}
              onLinkProjectFolder={handleLinkProjectFolder}
              buildBackupPayload={buildBackupPayload}
            />
          </div>
        )}

        {activeView === 'framework' && (
          <div className="px-5 sm:px-10 lg:px-16 py-8 sm:py-10">
            <FrameworkSopView
              stages={stages}
              counts={{
                projects: projects.length,
                clients: clients.length,
                team: team.length,
                tasks: tasks.length,
              }}
              onUpdateStageSla={handleUpdateStageSla}
              onExportCsv={handleExportCsv}
              onClearData={handleClearData}
              onResetDemoData={handleResetDemoData}
            />
          </div>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#1a1a1a]/10 mt-auto">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-10 lg:px-16 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/45">
          <div>© ELANOR DIRAYA ARCHITECTURE &amp; INTERIOR</div>
          <div>D.001 — OPERATIONAL CRM · INTERNAL ACCESS</div>
        </div>
      </footer>

      {/* Project Detail Slide-Over Editor */}
      {selectedProject && (
        <ProjectDetailModal
          project={selectedProject}
          stages={stages}
          team={team}
          projectTasks={tasks.filter((t) => t.projectId === selectedProject.id)}
          driveAccessToken={driveAccessToken}
          onClose={() => setSelectedProjectId(null)}
          onUpdateProject={handleUpdateProject}
          onMoveStage={handleMoveProjectStage}
          onDeleteProject={handleDeleteProject}
          onOpenProjectTaskModal={(projectId, stage, existingTask) =>
            setTaskModalState({
              open: true,
              projectId,
              stage,
              assigneeId: existingTask?.assigneeId,
              existingTask: existingTask ?? null,
            })
          }
          onUpdateTask={handleSaveTask}
          onDeleteTask={handleDeleteTask}
          onOpenDriveView={handleOpenDriveView}
          onDriveAuthExpired={handleDriveAuthExpired}
        />
      )}

      {/* Quick-Add New Project / Client Modal */}
      {isNewModalOpen && (
        <NewProjectModal
          clients={clients}
          team={team}
          nextCodeNumber={nextCodeNumber}
          initialClientId={preselectedClientId}
          onClose={() => {
            setIsNewModalOpen(false);
            setPreselectedClientId(null);
          }}
          onCreateProject={handleCreateProject}
        />
      )}

      {/* WhatsApp Team Task Assignment Modal */}
      {taskModalState.open && (
        <WhatsAppTaskModal
          team={team}
          projects={projects}
          stages={stages}
          initialAssigneeId={taskModalState.assigneeId}
          initialProjectId={taskModalState.projectId}
          initialStage={taskModalState.stage}
          existingTask={taskModalState.existingTask}
          onClose={() => setTaskModalState({ open: false })}
          onSaveTasks={handleSaveTasks}
        />
      )}
    </div>
  );
}
