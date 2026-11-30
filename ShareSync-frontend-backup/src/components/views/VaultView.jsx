import React, { useState, useMemo, useEffect } from 'react';
import {
  Upload, FolderPlus, Search, Grid, List, MoreHorizontal,
  File, FileText, Image, Film, Music, Archive, Code,
  Link2, Download, Star, Eye, ChevronRight, ChevronDown, Folder
} from 'lucide-react';
import { getProjectVault, createFolder, uploadVaultFile, renameVaultFile, moveVaultFile, deleteVaultFile } from '../../api/vault';
// openshare-vault-private-links-v1
import { openVaultFile, useVaultThumbnailUrl } from '../../api/vaultLinks';
import CreateFolderModal from '../vault/CreateFolderModal';
import UploadModal from '../vault/UploadModal';
import PricingModal from '../subscription/PricingModal';
import { toast } from '../ui/toast'; // Assuming you have a toast component

const FILE_ICONS = {
  document: { icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  image: { icon: Image, color: 'text-green-400', bg: 'bg-green-500/10' },
  video: { icon: Film, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  audio: { icon: Music, color: 'text-pink-400', bg: 'bg-pink-500/10' },
  archive: { icon: Archive, color: 'text-orange-400', bg: 'bg-orange-500/10' },
  code: { icon: Code, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  default: { icon: File, color: 'text-text-tertiary', bg: 'bg-surface-2' },
};

function getFileType(filename) {
  if (!filename) return 'default';
  const ext = filename.split('.').pop()?.toLowerCase();
  const types = {
    document: ['doc', 'docx', 'pdf', 'txt', 'rtf', 'md', 'xlsx', 'xls', 'pptx', 'ppt'],
    image: ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'ico'],
    video: ['mp4', 'mov', 'avi', 'mkv', 'webm'],
    audio: ['mp3', 'wav', 'ogg', 'flac'],
    archive: ['zip', 'rar', '7z', 'tar', 'gz'],
    code: ['js', 'jsx', 'ts', 'tsx', 'py', 'java', 'css', 'html', 'json'],
  };
  for (const [type, exts] of Object.entries(types)) {
    if (exts.includes(ext)) return type;
  }
  return 'default';
}

function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function getApiOrigin() {
  const rawBase =
    import.meta?.env?.VITE_API_URL ||
    import.meta?.env?.VITE_API_BASE_URL ||
    import.meta?.env?.VITE_BACKEND_URL ||
    '';

  if (rawBase) {
    return String(rawBase)
      .replace(/\/api\/?$/, '')
      .replace(/\/$/, '');
  }

  // Safe local-dev fallback:
  // Vite is running on localhost:54693, but uploaded files are served by Nest.
  if (typeof window !== 'undefined' && window.location?.hostname === 'localhost') {
    return 'http://localhost:5050';
  }

  return '';
}

function resolveVaultUrl(rawUrl) {
  if (!rawUrl) return '';

  const value = String(rawUrl).trim();
  if (!value) return '';

  const apiOrigin = getApiOrigin();

  // Legacy broken records. These were generated before the backend URL fix.
  if (/^https?:\/\/storage\.sharesync\.app\//i.test(value)) {
    return value;
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  if (value.startsWith('/uploads/')) {
    return apiOrigin ? `${apiOrigin}${value}` : value;
  }

  if (value.startsWith('uploads/')) {
    return apiOrigin ? `${apiOrigin}/${value}` : `/${value}`;
  }

  return value;
}

function getVaultFileUrl(file) {
  return resolveVaultUrl(
    file?.fileUrl ||
    file?.url ||
    file?.downloadUrl ||
    file?.secureUrl ||
    file?.publicUrl ||
    ''
  );
}

function formatVaultDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString();
}

function getVaultBacklinkLabels(file) {
  const backlinks =
    file?.backlinks &&
    typeof file.backlinks === 'object'
      ? file.backlinks
      : {};

  const normalizeCount = (value) => {
    const count = Number(value);

    return Number.isFinite(count) &&
      count > 0
      ? Math.floor(count)
      : 0;
  };

  const definitions = [
    {
      key: 'moves',
      count: normalizeCount(
        backlinks.moves
      ),
      singular: 'Move',
      plural: 'Moves',
    },
    {
      key: 'milestones',
      count: normalizeCount(
        backlinks.milestones
      ),
      singular: 'milestone',
      plural: 'milestones',
    },
    {
      key: 'announcements',
      count: normalizeCount(
        backlinks.announcements
      ),
      singular: 'Announcement',
      plural: 'Announcements',
    },
    {
      key: 'teamRoomMessages',
      count: normalizeCount(
        backlinks.teamRoomMessages
      ),
      singular: 'Team Room message',
      plural: 'Team Room messages',
    },
  ];

  return definitions
    .filter(
      ({ count }) =>
        count > 0
    )
    .map(
      ({
        key,
        count,
        singular,
        plural,
      }) => ({
        key,
        count,
        label:
          `Referenced by ${count} ${
            count === 1
              ? singular
              : plural
          }`,
      })
    );
}

function FileCard({
  file,
  folders = [],
  onRenameFile,
  onMoveFile,
  onDeleteFile,
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const fileId = file?._id || file?.id;
  const fileName = file?.originalName || file?.name || 'Untitled file';
  const fileType = getFileType(fileName);
  const style = FILE_ICONS[fileType] || FILE_ICONS.default;
  const Icon = style.icon;

  const rawFileUrl = String(file?.fileUrl || '');
  const isLegacyStorageUrl = /^https?:\/\/storage\.sharesync\.app\//i.test(rawFileUrl);

  const currentFolderId = file?.folderId?._id || file?.folderId || '';

  // openshare-vault-private-links-v1
  // Thumbnails, Open and Download all use short-lived links from the backend,
  // never the stored fileUrl.
  const wantsThumbnail =
    fileType === 'image' &&
    Boolean(fileId) &&
    !isLegacyStorageUrl;

  const {
    url: thumbnailUrl,
    retried: thumbnailRetried,
    retry: retryThumbnail,
  } = useVaultThumbnailUrl(fileId, { enabled: wantsThumbnail });

  const canPreviewImage =
    wantsThumbnail &&
    Boolean(thumbnailUrl) &&
    !imageFailed;

  const createdDate = formatVaultDate(file?.createdAt);
  const backlinkLabels =
    getVaultBacklinkLabels(file);

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const handleRenameClick = (event) => {
    event.stopPropagation();
    closeMenu();

    const nextName = window.prompt('Rename file', fileName);

    if (!nextName) return;

    const cleanedName = nextName.trim();

    if (!cleanedName || cleanedName === fileName) return;

    onRenameFile?.(file, cleanedName);
  };

  const handleMoveChange = (event) => {
    event.stopPropagation();

    const nextFolderId = event.target.value || null;

    if ((nextFolderId || '') === String(currentFolderId || '')) {
      return;
    }

    closeMenu();
    onMoveFile?.(file, nextFolderId);
  };

  const handleDeleteClick = (event) => {
    event.stopPropagation();
    closeMenu();

    const confirmed = window.confirm(
      `Delete "${fileName}" from this project? This cannot be undone.`
    );

    if (!confirmed) return;

    onDeleteFile?.(file);
  };

  return (
    <div className="vault-file-card group relative overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/90 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_28px_70px_rgba(124,58,237,0.16)] dark:border-white/[0.08] dark:bg-white/[0.045] dark:shadow-black/25 dark:hover:border-violet-400/25">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-violet-400/10 blur-2xl transition-opacity duration-300 group-hover:opacity-100 dark:bg-violet-500/10" />

      <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-violet-400/10 blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100 dark:bg-violet-500/10" />

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setIsMenuOpen((value) => !value);
        }}
        className="
          absolute right-4 top-4 z-20
          flex h-9 w-9 items-center justify-center rounded-2xl
          border border-white/70 bg-white/85 text-slate-600
          opacity-0 shadow-lg shadow-slate-900/10 backdrop-blur-xl
          transition-all hover:-translate-y-0.5 hover:text-slate-950
          group-hover:opacity-100 focus:opacity-100
          dark:border-white/[0.1] dark:bg-black/35 dark:text-white
          dark:hover:bg-black/55
        "
        title="File actions"
        aria-label={`Actions for ${fileName}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {isMenuOpen ? (
        <div
          className="
            absolute right-4 top-14 z-30 w-52
            overflow-hidden rounded-2xl border border-slate-200
            bg-white shadow-2xl shadow-slate-900/15
            dark:border-white/[0.08] dark:bg-[#141418] dark:shadow-black/40
          "
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleRenameClick}
            className="
              w-full px-4 py-3 text-left text-sm font-semibold
              text-slate-700 transition-colors hover:bg-slate-50
              dark:text-zinc-200 dark:hover:bg-white/[0.06]
            "
          >
            Rename
          </button>

          <div className="border-t border-slate-100 px-4 py-3 dark:border-white/[0.06]">
            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 dark:text-zinc-500">
              Move to
            </label>

            <select
              value={currentFolderId || ''}
              onChange={handleMoveChange}
              className="
                w-full rounded-xl border border-slate-200 bg-white
                px-3 py-2 text-xs font-semibold text-slate-800 outline-none
                focus:ring-2 focus:ring-violet-500/30
                dark:border-white/[0.08] dark:bg-[#101014] dark:text-zinc-100
              "
            >
              <option value="">Project Root</option>
              {folders.map((folder) => (
                <option key={folder?._id || folder?.id} value={folder?._id || folder?.id}>
                  {folder?.name || 'Untitled folder'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleDeleteClick}
            className="
              w-full border-t border-slate-100 px-4 py-3 text-left text-sm font-semibold
              text-red-600 transition-colors hover:bg-red-50
              dark:border-white/[0.06] dark:text-red-400 dark:hover:bg-red-500/10
            "
          >
            Delete
          </button>
        </div>
      ) : null}

      <div
        className={`
          vault-preview-frame relative mb-4 flex aspect-square w-full items-center justify-center overflow-hidden rounded-[1.35rem]
          border border-slate-200/80 shadow-inner
          ${canPreviewImage ? 'bg-slate-100 dark:bg-white/[0.04]' : `${style.bg} bg-opacity-80`}
        `}
      >
        {canPreviewImage ? (
          <img
            src={thumbnailUrl}
            alt={fileName}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
            onError={() => {
              if (thumbnailRetried) {
                setImageFailed(true);
              } else {
                retryThumbnail();
              }
            }}
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-[1.5rem] border border-white/60 bg-white/70 shadow-lg shadow-slate-900/5 backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.06]">
            <Icon className={`h-10 w-10 ${style.color}`} />
          </div>
        )}

        <div className="absolute left-3 top-3 rounded-full border border-slate-300/90 bg-slate-950/88 px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white shadow-[0_10px_24px_rgba(15,23,42,0.24)] backdrop-blur-xl dark:border-white/30 dark:bg-black/80 dark:text-white">
          {fileType}
        </div>

        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-950/70 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover:opacity-100">
          {isLegacyStorageUrl ? (
            <span className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-center text-xs font-bold text-white">
              Re-upload needed
            </span>
          ) : fileId ? (
            <>
              <a
                href="#"
                role="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openVaultFile(fileId);
                }}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:-translate-y-0.5 hover:bg-white/20"
                title="Open preview"
                aria-label={`Open ${fileName}`}
              >
                <Eye className="h-5 w-5" />
              </a>

              <a
                href="#"
                role="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openVaultFile(fileId, { download: true });
                }}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:-translate-y-0.5 hover:bg-white/20"
                title="Download file"
                aria-label={`Download ${fileName}`}
              >
                <Download className="h-5 w-5" />
              </a>
            </>
          ) : (
            <span className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-xs font-bold text-white">
              No preview
            </span>
          )}
        </div>
      </div>

      <div className="min-w-0">
        <h4
          className="mb-2 truncate text-sm font-black text-slate-950 dark:text-white"
          title={fileName}
        >
          {fileName}
        </h4>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-zinc-400">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/[0.06]">
            {formatBytes(file?.sizeInBytes || file?.size || 0)}
          </span>

          {createdDate ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/[0.06]">
              {createdDate}
            </span>
          ) : null}
        </div>

        {backlinkLabels.length > 0 ? (
          <div className="vault-file-backlinks mt-3 space-y-1.5">
            {backlinkLabels.map(
              ({
                key,
                label,
              }) => (
                <div
                  key={key}
                  className="flex min-w-0 items-center gap-2 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-[11px] font-black text-violet-700 dark:border-violet-400/15 dark:bg-violet-500/10 dark:text-violet-200"
                  title={label}
                >
                  <Link2 className="h-3.5 w-3.5 shrink-0" />

                  <span className="truncate">
                    {label}
                  </span>
                </div>
              )
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}




function FolderSection({ folder, files, folders, viewMode, isExpanded, onToggle, onRenameFile, onMoveFile, onDeleteFile }) {
  const folderName = folder?.name || 'Untitled folder';
  const isPrivate = folder?.accessLevel === 'private';

  return (
    <div className="vault-folder-section mb-8 overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white/75 shadow-[0_18px_60px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.035] dark:shadow-black/25">
      <button
        onClick={onToggle}
        className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.04]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 shadow-sm dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200">
            <Folder className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-base font-black text-slate-950 dark:text-white">
                {folderName}
              </span>

              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.06] dark:text-zinc-400">
                {files.length} file{files.length === 1 ? '' : 's'}
              </span>

              {isPrivate ? (
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-violet-700 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-200">
                  Private
                </span>
              ) : null}
            </div>

            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
              Organized project assets and supporting files.
            </p>
          </div>
        </div>

        <ChevronRight
          className={`h-5 w-5 flex-shrink-0 text-slate-400 transition-transform duration-200 dark:text-zinc-500 ${
            isExpanded ? 'rotate-90' : ''
          }`}
        />
      </button>
      
      {isExpanded && files.length > 0 && (
        <div className="border-t border-slate-200/70 p-5 dark:border-white/[0.08]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {files.map(file => (
              <FileCard
                key={file._id}
                file={file}
                folders={folders}
                onRenameFile={onRenameFile}
                onMoveFile={onMoveFile}
                onDeleteFile={onDeleteFile}
              />
            ))}
          </div>
        </div>
      )}

      {isExpanded && files.length === 0 && (
        <div className="border-t border-slate-200/70 p-5 dark:border-white/[0.08]">
          <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center dark:border-white/[0.08] dark:bg-white/[0.03]">
            <Archive className="mx-auto mb-3 h-8 w-8 text-slate-400 dark:text-zinc-500" />
            <p className="text-sm font-black text-slate-700 dark:text-zinc-200">
              Folder is empty
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-500">
              Move files here or upload new assets into this folder.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}





export default function VaultView({ projectId, readOnly = false }) {
  const [loading, setLoading] = useState(true);
  // openshare-vault-spectator-storage-privacy-ui-v1
  const [data, setData] = useState({
    folders: [],
    files: [],
    storage: null,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState([]);
  
  // Modals
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const loadVault = async () => {
    if (!projectId) return;
    try {
      const vaultData = await getProjectVault(projectId);
      setData(vaultData);
      setExpandedFolders(vaultData.folders.map(f => f._id)); // Expand all by default
    } catch (err) {
      console.error("Failed to load vault:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadVault(); }, [projectId]);

  const handleCreateFolder = async (name, isPrivate) => {
    try {
      await createFolder(projectId, name, isPrivate);
      toast?.({ title: "Folder created", variant: "success" });
      loadVault();
    } catch (err) {
      toast?.({ title: "Error creating folder", variant: "error" });
    }
  };

  const handleUploadFile = async (file, folderId) => {
    try {
      await uploadVaultFile(projectId, folderId, file);
      toast?.({ title: "File uploaded successfully", variant: "success" });
      loadVault();
    } catch (err) {
      // ✅ CATCH HTTP 402 - Trigger Upgrade Modal
      if (err.response?.status === 402) {
        setIsUpgradeModalOpen(true);
      } else {
        toast?.({ title: "Upload failed", description: err.message, variant: "error" });
      }
    }
  };

  const handleRenameFile = async (file, originalName) => {
    const fileId = file?._id || file?.id;

    if (!fileId) {
      toast?.({ title: "Rename failed", description: "File ID is missing.", variant: "error" });
      return;
    }

    try {
      await renameVaultFile(fileId, originalName);
      toast?.({ title: "File renamed", variant: "success" });
      await loadVault();
    } catch (err) {
      toast?.({
        title: "Rename failed",
        description: err?.response?.data?.message || err?.message || "Unable to rename file.",
        variant: "error",
      });
    }
  };

  const handleMoveFile = async (file, folderId) => {
    const fileId = file?._id || file?.id;

    if (!fileId) {
      toast?.({ title: "Move failed", description: "File ID is missing.", variant: "error" });
      return;
    }

    try {
      await moveVaultFile(fileId, folderId || null);
      toast?.({ title: folderId ? "File moved" : "File moved to Project Root", variant: "success" });
      await loadVault();
    } catch (err) {
      toast?.({
        title: "Move failed",
        description: err?.response?.data?.message || err?.message || "Unable to move file.",
        variant: "error",
      });
    }
  };

  const handleDeleteFile = async (file) => {
    const fileId = file?._id || file?.id;

    if (!fileId) {
      toast?.({ title: "Delete failed", description: "File ID is missing.", variant: "error" });
      return;
    }

    try {
      await deleteVaultFile(fileId);
      toast?.({ title: "File deleted", variant: "success" });
      await loadVault();
    } catch (err) {
      toast?.({
        title: "Delete failed",
        description: err?.response?.data?.message || err?.message || "Unable to delete file.",
        variant: "error",
      });
    }
  };

  const filteredFiles = data.files.filter(f => f.originalName.toLowerCase().includes(searchQuery.toLowerCase()));
  const rootFiles = filteredFiles.filter(f => !f.folderId);
  const hasStorageIntelligence =
    Boolean(
      data?.storage &&
      typeof data.storage === 'object'
    );

  const storageUsedBytes =
    Number(
      data?.storage?.usedBytes ??
      0
    );

  const storageLimitBytes =
    Number(
      data?.storage?.limitBytes ??
      0
    );

  const usagePercentage =
    hasStorageIntelligence &&
    storageLimitBytes > 0
      ? Math.min(
          (
            storageUsedBytes /
            storageLimitBytes
          ) * 100,
          100,
        )
      : 0;

  return (
    <div className="relative mx-auto max-w-[1500px] px-4 py-8 pb-32 sm:px-6 lg:px-10" data-mobile-r13-scope="vault">
      <style>
        {`
          .vault-upload-button {
            background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 48%, #6d28d9 100%) !important;
            color: #ffffff !important;
            border: 1px solid rgba(124, 58, 237, 0.95) !important;
            box-shadow: 0 16px 36px rgba(109, 40, 217, 0.38) !important;
            opacity: 1 !important;
            filter: none !important;
            mix-blend-mode: normal !important;
            isolation: isolate !important;
          }

          .vault-upload-button:hover {
            background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 48%, #5b21b6 100%) !important;
            box-shadow: 0 20px 44px rgba(109, 40, 217, 0.5) !important;
          }

          .vault-upload-button,
          .vault-upload-button span,
          .vault-upload-button svg {
            color: #ffffff !important;
            stroke: #ffffff !important;
          }

          .vault-hero-panel {
            background:
              radial-gradient(circle at 8% 0%, rgba(139, 92, 246, 0.20), transparent 32%),
              radial-gradient(circle at 96% 12%, rgba(34, 211, 238, 0.22), transparent 34%),
              linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(241, 245, 249, 0.78)) !important;
            border-color: rgba(124, 58, 237, 0.18) !important;
            box-shadow:
              0 28px 90px rgba(15, 23, 42, 0.12),
              inset 0 1px 0 rgba(255, 255, 255, 0.72) !important;
          }

          .dark .vault-hero-panel {
            background:
              radial-gradient(circle at 8% 0%, rgba(139, 92, 246, 0.18), transparent 34%),
              radial-gradient(circle at 96% 12%, rgba(34, 211, 238, 0.14), transparent 34%),
              linear-gradient(135deg, rgba(15, 23, 42, 0.94), rgba(2, 6, 23, 0.92)) !important;
            border-color: rgba(255, 255, 255, 0.10) !important;
            box-shadow:
              0 34px 110px rgba(0, 0, 0, 0.42),
              inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
          }

          .vault-file-section,
          .vault-folder-section {
            position: relative;
            background:
              radial-gradient(circle at 0% 0%, rgba(139, 92, 246, 0.10), transparent 30%),
              radial-gradient(circle at 100% 0%, rgba(34, 211, 238, 0.10), transparent 32%),
              linear-gradient(135deg, rgba(255, 255, 255, 0.86), rgba(248, 250, 252, 0.62)) !important;
            border-color: rgba(148, 163, 184, 0.36) !important;
            box-shadow:
              0 22px 70px rgba(15, 23, 42, 0.10),
              inset 0 1px 0 rgba(255, 255, 255, 0.68) !important;
          }

          .dark .vault-file-section,
          .dark .vault-folder-section {
            background:
              radial-gradient(circle at 0% 0%, rgba(139, 92, 246, 0.12), transparent 30%),
              radial-gradient(circle at 100% 0%, rgba(34, 211, 238, 0.10), transparent 32%),
              linear-gradient(135deg, rgba(15, 23, 42, 0.78), rgba(2, 6, 23, 0.72)) !important;
            border-color: rgba(255, 255, 255, 0.09) !important;
            box-shadow:
              0 24px 80px rgba(0, 0, 0, 0.36),
              inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
          }

          .vault-file-card {
            background:
              radial-gradient(circle at 20% 0%, rgba(139, 92, 246, 0.12), transparent 34%),
              linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(248, 250, 252, 0.90)) !important;
            border-color: rgba(148, 163, 184, 0.42) !important;
            box-shadow:
              0 20px 54px rgba(15, 23, 42, 0.12),
              inset 0 1px 0 rgba(255, 255, 255, 0.72) !important;
          }

          .vault-file-card:hover {
            border-color: rgba(124, 58, 237, 0.42) !important;
            box-shadow:
              0 30px 76px rgba(124, 58, 237, 0.20),
              inset 0 1px 0 rgba(255, 255, 255, 0.78) !important;
          }

          .dark .vault-file-card {
            background:
              radial-gradient(circle at 20% 0%, rgba(139, 92, 246, 0.16), transparent 34%),
              linear-gradient(180deg, rgba(30, 41, 59, 0.82), rgba(15, 23, 42, 0.86)) !important;
            border-color: rgba(255, 255, 255, 0.10) !important;
            box-shadow:
              0 22px 64px rgba(0, 0, 0, 0.42),
              inset 0 1px 0 rgba(255, 255, 255, 0.07) !important;
          }

          .vault-preview-frame {
            background:
              linear-gradient(135deg, rgba(15, 23, 42, 0.08), rgba(20, 184, 166, 0.12)) !important;
            border-color: rgba(255, 255, 255, 0.86) !important;
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.60),
              inset 0 -22px 44px rgba(15, 23, 42, 0.10) !important;
          }

          .dark .vault-preview-frame {
            background:
              linear-gradient(135deg, rgba(15, 23, 42, 0.72), rgba(20, 184, 166, 0.14)) !important;
            border-color: rgba(255, 255, 255, 0.16) !important;
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.08),
              inset 0 -22px 44px rgba(0, 0, 0, 0.24) !important;
          }
        `}
      </style>
      <style data-mobile-r13-style="vault">{`
          /* OPENSHARE MOBILE DARK MODE R1.3 */
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="violet"] {
            background: #30234f !important;
            color: #e9ddff !important;
            -webkit-text-fill-color: #e9ddff !important;
            border-color: #9674d4 !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="cyan"] {
            background: #10343f !important;
            color: #b5f5ff !important;
            -webkit-text-fill-color: #b5f5ff !important;
            border-color: #3c8b9d !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="emerald"] {
            background: #123b32 !important;
            color: #b7f7d9 !important;
            -webkit-text-fill-color: #b7f7d9 !important;
            border-color: #438e72 !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="upgrade"] {
            background: #30234f !important;
            color: #f0e8ff !important;
            -webkit-text-fill-color: #f0e8ff !important;
            border-color: #9674d4 !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="neutral"] {
            background: #243247 !important;
            color: #dce7f5 !important;
            -webkit-text-fill-color: #dce7f5 !important;
            border-color: #62758d !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="secondary"],
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="files-stat"] {
            color: #c3cfdf !important;
            -webkit-text-fill-color: #c3cfdf !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="upgrade"]:hover:not(:disabled) {
            background: #403064 !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="upgrade"]:focus-visible {
            outline: 2px solid #c4b5fd !important;
            outline-offset: 3px;
          }

          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="search"] {
            background: transparent !important;
            color: #f1f5f9 !important;
            -webkit-text-fill-color: #f1f5f9 !important;
            caret-color: #c4b5fd;
            min-width: 0;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="search"]::placeholder {
            color: #aebed2 !important;
            -webkit-text-fill-color: #aebed2 !important;
            opacity: 1 !important;
          }
          html.dark [data-mobile-r13-scope="vault"] [data-mobile-r13="search"]:focus-visible {
            outline: 2px solid #c4b5fd !important;
            outline-offset: 3px;
          }
      `}</style>
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center rounded-[2rem] bg-white/60 backdrop-blur-xl dark:bg-slate-950/50">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xl dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
            <span className="text-sm font-black text-slate-700 dark:text-zinc-200">
              Loading files...
            </span>
          </div>
        </div>
      )}

      <section className="vault-hero-panel relative mb-8 overflow-hidden rounded-[2.25rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#111113]/90 dark:shadow-black/30">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400" />
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-violet-400/15 blur-3xl dark:bg-violet-500/10" />
        <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl dark:bg-cyan-500/10" />

        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="relative flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-3xl border border-violet-200 bg-white text-violet-600 shadow-lg shadow-violet-500/10 dark:border-violet-400/20 dark:bg-white/[0.06] dark:text-violet-200">
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 dark:border-[#111113]" />
              <Archive className="h-6 w-6" />
            </div>

            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                  Files
                </h2>

                <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-violet-700 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-200" data-mobile-r13="violet">
                  File Command
                </span>

                <span className="rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-200" data-mobile-r13="cyan">
                  Live Assets
                </span>
              </div>

              <p className="max-w-2xl text-sm font-medium leading-6 text-slate-600 dark:text-zinc-400" data-mobile-r13="secondary">
                Store, organize, preview, and move project assets from one clear source of truth.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[420px]">
            <div className="rounded-3xl border border-slate-200 bg-white/85 p-4 shadow-sm dark:border-white/[0.08] dark:bg-white/[0.05]">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 dark:text-zinc-500" data-mobile-r13="files-stat">
                Files
              </div>
              <div className="mt-2 text-3xl font-black text-slate-950 dark:text-white">
                {data.files.length}
              </div>
            </div>

            <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-4 shadow-sm dark:border-amber-400/20 dark:bg-amber-500/10">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-700 dark:text-amber-200">
                Folders
              </div>
              <div className="mt-2 text-3xl font-black text-slate-950 dark:text-white">
                {data.folders.length}
              </div>
            </div>

            <div className="rounded-3xl border border-cyan-200 bg-cyan-50/80 p-4 shadow-sm dark:border-cyan-400/20 dark:bg-cyan-500/10">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-200">
                Visible
              </div>
              <div className="mt-2 text-3xl font-black text-slate-950 dark:text-white">
                {filteredFiles.length}
              </div>
            </div>
          </div>
        </div>

        <div
          hidden={!hasStorageIntelligence}
          className="relative mt-7 rounded-[1.75rem] border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-white/[0.08] dark:bg-white/[0.04]"
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <h3 className="text-sm font-black text-slate-950 dark:text-white">
                  Storage Intelligence
                </h3>

                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-200" data-mobile-r13="emerald">
                  {Math.round(usagePercentage)}% Used
                </span>
              </div>

              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400" data-mobile-r13="secondary">
                Using {formatBytes(storageUsedBytes)} of {formatBytes(storageLimitBytes)}
              </p>
            </div>

            <button
              onClick={() => setIsUpgradeModalOpen(true)}
              className="inline-flex items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition-all hover:-translate-y-0.5 hover:bg-violet-100 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-200 dark:hover:bg-violet-500/20" data-mobile-r13="upgrade"
            >
              Upgrade Plan
            </button>
          </div>

          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 shadow-inner dark:bg-white/[0.06]">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                usagePercentage > 90
                  ? 'bg-gradient-to-r from-red-500 to-rose-500'
                  : usagePercentage > 75
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                    : 'bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400'
              }`}
              style={{ width: `${usagePercentage}%` }}
            />
          </div>
        </div>
      </section>

      <section className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex flex-col group">
            <button
              onClick={() => !readOnly && setIsUploadModalOpen(true)}
              className="vault-upload-button relative z-10 isolate inline-flex items-center gap-2 overflow-hidden rounded-2xl px-5 py-3 text-sm font-black transition-all hover:-translate-y-0.5 focus:outline-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl"
                style={{
                  background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 48%, #6d28d9 100%)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.26)',
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl border border-violet-200/90"
              />
              <Upload className="relative z-10 h-4 w-4 text-white drop-shadow-sm" />
              <span className="relative z-10 text-white drop-shadow-sm">Upload</span>
            </button>
          </div>

          <button
            onClick={() => !readOnly && setIsFolderModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-200 hover:bg-amber-50 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-amber-400/20 dark:hover:bg-amber-500/10"
          >
            <FolderPlus className="h-4 w-4" />
            <span>New Folder</span>
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.05]">
          <Search className="h-4 w-4 flex-shrink-0 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files..." data-mobile-r13="search"
            className="w-full min-w-[220px] bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-zinc-500 lg:w-72"
          />
        </div>
      </section>
      
      <section className="relative">
        {rootFiles.length > 0 && (
          <div className="vault-file-section mb-8 overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white/75 p-5 shadow-[0_18px_60px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.035] dark:shadow-black/25">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <h3 className="text-sm font-black uppercase tracking-[0.18em] text-slate-700 dark:text-zinc-200">
                    Project Root
                  </h3>
                  <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.06] dark:text-zinc-400" data-mobile-r13="neutral">
                    {rootFiles.length} file{rootFiles.length === 1 ? '' : 's'}
                  </span>
                </div>

                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400" data-mobile-r13="secondary">
                  Top-level files available to the project.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {rootFiles.map(file => (
                <FileCard
                  key={file._id}
                  file={file}
                  folders={data.folders}
                  onRenameFile={handleRenameFile}
                  onMoveFile={handleMoveFile}
                  onDeleteFile={handleDeleteFile}
                />
              ))}
            </div>
          </div>
        )}

        {data.folders.map(folder => (
          <FolderSection
            key={folder._id}
            folder={folder}
            folders={data.folders}
            files={filteredFiles.filter(f => f.folderId === folder._id)}
            isExpanded={expandedFolders.includes(folder._id)}
            onRenameFile={handleRenameFile}
            onMoveFile={handleMoveFile}
            onDeleteFile={handleDeleteFile}
            onToggle={() =>
              setExpandedFolders(prev =>
                prev.includes(folder._id)
                  ? prev.filter(id => id !== folder._id)
                  : [...prev, folder._id]
              )
            }
          />
        ))}

        {!loading && data.folders.length === 0 && data.files.length === 0 && (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              {[
                { label: 'Documents', emoji: '📄', desc: 'Specs, notes, guides', bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-500' },
                { label: 'Design', emoji: '🎨', desc: 'Mockups, wireframes', bg: 'bg-pink-500/10', border: 'border-pink-500/20', text: 'text-pink-500' },
                { label: 'Media', emoji: '🎬', desc: 'Images, videos, audio', bg: 'bg-purple-500/10', border: 'border-purple-500/20', text: 'text-purple-500' },
                { label: 'Code', emoji: '💻', desc: 'Scripts, configs, exports', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', text: 'text-cyan-500' },
              ].map((cat) => (
                <button
                  key={cat.label}
                  onClick={() => !readOnly && setIsFolderModalOpen(true)}
                  className={`rounded-[1.75rem] ${cat.bg} border border-dashed ${cat.border} p-6 text-center shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-xl`}
                >
                  <div className="mb-3 text-4xl">{cat.emoji}</div>
                  <h4 className={`mb-1 text-sm font-black ${cat.text}`}>{cat.label}</h4>
                  <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">{cat.desc}</p>
                </button>
              ))}
            </div>

            <div className="rounded-[2rem] border border-dashed border-slate-200 bg-white/70 px-6 py-16 text-center shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.035]">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl border border-violet-200 bg-violet-50 text-violet-600 shadow-lg shadow-violet-500/10 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-200">
                <Archive className="h-8 w-8" />
              </div>

              <h3 className="mb-2 text-xl font-black text-slate-950 dark:text-white">
                No files yet
              </h3>

              <p className="mx-auto mb-6 max-w-md text-sm font-medium leading-6 text-slate-600 dark:text-zinc-400">
                Upload files or create folders to organize your assets securely.
              </p>

              <button
                onClick={() => !readOnly && setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-3 text-sm font-black text-white shadow-lg shadow-violet-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl"
              >
                <Upload className="h-4 w-4" />
                Upload first file
              </button>
            </div>
          </div>
        )}
      </section>

      <CreateFolderModal
        isOpen={isFolderModalOpen}
        onClose={() => setIsFolderModalOpen(false)}
        onCreate={handleCreateFolder}
      />
      {!readOnly && (
        <UploadModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onUpload={handleUploadFile}
          folders={data.folders}
        />
      )}
      {isUpgradeModalOpen ? (
        <PricingModal
          isOpen={isUpgradeModalOpen}
          onClose={() => setIsUpgradeModalOpen(false)}
        />
      ) : null}
    </div>
  );
}
