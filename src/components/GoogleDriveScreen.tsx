import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Cloud,
  CloudOff,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { RecentExport } from '../types';
import {
  deleteDriveFile,
  downloadDriveFileAsLocalFile,
  DriveAuthError,
  listDriveMediaFiles,
  type DriveMediaFile,
} from '../lib/googleDrive';
import {
  deleteCloudExport,
  listCloudExports,
  saveCloudExport,
  type SyncedExportDoc,
} from '../lib/firestoreExports';
import { formatBytes } from '../lib/mediaExport';
import { useI18n } from '../lib/i18n';

interface GoogleDriveScreenProps {
  isCheckingAuth: boolean;
  needsAuth: boolean;
  user: User | null;
  accessToken: string | null;
  isSigningIn: boolean;
  authNotice: string | null;
  recentExports: RecentExport[];
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: () => void;
  onImportImage: (file: File) => void;
  onImportVideo: (file: File) => void;
  onBack: () => void;
}

/** Official-style "Sign in with Google" button matching workspace-integration guidelines. */
function GoogleSignInButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-3 min-h-[46px] px-5 rounded-full bg-white text-[#1f1f1f] border border-[#747775] hover:bg-[#f8f9fa] active:bg-[#f1f3f4] transition-colors text-sm font-medium shadow-sm disabled:opacity-60 cursor-pointer"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="w-5 h-5 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>{disabled ? 'Signing in...' : 'Sign in with Google'}</span>
    </button>
  );
}

