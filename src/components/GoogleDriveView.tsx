import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ChevronRight,
  Database,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  FolderTree,
  Image as ImageIcon,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Project } from '../types/journey';
import {
  createDriveFolder,
  createProjectFolderBundle,
  DriveAuthExpiredError,
  DriveFileItem,
  FOLDER_MIME_TYPE,
  formatFileSize,
  getFriendlyFileType,
  listDriveFiles,
  PROJECT_SUBFOLDERS,
  renameDriveFile,
  trashDriveFile,
  uploadFileToDrive,
  uploadJsonBackupToDrive,
} from '../services/googleDriveApi';
import { GoogleSignInButton } from './GoogleSignInButton';
import { formatDateId } from '../utils/format';

interface BreadcrumbItem {
  id: string | undefined;
  name: string;
}

interface PendingMutation {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  destructive?: boolean;
  execute: () => Promise<void>;
}

interface GoogleDriveViewProps {
  user: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  authError: string | null;
  onLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onAuthExpired: () => void;
  projects: Project[];
  initialFolder: { id: string; name: string } | null;
  onClearInitialFolder: () => void;
  onLinkProjectFolder: (
    projectId: string,
    folderId: string,
    folderName: string,
    folderUrl: string
  ) => void;
  buildBackupPayload: () => unknown;
}

