/**
 * 온누리LD무역 (BaleSync ERP) — 백업 · 보안 관제 공통 타입 정의
 * - 클라이언트 UI(BackupSecurityPanel)와 서버 엔진(backup-service) 사이의 공유 인터페이스입니다.
 */

export type ExternalStorageProvider = 'CLOUDFLARE_R2' | 'RAILWAY_S3' | 'NONE';

export type BackupTriggerType =
  | 'AUTO'
  | 'SYNC_5M'
  | 'MANUAL'
  | 'CRON_API'
  | 'PRE_RESTORE'
  | 'LOCAL_DOWNLOAD'
  | 'RESTORE';

export type BackupStorageTarget = 'LOCAL' | 'R2' | 'S3' | 'PC_DOWNLOAD';

export interface EnvDiagItem {
  configured: boolean;
  masked: string | null;
  length: number;
  formatOk: boolean;
  warning: string | null;
}

export interface BackupRunItem {
  id: string;
  triggerType: BackupTriggerType;
  storageTarget: BackupStorageTarget;
  status: 'SUCCESS' | 'FAILED';
  objectKey: string | null;
  byteSize: number;
  sha256Short: string | null;
  encrypted: boolean;
  durationMs: number;
  triggeredBy: string | null;
  summary: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface LocalBackupFileItem {
  fileName: string;
  tag: string;
  byteSize: number;
  createdAt: string;
  ageDays: number;
}

export interface BackupArchiveCounts {
  items: number;
  ledger: number;
  shipments: number;
  devices: number;
  employees: number;
  attendanceRecords: number;
  leaveRecords: number;
  calendarMemos: number;
  financeEntries: number;
  auditLogs: number;
  inquiries: number;
}

export interface ServerHealthReport {
  ok: boolean;
  status: 'ok' | 'degraded';
  service: 'balesync-erp';
  timestamp: string;
  latencyMs: number;
  uptimeSec: number;
  volume: {
    accessible: boolean;
    writable: boolean;
    dataFileExists: boolean;
    dataFileBytes: number;
    inquiryFileBytes: number;
    localBackupCount: number;
  };
  snapshot: {
    valid: boolean;
    version: number;
    items: number;
    ledger: number;
    shipments: number;
    devices: number;
    employees: number;
    inquiries: number;
  };
  backup: {
    externalConfigured: boolean;
    externalProvider: ExternalStorageProvider;
    hasDedicatedEncryptionKey: boolean;
    lastLocalBackupAt: string | null;
    lastExternalBackupAt: string | null;
    lastRealtimeSyncAt: string | null;
    realtimeSyncMinutes: number;
    pendingRealtimeSync: boolean;
    nextAutoBackupAt: string;
    schedulerActive: boolean;
  };
}

export interface BackupOverviewResponse {
  health: ServerHealthReport;
  storage: {
    configured: boolean;
    provider: ExternalStorageProvider;
    bucketName: string | null;
    keyPrefix: string;
    hasDedicatedEncryptionKey: boolean;
    diagnostics: Record<string, EnvDiagItem>;
  };
  metrics: {
    lastExternalBackupAt: string | null;
    lastLocalBackupAt: string | null;
    lastAnyBackupAt: string | null;
    totalRuns30d: number;
    successRuns30d: number;
    successRate30d: number | null;
    localSnapshotCount: number;
    localSnapshotTotalBytes: number;
    localRetentionDays: number;
  };
  localSnapshots: LocalBackupFileItem[];
  recentRuns: BackupRunItem[];
  domainInfo: {
    primaryUrl: string;
    apexDomain: string;
    healthUrl: string;
  };
}