export function GoogleDriveScreen({
  isCheckingAuth,
  needsAuth,
  user,
  accessToken,
  isSigningIn,
  authNotice,
  recentExports,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onImportImage,
  onImportVideo,
  onBack,
}: GoogleDriveScreenProps) {
  const { dir, t } = useI18n();
  const [driveFiles, setDriveFiles] = useState<DriveMediaFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<'all' | 'image' | 'video'>('all');
  const [queryText, setQueryText] = useState('');
  const [importingId, setImportingId] = useState<string | null>(null);

  // Explicit confirmation modal target for destructive Drive file deletion
  const [pendingDeleteFile, setPendingDeleteFile] = useState<DriveMediaFile | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Firestore synced export metadata state
  const [cloudExports, setCloudExports] = useState<SyncedExportDoc[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [pendingDeleteCloud, setPendingDeleteCloud] = useState<SyncedExportDoc | null>(null);

  const fetchDrive = useCallback(async () => {
    if (!accessToken) return;
    setLoadingFiles(true);
    setDriveError(null);
    try {
      const files = await listDriveMediaFiles(accessToken, {
        kind: kindFilter,
        queryText,
      });
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setDriveError(
          err instanceof Error ? err.message : 'Unable to load Google Drive files.'
        );
      }
    } finally {
      setLoadingFiles(false);
    }
  }, [accessToken, kindFilter, queryText, onAuthExpired]);

  const fetchCloud = useCallback(async () => {
    if (!user?.uid) return;
    setLoadingCloud(true);
    try {
      const items = await listCloudExports(user.uid);
      setCloudExports(items);
    } catch (err) {
      setCloudStatus(
        err instanceof Error ? 'Unable to load cloud history right now.' : 'Sync error.'
      );
    } finally {
      setLoadingCloud(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    if (!needsAuth && accessToken) {
      void fetchDrive();
    }
  }, [needsAuth, accessToken, fetchDrive]);

  useEffect(() => {
    if (!needsAuth && user?.uid) {
      void fetchCloud();
    }
  }, [needsAuth, user?.uid, fetchCloud]);

  const handleOpenDriveFile = async (file: DriveMediaFile) => {
    if (!accessToken) return;
    setImportingId(file.id);
    setDriveError(null);
    try {
      const localFile = await downloadDriveFileAsLocalFile(accessToken, file);
      if (file.mimeType.startsWith('video/')) {
        onImportVideo(localFile);
      } else {
        onImportImage(localFile);
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setDriveError(err instanceof Error ? err.message : 'Failed to open file from Drive.');
      }
    } finally {
      setImportingId(null);
    }
  };

  const handleConfirmDeleteDrive = async () => {
    if (!accessToken || !pendingDeleteFile) return;
    setDeleting(true);
    setDriveError(null);
    try {
      await deleteDriveFile(accessToken, pendingDeleteFile.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== pendingDeleteFile.id));
      setPendingDeleteFile(null);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setPendingDeleteFile(null);
        onAuthExpired();
      } else {
        setDriveError(err instanceof Error ? err.message : 'Failed to delete Drive file.');
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleSyncLocalExports = async () => {
    if (!user?.uid || recentExports.length === 0) return;
    setSyncingCloud(true);
    setCloudStatus(null);
    try {
      const localNonSeed = recentExports.filter((e) => !e.isSample).slice(0, 10);
      const targets = localNonSeed.length > 0 ? localNonSeed : recentExports.slice(0, 5);
      for (const exp of targets) {
        await saveCloudExport(user.uid, exp, exp.driveFileId);
      }
      setCloudStatus(`Synced ${targets.length} export ${targets.length === 1 ? 'record' : 'records'} to cloud.`);
      await fetchCloud();
    } catch {
      setCloudStatus('Cloud sync failed. Please try again.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleConfirmDeleteCloud = async () => {
    if (!user?.uid || !pendingDeleteCloud) return;
    try {
      await deleteCloudExport(user.uid, pendingDeleteCloud.id);
      setCloudExports((prev) => prev.filter((c) => c.id !== pendingDeleteCloud.id));
      setPendingDeleteCloud(null);
    } catch {
      setCloudStatus('Failed to remove cloud record.');
      setPendingDeleteCloud(null);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
      {/* Header */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backHome}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-5 h-5 ${dir === 'rtl' ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              {t.googleDriveTitle}
            </span>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {user && !needsAuth ? user.email || 'Connected' : 'Connect account'}
            </span>
          </div>
        </div>

        {!needsAuth && user && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-xs font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer shrink-0 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        )}
      </header>

      {/* Checking Auth State */}
      {isCheckingAuth ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="flex items-center gap-2.5 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            <span>Checking account status...</span>
          </div>
        </main>
      ) : needsAuth || !accessToken ? (
        /* Signed-Out Connect Screen — never shows fake/seeded Drive data */
        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 pb-12">
          <div className="w-full max-w-md rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-7 flex flex-col items-center text-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-light-primary-container/15 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary flex items-center justify-center">
              <Cloud className="w-7 h-7" aria-hidden="true" />
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold text-light-on-surface dark:text-dark-on-surface">
                Connect Google Drive
              </h1>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                Sign in with Google to browse and open images or videos from your Drive, save finished exports straight back to Drive, and sync your export history across devices.
              </p>
            </div>

            {authNotice && (
              <p
                role="alert"
                className="w-full rounded-xl bg-light-error/10 dark:bg-dark-error/10 text-light-error dark:text-dark-error text-xs px-3 py-2"
              >
                {authNotice}
              </p>
            )}

            <GoogleSignInButton onClick={onSignIn} disabled={isSigningIn} />

            <p className="text-[11px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 leading-snug">
              TrimVault only accesses Google Drive when you sign in. Your edits are still processed locally in your browser.
            </p>
          </div>
        </main>
      ) : (
        /* Authenticated Workspace */
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-10 grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-6 items-start">
          {/* Left Column: Real Google Drive Media Browser */}
          <section className="rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
                Drive Media Library
              </h2>
              <button
                type="button"
                onClick={() => void fetchDrive()}
                disabled={loadingFiles}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-xs font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Refresh</span>
              </button>
            </div>

            {/* Search & Kind Filters */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Search Drive images or videos..."
                  aria-label="Search Google Drive files"
                  className="w-full min-h-[42px] pl-10 pr-3 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-xs sm:text-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </div>

              <div className="inline-flex rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high p-1 gap-0.5 shrink-0" role="group" aria-label="Media filter">
                {(['all', 'image', 'video'] as const).map((k) => {
                  const active = kindFilter === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setKindFilter(k)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {k === 'all' ? 'All' : `${k}s`}
                    </button>
                  );
                })}
              </div>
            </div>

            {driveError && (
              <div role="alert" className="rounded-xl bg-light-error/10 dark:bg-dark-error/10 text-light-error dark:text-dark-error text-xs px-3 py-2 flex items-center justify-between gap-2">
                <span>{driveError}</span>
                <button
                  type="button"
                  onClick={() => void fetchDrive()}
                  className="underline font-medium cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {loadingFiles ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-label="Loading Drive files">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-2xl bg-light-surface-container-high dark:bg-dark-surface-container-high animate-pulse"
                  />
                ))}
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-8 text-center flex flex-col items-center gap-2">
                <CloudOff className="w-6 h-6 text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true" />
                <p className="text-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  No matching media found in Drive
                </p>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Upload images or videos to Google Drive, or export from TrimVault to see them here.
                </p>
              </div>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {driveFiles.map((file) => {
                  const isVideo = file.mimeType.startsWith('video/');
                  const isBusy = importingId === file.id;
                  return (
                    <li
                      key={file.id}
                      className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3 flex flex-col gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center shrink-0 overflow-hidden">
                          {file.thumbnailLink ? (
                            <img
                              src={file.thumbnailLink}
                              alt={file.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : isVideo ? (
                            <Film className="w-5 h-5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                            {file.name}
                          </span>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {file.size ? formatBytes(Number(file.size)) : isVideo ? 'Video' : 'Image'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleOpenDriveFile(file)}
                          className="flex-1 min-h-[36px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{isBusy ? 'Opening...' : 'Open in Editor'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPendingDeleteFile(file)}
                          aria-label={`Delete ${file.name} from Google Drive`}
                          className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Right Column: Firestore Cloud Export History Sync */}
          <aside className="rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
                Cloud History
              </h2>
              <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {cloudExports.length} synced
              </span>
            </div>

            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              Backup export metadata (dimensions, filter settings, and pinned shoot coordinates) to your private account. Media files stay local unless uploaded to Drive.
            </p>

            <button
              type="button"
              disabled={syncingCloud || recentExports.length === 0}
              onClick={() => void handleSyncLocalExports()}
              className="w-full min-h-[42px] rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-2 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest disabled:opacity-50 cursor-pointer"
            >
              {syncingCloud ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{syncingCloud ? 'Syncing...' : 'Sync local exports'}</span>
            </button>

            {cloudStatus && (
              <p className="text-xs font-medium text-emerald-700 dark:text-on-success-container">
                {cloudStatus}
              </p>
            )}

            {loadingCloud ? (
              <div className="flex flex-col gap-2">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-2xl bg-light-surface-container-high dark:bg-dark-surface-container-high animate-pulse"
                  />
                ))}
              </div>
            ) : cloudExports.length === 0 ? (
              <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 text-center">
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No cloud records yet.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {cloudExports.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.filename}
                      </span>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                        {item.afterMeta} · {formatBytes(item.afterBytes)} · {item.filterName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteCloud(item)}
                      aria-label={`Remove ${item.filename} from cloud history`}
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </main>
      )}

      {/* Mandatory Confirmation Dialog for Deleting a Google Drive File */}
      {pendingDeleteFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-sm rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4 shadow-2xl">
            <h3
              id="drive-delete-title"
              className="font-headline text-lg font-semibold text-light-on-surface dark:text-dark-on-surface"
            >
              Delete file from Google Drive?
            </h3>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              This will permanently delete <strong className="text-light-on-surface dark:text-dark-on-surface break-all">{pendingDeleteFile.name}</strong> from your Google Drive. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDeleteFile(null)}
                className="px-4 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-xs font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDeleteDrive()}
                className="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Deleting a Cloud Export Metadata Record */}
      {pendingDeleteCloud && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cloud-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-sm rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4 shadow-2xl">
            <h3
              id="cloud-delete-title"
              className="font-headline text-lg font-semibold text-light-on-surface dark:text-dark-on-surface"
            >
              Remove synced record?
            </h3>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              Remove <strong className="text-light-on-surface dark:text-dark-on-surface break-all">{pendingDeleteCloud.filename}</strong> from your synced cloud export history? Your local and Drive files will not be affected.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingDeleteCloud(null)}
                className="px-4 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-xs font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteCloud()}
                className="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
