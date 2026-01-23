// Settings page - Data Safety, Backup/Restore functionality
// Story 12.2: Data Safety

import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Navigation } from "../components/Navigation";
import { useToast } from "../stores/toastStore";
import { Spinner } from "../components/Spinner";

interface BackupResult {
  path: string;
  sizeBytes: number;
  timestamp: string;
  backupType: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(timestamp: string): string {
  // Format: YYYYMMDD_HHMMSS to readable date
  if (timestamp === "unknown" || timestamp.length < 15) return timestamp;
  const year = timestamp.slice(0, 4);
  const month = timestamp.slice(4, 6);
  const day = timestamp.slice(6, 8);
  const hour = timestamp.slice(9, 11);
  const min = timestamp.slice(11, 13);
  const sec = timestamp.slice(13, 15);
  return `${year}-${month}-${day} ${hour}:${min}:${sec}`;
}

function formatBackupType(type: string): string {
  switch (type) {
    case "manual":
      return "Manual";
    case "auto_import":
      return "Auto (Import)";
    case "auto_delete":
      return "Auto (Delete)";
    case "auto_restore":
      return "Auto (Restore)";
    case "pre_restore":
      return "Pre-Restore";
    default:
      return type;
  }
}

export function Settings() {
  const [backups, setBackups] = useState<BackupResult[]>([]);
  const [totalBackupSize, setTotalBackupSize] = useState<number>(0);
  const [databasePath, setDatabasePath] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState<string | null>(null);
  const [deletingBackup, setDeletingBackup] = useState<string | null>(null);
  const toast = useToast();

  const loadBackups = async () => {
    try {
      const [backupList, totalSize, dbPath] = await Promise.all([
        invoke<BackupResult[]>("list_backups"),
        invoke<number>("get_backup_total_size"),
        invoke<string>("get_database_path"),
      ]);
      setBackups(backupList);
      setTotalBackupSize(totalSize);
      setDatabasePath(dbPath);
    } catch (err) {
      console.error("Failed to load backups:", err);
      toast.error(`Failed to load backups: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleCreateBackup = async () => {
    setIsCreatingBackup(true);
    try {
      await invoke<BackupResult>("backup_database");
      toast.success("Backup created successfully");
      await loadBackups();
    } catch (err) {
      console.error("Failed to create backup:", err);
      toast.error(`Failed to create backup: ${err}`);
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleRestoreBackup = async (backup: BackupResult) => {
    const confirmed = window.confirm(
      `Are you sure you want to restore from this backup?\n\n` +
        `Backup: ${formatTimestamp(backup.timestamp)}\n\n` +
        `This will replace your current database. A pre-restore backup will be created automatically.`
    );

    if (!confirmed) return;

    setRestoringBackup(backup.path);
    try {
      await invoke("restore_backup", { backupPath: backup.path });
      toast.success(
        "Backup restored successfully. Please restart the app for changes to take effect."
      );
      await loadBackups();
    } catch (err) {
      console.error("Failed to restore backup:", err);
      toast.error(`Failed to restore backup: ${err}`);
    } finally {
      setRestoringBackup(null);
    }
  };

  const handleDeleteBackup = async (backup: BackupResult) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete this backup?\n\n` +
        `Backup: ${formatTimestamp(backup.timestamp)}\n` +
        `Size: ${formatFileSize(backup.sizeBytes)}\n\n` +
        `This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingBackup(backup.path);
    try {
      await invoke("delete_backup_file", { backupPath: backup.path });
      toast.success("Backup deleted successfully");
      await loadBackups();
    } catch (err) {
      console.error("Failed to delete backup:", err);
      toast.error(`Failed to delete backup: ${err}`);
    } finally {
      setDeletingBackup(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      <Navigation title="Settings" />

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Database Info Section */}
        <section className="mb-8">
          <h2 className="text-display-sm text-[var(--text-primary)] mb-4">
            Database
          </h2>
          <div className="bg-[var(--bg-secondary)] rounded-lg p-4 border border-[var(--border-primary)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-body text-[var(--text-secondary)]">
                  Database Location
                </p>
                <p className="text-body-sm text-[var(--text-tertiary)] font-mono break-all">
                  {databasePath || "Loading..."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Backup Section */}
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-display-sm text-[var(--text-primary)]">
              Backups
            </h2>
            <button
              onClick={handleCreateBackup}
              disabled={isCreatingBackup}
              className="btn btn-primary flex items-center gap-2"
            >
              {isCreatingBackup ? (
                <>
                  <Spinner size="sm" />
                  Creating...
                </>
              ) : (
                <>
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Create Backup
                </>
              )}
            </button>
          </div>

          <div className="bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] mb-4 p-4">
            <div className="flex items-center justify-between text-body-sm text-[var(--text-secondary)]">
              <span>Total backup storage used:</span>
              <span className="font-mono">{formatFileSize(totalBackupSize)}</span>
            </div>
            <p className="text-caption text-[var(--text-tertiary)] mt-2">
              Automatic backups are created before imports, bulk deletes, and
              restores. The system keeps up to 5 backups of each type.
            </p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          ) : backups.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] p-8 text-center">
              <svg
                className="w-12 h-12 mx-auto text-[var(--text-tertiary)] mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                />
              </svg>
              <p className="text-body text-[var(--text-secondary)]">
                No backups yet
              </p>
              <p className="text-body-sm text-[var(--text-tertiary)] mt-1">
                Create a manual backup or backups will be created automatically
                before destructive operations.
              </p>
            </div>
          ) : (
            <div className="bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border-primary)]">
                    <th className="px-4 py-3 text-left text-body-sm font-medium text-[var(--text-secondary)]">
                      Date/Time
                    </th>
                    <th className="px-4 py-3 text-left text-body-sm font-medium text-[var(--text-secondary)]">
                      Type
                    </th>
                    <th className="px-4 py-3 text-right text-body-sm font-medium text-[var(--text-secondary)]">
                      Size
                    </th>
                    <th className="px-4 py-3 text-right text-body-sm font-medium text-[var(--text-secondary)]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map((backup) => (
                    <tr
                      key={backup.path}
                      className="border-b border-[var(--border-primary)] last:border-b-0 hover:bg-[var(--bg-hover)]"
                    >
                      <td className="px-4 py-3 text-body-sm font-mono text-[var(--text-primary)]">
                        {formatTimestamp(backup.timestamp)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-caption font-medium ${
                            backup.backupType === "manual"
                              ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                              : "bg-[var(--text-tertiary)]/10 text-[var(--text-tertiary)]"
                          }`}
                        >
                          {formatBackupType(backup.backupType)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-body-sm font-mono text-[var(--text-secondary)]">
                        {formatFileSize(backup.sizeBytes)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleRestoreBackup(backup)}
                            disabled={
                              restoringBackup !== null ||
                              deletingBackup !== null
                            }
                            className="btn btn-sm btn-secondary flex items-center gap-1"
                            title="Restore from this backup"
                          >
                            {restoringBackup === backup.path ? (
                              <Spinner size="sm" />
                            ) : (
                              <svg
                                className="w-3.5 h-3.5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                />
                              </svg>
                            )}
                            Restore
                          </button>
                          <button
                            onClick={() => handleDeleteBackup(backup)}
                            disabled={
                              restoringBackup !== null ||
                              deletingBackup !== null
                            }
                            className="btn btn-sm text-[var(--rating-again)] hover:bg-[var(--rating-again)]/10"
                            title="Delete this backup"
                          >
                            {deletingBackup === backup.path ? (
                              <Spinner size="sm" />
                            ) : (
                              <svg
                                className="w-3.5 h-3.5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Data Safety Info */}
        <section>
          <h2 className="text-display-sm text-[var(--text-primary)] mb-4">
            Data Safety
          </h2>
          <div className="bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] p-4">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--rating-easy)]/10 flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-4 h-4 text-[var(--rating-easy)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-body font-medium text-[var(--text-primary)]">
                    WAL Mode Enabled
                  </h3>
                  <p className="text-body-sm text-[var(--text-secondary)]">
                    SQLite Write-Ahead Logging is enabled for crash recovery.
                    Your data is protected against unexpected app termination.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--rating-easy)]/10 flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-4 h-4 text-[var(--rating-easy)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-body font-medium text-[var(--text-primary)]">
                    Automatic Backups
                  </h3>
                  <p className="text-body-sm text-[var(--text-secondary)]">
                    Backups are automatically created before importing APKG
                    files, bulk delete operations, and restore operations.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--rating-easy)]/10 flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-4 h-4 text-[var(--rating-easy)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-body font-medium text-[var(--text-primary)]">
                    Backup Rotation
                  </h3>
                  <p className="text-body-sm text-[var(--text-secondary)]">
                    The system keeps up to 5 backups of each type to manage
                    storage while ensuring recent backups are always available.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