export const GoogleDriveView: React.FC<GoogleDriveViewProps> = ({
  user,
  accessToken,
  isLoggingIn,
  authError,
  onLogin,
  onLogout,
  onAuthExpired,
  projects,
  initialFolder,
  onClearInitialFolder,
  onLinkProjectFolder,
  buildBackupPayload,
}) => {
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([
    { id: undefined, name: 'My Drive' },
  ]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<
    'semua' | 'folder' | 'gambar' | 'dokumen'
  >('semua');

  // Interactive inline forms
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [showProjectBundlePicker, setShowProjectBundlePicker] = useState(false);
  const [selectedBundleProjectId, setSelectedBundleProjectId] = useState(
    projects[0]?.id ?? ''
  );

  const [renamingFile, setRenamingFile] = useState<DriveFileItem | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Mandatory explicit confirmation dialog for all mutating/destructive Drive calls
  const [pendingMutation, setPendingMutation] =
    useState<PendingMutation | null>(null);
  const [isExecutingMutation, setIsExecutingMutation] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentFolder = breadcrumbs[breadcrumbs.length - 1];

  useEffect(() => {
    if (initialFolder) {
      setBreadcrumbs([
        { id: undefined, name: 'My Drive' },
        { id: initialFolder.id, name: initialFolder.name },
      ]);
      setActiveSearch('');
      setSearchInput('');
      onClearInitialFolder();
    }
  }, [initialFolder, onClearInitialFolder]);

  const loadFiles = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const items = await listDriveFiles(accessToken, {
        folderId: activeSearch ? undefined : currentFolder.id,
        searchQuery: activeSearch || undefined,
      });
      setFiles(items);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        onAuthExpired();
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal memuat file dari Google Drive.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeSearch, currentFolder.id, onAuthExpired]);

  useEffect(() => {
    if (accessToken) {
      loadFiles();
    }
  }, [accessToken, loadFiles]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (typeFilter === 'folder') return f.mimeType === FOLDER_MIME_TYPE;
      if (typeFilter === 'gambar') return f.mimeType.startsWith('image/');
      if (typeFilter === 'dokumen')
        return (
          f.mimeType !== FOLDER_MIME_TYPE && !f.mimeType.startsWith('image/')
        );
      return true;
    });
  }, [files, typeFilter]);

  const linkedProjects = useMemo(
    () => projects.filter((p) => Boolean(p.driveFolderId)),
    [projects]
  );

  const handleOpenFolder = (folder: DriveFileItem) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleJumpBreadcrumb = (index: number) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const runConfirmedMutation = async () => {
    if (!pendingMutation) return;
    setIsExecutingMutation(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await pendingMutation.execute();
      setPendingMutation(null);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setPendingMutation(null);
        onAuthExpired();
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Operasi Google Drive gagal dijalankan.'
        );
        setPendingMutation(null);
      }
    } finally {
      setIsExecutingMutation(false);
      setBusyMessage(null);
    }
  };

  const requestCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed || !accessToken) return;
    setPendingMutation({
      title: 'Konfirmasi Pembuatan Folder di Google Drive',
      description: `Buat folder baru "${trimmed}" di dalam "${currentFolder.name}"?`,
      confirmLabel: 'Buat Folder',
      execute: async () => {
        setBusyMessage(`Membuat folder "${trimmed}"...`);
        await createDriveFolder(accessToken, trimmed, currentFolder.id);
        setNewFolderName('');
        setShowNewFolderInput(false);
        setSuccessMsg(`Folder "${trimmed}" berhasil dibuat di Google Drive.`);
        await loadFiles();
      },
    });
  };

  const requestCreateProjectBundle = (e: React.FormEvent) => {
    e.preventDefault();
    const prj = projects.find((p) => p.id === selectedBundleProjectId);
    if (!prj || !accessToken) return;
    const bundleName = `${prj.code} - ${prj.projectName}`;
    setPendingMutation({
      title: 'Konfirmasi Struktur Folder Proyek di Google Drive',
      description: `Buat folder utama "${bundleName}" beserta 5 sub-folder SOP di dalam "${currentFolder.name}", lalu tautkan ke proyek ini?`,
      details: PROJECT_SUBFOLDERS,
      confirmLabel: 'Buat 6 Folder Proyek',
      execute: async () => {
        setBusyMessage(`Membuat struktur folder proyek "${bundleName}"...`);
        const { rootFolder } = await createProjectFolderBundle(
          accessToken,
          bundleName,
          currentFolder.id
        );
        onLinkProjectFolder(
          prj.id,
          rootFolder.id,
          rootFolder.name,
          rootFolder.webViewLink ||
            `https://drive.google.com/drive/folders/${rootFolder.id}`
        );
        setShowProjectBundlePicker(false);
        setSuccessMsg(
          `Struktur folder "${bundleName}" (5 sub-folder SOP) berhasil dibuat dan ditautkan ke proyek.`
        );
        await loadFiles();
      },
    });
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken) return;

    setPendingMutation({
      title: 'Konfirmasi Unggah File ke Google Drive',
      description: `Unggah file "${file.name}" (${formatFileSize(
        String(file.size)
      )}) ke folder "${currentFolder.name}" di Google Drive Anda?`,
      confirmLabel: 'Unggah File',
      execute: async () => {
        setBusyMessage(`Mengunggah "${file.name}"...`);
        await uploadFileToDrive(accessToken, file, currentFolder.id);
        setSuccessMsg(`File "${file.name}" berhasil diunggah ke Google Drive.`);
        await loadFiles();
      },
    });
  };

  const requestWorkspaceBackup = () => {
    if (!accessToken) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `elanor-diraya-backup-${dateStamp}.json`;
    setPendingMutation({
      title: 'Konfirmasi Cadangkan Data ke Google Drive',
      description: `Simpan file cadangan "${fileName}" berisi seluruh data proyek, klien, tim, tugas, dan SOP Elanor Diraya ke folder "${currentFolder.name}"?`,
      confirmLabel: 'Unggah Cadangan',
      execute: async () => {
        setBusyMessage(`Menyimpan cadangan "${fileName}"...`);
        await uploadJsonBackupToDrive(
          accessToken,
          fileName,
          buildBackupPayload(),
          currentFolder.id
        );
        setSuccessMsg(
          `Cadangan data "${fileName}" berhasil disimpan di Google Drive.`
        );
        await loadFiles();
      },
    });
  };

  const requestRenameFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingFile || !renameDraft.trim() || !accessToken) return;
    const target = renamingFile;
    const nextName = renameDraft.trim();
    if (nextName === target.name) {
      setRenamingFile(null);
      return;
    }

    setPendingMutation({
      title: 'Konfirmasi Ubah Nama di Google Drive',
      description: `Ubah nama "${target.name}" menjadi "${nextName}" di Google Drive Anda?`,
      confirmLabel: 'Simpan Perubahan Nama',
      execute: async () => {
        setBusyMessage(`Mengubah nama "${target.name}"...`);
        await renameDriveFile(accessToken, target.id, nextName);
        setRenamingFile(null);
        setSuccessMsg(`Nama berhasil diubah menjadi "${nextName}".`);
        await loadFiles();
      },
    });
  };

  const requestTrashFile = (file: DriveFileItem) => {
    if (!accessToken) return;
    setPendingMutation({
      title: 'Konfirmasi Hapus File ke Sampah Google Drive',
      description: `Apakah Anda yakin untuk menghapus data ini? "${file.name}" (${getFriendlyFileType(
        file.mimeType
      )}) akan dipindahkan ke Sampah Google Drive.`,
      confirmLabel: 'Ya, Pindahkan ke Sampah',
      destructive: true,
      execute: async () => {
        setBusyMessage(`Memindahkan "${file.name}" ke Sampah...`);
        await trashDriveFile(accessToken, file.id);
        setSuccessMsg(`"${file.name}" dipindahkan ke Sampah Google Drive.`);
        await loadFiles();
      },
    });
  };

  const renderFileIcon = (mimeType: string) => {
    if (mimeType === FOLDER_MIME_TYPE) {
      return <Folder className="w-4 h-4 text-[#1a1a1a] shrink-0" />;
    }
    if (mimeType.startsWith('image/')) {
      return <ImageIcon className="w-4 h-4 text-[#1a1a1a]/55 shrink-0" />;
    }
    if (
      mimeType.includes('spreadsheet') ||
      mimeType.includes('excel') ||
      mimeType.includes('csv')
    ) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-800 shrink-0" />;
    }
    if (mimeType === 'application/pdf' || mimeType.includes('document')) {
      return <FileText className="w-4 h-4 text-[#1a1a1a]/55 shrink-0" />;
    }
    return <File className="w-4 h-4 text-[#1a1a1a]/45 shrink-0" />;
  };

  // Unauthenticated / Token Unavailable State
  if (!accessToken || !user) {
    return (
      <div className="space-y-8">
        <section className="pb-6 border-b border-[#1a1a1a]/10">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-3">
            Arsip &amp; Dokumen Proyek · Google Workspace
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Google Drive
          </h1>
        </section>

        <div className="bg-white/70 border border-[#1a1a1a]/12 p-8 sm:p-12 max-w-3xl">
          <div className="space-y-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#1a1a1a]/50">
              Integrasi Dokumen Proyek · Google Drive
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#1a1a1a]">
              Hubungkan Google Drive Elanor Diraya
            </h2>
            <p className="text-sm text-[#1a1a1a]/70 leading-relaxed">
              Masuk dengan akun Google Anda untuk mengelola berkas proyek
              langsung dari aplikasi ini — mulai dari membuat struktur 5 folder
              SOP otomatis untuk setiap klien, mengunggah gambar kerja &amp;
              RAB, menelusuri dokumen lapangan, hingga mencadangkan data Elanor
              Diraya ke Drive Anda.
            </p>

            <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-[#1a1a1a]/10 text-xs text-[#1a1a1a]/65">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a] font-medium">
                  01. Folder SOP Proyek
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Buat 5 sub-folder standar (Brief, Desain 3D, RAB, Eksekusi,
                  BAST) sekali klik.
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a] font-medium">
                  02. Arsip Gambar &amp; RAB
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Unggah, cari, dan buka file desain, PDF penawaran, serta foto
                  lapangan.
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a] font-medium">
                  03. Backup Terjadwal
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Simpan cadangan JSON seluruh proyek, klien, dan tugas tim ke
                  Drive Anda.
                </p>
              </div>
            </div>

            {authError && (
              <div className="px-4 py-3 text-xs text-red-800 bg-red-50/90 border border-red-200">
                {authError}
              </div>
            )}

            <div className="pt-3 flex items-center gap-4">
              <GoogleSignInButton
                onClick={onLogin}
                disabled={isLoggingIn}
                label={
                  isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'
                }
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Editorial Hero & Connected Account Summary */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#1a1a1a]/10">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1a1a1a]/50 mb-3">
            Arsip &amp; Dokumen Proyek · {user.email}
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-semibold leading-[0.88] tracking-[-0.02em] text-[#1a1a1a]">
            Google Drive
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pb-1 shrink-0">
          <div className="mr-3 text-right hidden sm:block">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/45">
              Akun Terhubung
            </p>
            <p className="text-xs font-medium text-[#1a1a1a] mt-0.5">
              {user.displayName || 'Pengguna Google'}
            </p>
          </div>
          <button
            type="button"
            onClick={requestWorkspaceBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a] bg-white/80 border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Backup Data ke Drive</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/70 hover:text-red-800 hover:border-red-700/40 bg-white/60 border border-[#1a1a1a]/15 rounded-full transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </section>

      {/* Linked Elanor Diraya Project Folders Quick Strip */}
      {linkedProjects.length > 0 && (
        <section className="bg-white/65 border border-[#1a1a1a]/12 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-4 border-b border-[#1a1a1a]/10">
            <h2 className="font-serif text-xl font-semibold text-[#1a1a1a]">
              Folder Proyek Elanor Diraya Tertaut ({linkedProjects.length})
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/50">
              Klik untuk langsung membuka isi folder proyek di bawah
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {linkedProjects.map((prj) => (
              <div
                key={prj.id}
                className="p-3.5 bg-[#faf8f5] border border-[#1a1a1a]/12 flex items-center justify-between gap-3 hover:border-[#1a1a1a] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (prj.driveFolderId) {
                      setActiveSearch('');
                      setSearchInput('');
                      setBreadcrumbs([
                        { id: undefined, name: 'My Drive' },
                        {
                          id: prj.driveFolderId,
                          name: prj.driveFolderName || prj.projectName,
                        },
                      ]);
                    }
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-left flex-1 group"
                >
                  <Folder className="w-4 h-4 text-[#1a1a1a] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-serif text-base font-semibold text-[#1a1a1a] truncate group-hover:text-[#2c3e50]">
                      {prj.driveFolderName || prj.projectName}
                    </p>
                    <p className="text-[11px] font-mono text-[#1a1a1a]/55 truncate">
                      {prj.clientName} · {prj.code}
                    </p>
                  </div>
                </button>
                {prj.driveFolderUrl && (
                  <a
                    href={prj.driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Buka di tab Google Drive"
                    className="p-1.5 text-[#1a1a1a]/45 hover:text-[#1a1a1a] shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Alerts */}
      {errorMsg && (
        <div className="px-4 py-3 text-xs text-red-800 bg-red-50/90 border border-red-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-600 hover:text-red-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {successMsg && (
        <div className="px-4 py-3 text-xs text-emerald-900 bg-emerald-50/90 border border-emerald-700/25 flex items-center justify-between gap-3">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Drive File Explorer Surface */}
      <section className="bg-white/65 border border-[#1a1a1a]/12">
        {/* Explorer Actions Toolbar */}
        <div className="p-4 bg-white/45 border-b border-[#1a1a1a]/12 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <form
              onSubmit={handleSearchSubmit}
              className="relative min-w-[220px] flex-1 max-w-xs"
            >
              <Search className="w-3.5 h-3.5 text-[#1a1a1a]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari file di seluruh Drive (Enter)..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-[#1a1a1a]/15 rounded-full focus:outline-none focus:border-[#1a1a1a]"
              />
            </form>

            {activeSearch && (
              <button
                type="button"
                onClick={() => {
                  setActiveSearch('');
                  setSearchInput('');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#f2efeb] bg-[#1a1a1a] rounded-full"
              >
                <span>Cari: &ldquo;{activeSearch}&rdquo;</span>
                <X className="w-3 h-3" />
              </button>
            )}

            <div className="flex items-center gap-1 p-1 bg-[#e8e3dc]/80 rounded-full border border-[#1a1a1a]/10">
              {(
                [
                  ['semua', 'Semua'],
                  ['folder', 'Folder'],
                  ['dokumen', 'Dokumen'],
                  ['gambar', 'Gambar'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  className={`px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] rounded-full transition-colors whitespace-nowrap ${
                    typeFilter === val
                      ? 'bg-[#1a1a1a] text-[#f2efeb]'
                      : 'text-[#1a1a1a]/65 hover:text-[#1a1a1a]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] bg-white/85 border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah File</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNewFolderInput((prev) => !prev);
                setShowProjectBundlePicker(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a] bg-white/85 border border-[#1a1a1a]/25 hover:border-[#1a1a1a] rounded-full transition-colors whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Folder Baru</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowProjectBundlePicker((prev) => !prev);
                setShowNewFolderInput(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full transition-colors whitespace-nowrap"
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span>Buat Folder Proyek (5 SOP)</span>
            </button>

            <button
              type="button"
              onClick={loadFiles}
              disabled={loading}
              aria-label="Muat ulang daftar file"
              className="p-2 text-[#1a1a1a]/60 hover:text-[#1a1a1a] bg-white/80 border border-[#1a1a1a]/15 rounded-full"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Inline New Folder Form */}
        {showNewFolderInput && (
          <form
            onSubmit={requestCreateFolder}
            className="px-5 py-3.5 bg-[#f2efeb]/80 border-b border-[#1a1a1a]/12 flex flex-wrap items-center gap-2.5"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/70">
              Folder baru di &ldquo;{currentFolder.name}&rdquo;:
            </span>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Contoh: Arsip Vendor Material 2026"
              className="flex-1 min-w-[200px] px-3.5 py-1.5 text-xs bg-white border border-[#1a1a1a]/20 focus:outline-none focus:border-[#1a1a1a]"
            />
            <button
              type="submit"
              className="px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full whitespace-nowrap"
            >
              Lanjut Konfirmasi
            </button>
            <button
              type="button"
              onClick={() => setShowNewFolderInput(false)}
              className="px-2.5 py-1.5 text-xs text-[#1a1a1a]/55 hover:text-[#1a1a1a]"
            >
              Batal
            </button>
          </form>
        )}

        {/* Inline Project 5-SOP Folder Bundle Form */}
        {showProjectBundlePicker && (
          <form
            onSubmit={requestCreateProjectBundle}
            className="px-5 py-4 bg-[#f2efeb]/80 border-b border-[#1a1a1a]/12 space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/70">
                Pilih Proyek untuk Dibuatkan Folder Otomatis (5 Sub-Folder SOP)
                di &ldquo;{currentFolder.name}&rdquo;:
              </span>
              <select
                value={selectedBundleProjectId}
                onChange={(e) => setSelectedBundleProjectId(e.target.value)}
                className="flex-1 min-w-[240px] px-3 py-1.5 text-xs bg-white border border-[#1a1a1a]/20 focus:outline-none focus:border-[#1a1a1a]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.projectName} ({p.clientName})
                    {p.driveFolderId ? ' [Sudah Tertaut]' : ''}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f2efeb] bg-[#1a1a1a] hover:bg-[#2c3e50] rounded-full whitespace-nowrap"
              >
                Lanjut Konfirmasi
              </button>
              <button
                type="button"
                onClick={() => setShowProjectBundlePicker(false)}
                className="px-2.5 py-1.5 text-xs text-[#1a1a1a]/55 hover:text-[#1a1a1a]"
              >
                Batal
              </button>
            </div>
            <p className="text-[11px] font-mono text-[#1a1a1a]/55">
              Sub-folder otomatis: {PROJECT_SUBFOLDERS.join(' · ')}
            </p>
          </form>
        )}

        {/* Breadcrumb Path Bar */}
        <div className="px-5 py-3 border-b border-[#1a1a1a]/10 bg-[#faf8f5] flex items-center gap-1.5 font-mono text-[11px] overflow-x-auto">
          {activeSearch ? (
            <span className="text-[#1a1a1a]/70 font-medium">
              Hasil pencarian di seluruh Google Drive untuk &ldquo;
              {activeSearch}&rdquo;
            </span>
          ) : (
            breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.id ?? 'root'}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight className="w-3.5 h-3.5 text-[#1a1a1a]/35 shrink-0" />
                  )}
                  <button
                    type="button"
                    onClick={() => handleJumpBreadcrumb(idx)}
                    className={`whitespace-nowrap transition-colors ${
                      isLast
                        ? 'font-semibold text-[#1a1a1a]'
                        : 'text-[#1a1a1a]/55 hover:text-[#1a1a1a]'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Files Editorial Ledger Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-9 bg-[#e8e3dc]/70 animate-pulse"
                />
              ))}
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="p-12 text-center">
              <p className="font-serif text-xl text-[#1a1a1a]">
                {activeSearch
                  ? 'Tidak ada file yang cocok dengan kata kunci pencarian'
                  : 'Folder ini masih kosong'}
              </p>
              <p className="text-xs text-[#1a1a1a]/55 mt-1.5">
                Anda dapat mengunggah dokumen proyek, membuat folder baru, atau
                membuat struktur 5 sub-folder SOP proyek.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#1a1a1a] font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/55">
                  <th className="py-3.5 pl-6 pr-3 font-medium">
                    Nama File / Folder
                  </th>
                  <th className="py-3.5 px-3 font-medium">Jenis</th>
                  <th className="py-3.5 px-3 font-medium">Terakhir Diubah</th>
                  <th className="py-3.5 px-3 text-right font-medium">Ukuran</th>
                  <th className="py-3.5 pl-3 pr-6 text-right font-medium">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1a1a]/10 text-xs">
                {filteredFiles.map((file) => {
                  const isFolder = file.mimeType === FOLDER_MIME_TYPE;
                  const isRenaming = renamingFile?.id === file.id;

                  return (
                    <tr
                      key={file.id}
                      className="hover:bg-white/60 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        {isRenaming ? (
                          <form
                            onSubmit={requestRenameFile}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              autoFocus
                              className="px-2.5 py-1 text-xs border border-[#1a1a1a] bg-white w-64"
                            />
                            <button
                              type="submit"
                              className="px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#f2efeb] bg-[#1a1a1a] rounded-full"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingFile(null)}
                              className="text-[11px] text-[#1a1a1a]/55 hover:text-[#1a1a1a]"
                            >
                              Batal
                            </button>
                          </form>
                        ) : isFolder ? (
                          <button
                            type="button"
                            onClick={() => handleOpenFolder(file)}
                            className="inline-flex items-center gap-2.5 font-medium text-[#1a1a1a] hover:text-[#2c3e50] text-left"
                          >
                            {renderFileIcon(file.mimeType)}
                            <span>{file.name}</span>
                          </button>
                        ) : (
                          <a
                            href={
                              file.webViewLink ||
                              `https://drive.google.com/file/d/${file.id}/view`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2.5 font-medium text-[#1a1a1a] hover:text-[#2c3e50]"
                          >
                            {renderFileIcon(file.mimeType)}
                            <span>{file.name}</span>
                          </a>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-[#1a1a1a]/65 whitespace-nowrap">
                        {getFriendlyFileType(file.mimeType)}
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-[#1a1a1a]/55 whitespace-nowrap">
                        {file.modifiedTime
                          ? formatDateId(file.modifiedTime.slice(0, 10))
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#1a1a1a]/65 whitespace-nowrap">
                        {isFolder ? '—' : formatFileSize(file.size)}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka di Google Drive"
                              className="p-1.5 text-[#1a1a1a]/45 hover:text-[#1a1a1a] rounded-full hover:bg-[#1a1a1a]/5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            title="Ubah nama"
                            onClick={() => {
                              setRenamingFile(file);
                              setRenameDraft(file.name);
                            }}
                            className="p-1.5 text-[#1a1a1a]/45 hover:text-[#1a1a1a] rounded-full hover:bg-[#1a1a1a]/5"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Pindahkan ke Sampah"
                            onClick={() => requestTrashFile(file)}
                            className="p-1.5 text-[#1a1a1a]/45 hover:text-red-700 rounded-full hover:bg-red-50"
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
      </section>

      {/* Mandatory Explicit Confirmation Dialog for Mutating / Destructive Drive Actions */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 bg-[#1a1a1a]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !isExecutingMutation && setPendingMutation(null)}
        >
          <div
            className="w-full max-w-md bg-[#faf8f5] border border-[#1a1a1a]/20 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-2xl font-semibold text-[#1a1a1a]">
              {pendingMutation.title}
            </h3>
            <p className="text-sm text-[#1a1a1a]/70 leading-relaxed">
              {pendingMutation.description}
            </p>
            {pendingMutation.details && pendingMutation.details.length > 0 && (
              <ul className="bg-white/80 border border-[#1a1a1a]/12 p-3.5 space-y-1 text-xs text-[#1a1a1a]/80 font-mono">
                {pendingMutation.details.map((d) => (
                  <li key={d}>• {d}</li>
                ))}
              </ul>
            )}
            {busyMessage && (
              <p className="font-mono text-[11px] text-[#2c3e50] font-medium">
                {busyMessage}
              </p>
            )}
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isExecutingMutation}
                onClick={() => setPendingMutation(null)}
                className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#1a1a1a]/70 hover:text-[#1a1a1a] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isExecutingMutation}
                onClick={runConfirmedMutation}
                className={`px-5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb] rounded-full transition-colors disabled:opacity-60 whitespace-nowrap ${
                  pendingMutation.destructive
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#1a1a1a] hover:bg-[#2c3e50]'
                }`}
              >
                {isExecutingMutation
                  ? 'Memproses...'
                  : pendingMutation.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
