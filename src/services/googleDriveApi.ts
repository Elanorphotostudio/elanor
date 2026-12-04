export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
}

export const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

export const PROJECT_SUBFOLDERS = [
  '01. Brief & Survey Lokasi',
  '02. Konsep Desain & 3D',
  '03. RAB & Penawaran (SPH)',
  '04. Eksekusi & Progres Lapangan',
  '05. BAST & Masa Retensi',
];

export class DriveAuthExpiredError extends Error {
  constructor() {
    super('Sesi Google Drive berakhir. Silakan masuk kembali dengan akun Google Anda.');
    this.name = 'DriveAuthExpiredError';
  }
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error?.message) {
        errDetail = data.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(`Permintaan Google Drive gagal: ${errDetail}`);
  }
  return res;
}

export async function listDriveFiles(
  accessToken: string,
  options: {
    folderId?: string;
    searchQuery?: string;
    pageSize?: number;
  } = {}
): Promise<DriveFileItem[]> {
  const { folderId, searchQuery, pageSize = 50 } = options;

  const qParts: string[] = ['trashed = false'];
  if (searchQuery && searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  } else if (folderId) {
    qParts.push(`'${folderId}' in parents`);
  } else {
    qParts.push(`'root' in parents`);
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    pageSize: String(pageSize),
    orderBy: 'folder,modifiedTime desc',
    fields:
      'files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink,parents)',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: name.trim(),
    mimeType: FOLDER_MIME_TYPE,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const params = new URLSearchParams({
    fields: 'id,name,mimeType,modifiedTime,webViewLink,parents',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function createProjectFolderBundle(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<{ rootFolder: DriveFileItem; subfolders: DriveFileItem[] }> {
  const rootFolder = await createDriveFolder(accessToken, folderName, parentId);
  const subfolders: DriveFileItem[] = [];
  for (const sub of PROJECT_SUBFOLDERS) {
    const created = await createDriveFolder(accessToken, sub, rootFolder.id);
    subfolders.push(created);
  }
  return { rootFolder, subfolders };
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File,
  parentId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: file.name,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const params = new URLSearchParams({
    uploadType: 'multipart',
    fields: 'id,name,mimeType,modifiedTime,size,webViewLink,parents',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/upload/drive/v3/files?${params.toString()}`,
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function uploadJsonBackupToDrive(
  accessToken: string,
  fileName: string,
  payload: unknown,
  parentId?: string
): Promise<DriveFileItem> {
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const file = new File([blob], fileName, { type: 'application/json' });
  return uploadFileToDrive(accessToken, file, parentId);
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const params = new URLSearchParams({
    fields: 'id,name,mimeType,modifiedTime,size,webViewLink,parents',
  });
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${params.toString()}`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function trashDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export function formatFileSize(sizeStr?: string): string {
  if (!sizeStr) return '—';
  const bytes = Number(sizeStr);
  if (Number.isNaN(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function getFriendlyFileType(mimeType: string): string {
  if (mimeType === FOLDER_MIME_TYPE) return 'Folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Docs';
  if (mimeType === 'application/vnd.google-apps.spreadsheet')
    return 'Google Sheets';
  if (mimeType === 'application/vnd.google-apps.presentation')
    return 'Google Slides';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.startsWith('image/')) return 'Gambar';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return 'Spreadsheet';
  if (mimeType.includes('json')) return 'JSON Backup';
  return 'Dokumen';
}
