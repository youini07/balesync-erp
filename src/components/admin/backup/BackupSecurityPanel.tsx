'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileArchive,
  Globe2,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type {
  BackupOverviewResponse,
  BackupRunItem,
  EnvDiagItem,
  LocalBackupFileItem,
} from '@/types/backup';
import { useBaleSync } from '@/lib/store/balesync-store';

/**
 * 온누리LD무역 (BaleSync ERP) — 사장님(OWNER) 전용 백업 · 보안 관제 대시보드
 *
 * [의도]
 * '옷장정리'의 BackupSecurityDashboardPanel 운영 경험을 온누리LD무역 영속 볼륨(/data)
 * 아키텍처에 맞게 이식했습니다. 모든 라벨은 한글(English) 병기 및 --ux-* 토큰을 따릅니다.
 */

const ENV_META: Record<
  string,
  { labelKo: string; labelEn: string; hint: string }
> = {
  R2_ACCOUNT_ID: {
    labelKo: 'Cloudflare 계정 ID',
    labelEn: 'Account ID',
    hint: 'Cloudflare 대시보드 → R2 우측 상단 32자리 Account ID',
  },
  R2_BUCKET_NAME: {
    labelKo: 'R2 버킷 이름',
    labelEn: 'Bucket Name',
    hint: '예: onnurild-erp-backup (월 10GB 무료)',
  },
  R2_ACCESS_KEY_ID: {
    labelKo: 'API 액세스 키',
    labelEn: 'Access Key ID',
    hint: 'R2 API Token (Object Read & Write 권한)',
  },
  R2_SECRET_ACCESS_KEY: {
    labelKo: 'API 시크릿 키',
    labelEn: 'Secret Access Key',
    hint: '토큰 발급 시 1회 표시되는 비밀 키',
  },
  BACKUP_ENCRYPTION_KEY: {
    labelKo: 'AES-256 암호화 키',
    labelEn: 'Encryption Key',
    hint: '16자 이상 고유 비밀번호 (분실 주의 · 별도 보관 필수)',
  },
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatKstDateTime(iso: string | null | undefined): string {
  if (!iso) return '기록 없음 (None)';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

function formatUptime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (days > 0) return `${days}일 ${hours}시간`;
  if (hours > 0) return `${hours}시간 ${mins}분`;
  return `${mins}분`;
}

function formatKstTimeHHmm(iso: string | null | undefined): string {
  if (!iso) return '03:00';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '03:00';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

function getTriggerLabel(trigger: BackupRunItem['triggerType']): string {
  switch (trigger) {
    case 'AUTO':
      return '일일 자동 (Auto 03:00)';
    case 'SYNC_5M':
      return '5분 자동 (Sync 5m)';
    case 'MANUAL':
      return '수동 (Manual)';
    case 'CRON_API':
      return '외부 Cron (API)';
    case 'PRE_RESTORE':
      return '복원전 안전본 (Pre)';
    case 'LOCAL_DOWNLOAD':
      return 'PC 다운로드 (PC)';
    case 'RESTORE':
      return '복원 (Restore)';
    default:
      return trigger;
  }
}

function getTagBadge(tag: string): { label: string; color: string; bg: string } {
  if (tag === 'realtime-latest') {
    return { label: '5분 최신본 (LIVE)', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)' };
  }
  if (tag === 'auto') {
    return { label: '자동 (AUTO)', color: '#10b981', bg: 'rgba(16,185,129,0.14)' };
  }
  if (tag === 'pre-restore') {
    return { label: '복원전 안전본 (SAFE)', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)' };
  }
  if (tag === 'cron') {
    return { label: 'CRON', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)' };
  }
  return { label: '수동 (MANUAL)', color: 'var(--ux-accent)', bg: 'var(--ux-accent-soft)' };
}

export function BackupSecurityPanel() {
  const { state, adminRole } = useBaleSync();

  const [overview, setOverview] = useState<BackupOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningBackup, setRunningBackup] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: 'ok' | 'warn' | 'error';
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 로컬 스냅샷 복원 확인 모달 상태
  const [restoreTarget, setRestoreTarget] = useState<LocalBackupFileItem | null>(null);
  const [restorePin, setRestorePin] = useState('');
  const [restoring, setRestoring] = useState(false);

  // PC 백업 파일 업로드 복원 상태
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPassphrase, setUploadPassphrase] = useState('');
  const [uploadPin, setUploadPin] = useState('');
  const [uploadingRestore, setUploadingRestore] = useState(false);

  const ownerPin = state.organization.security_pin?.trim() || '1234';

  const fetchOverview = useCallback(async () => {
    if (adminRole !== 'OWNER') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/backup/status', {
        cache: 'no-store',
        headers: { 'x-admin-pin': ownerPin },
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
      } & Partial<BackupOverviewResponse>;

      if (!res.ok || !json.ok || !json.health) {
        setNotice({
          type: 'error',
          text: json.error || '백업 관제 정보를 불러오지 못했습니다.',
        });
        return;
      }

      setOverview({
        health: json.health,
        storage: json.storage!,
        metrics: json.metrics!,
        localSnapshots: json.localSnapshots || [],
        recentRuns: json.recentRuns || [],
        domainInfo: json.domainInfo!,
      });
    } catch {
      setNotice({
        type: 'error',
        text: '서버와 통신하는 중 오류가 발생했습니다.',
      });
    } finally {
      setLoading(false);
    }
  }, [adminRole, ownerPin]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      setNotice({ type: 'warn', text: '클립보드 복사를 지원하지 않는 환경입니다.' });
    }
  };

  const handleRunBackup = async (includeExternal: boolean) => {
    setRunningBackup(true);
    setNotice(null);
    try {
      const res = await fetch('/api/backup/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': ownerPin,
        },
        body: JSON.stringify({ includeExternal }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        localRun?: BackupRunItem;
        externalRun?: BackupRunItem | null;
        externalSkippedReason?: string | null;
        overview?: BackupOverviewResponse;
      };

      if (json.overview) setOverview(json.overview);

      if (!res.ok) {
        setNotice({ type: 'error', text: json.error || '백업 실행에 실패했습니다.' });
        return;
      }

      if (json.externalRun?.status === 'SUCCESS') {
        setNotice({
          type: 'ok',
          text: `이중 백업 완료! 로컬 스냅샷(${json.localRun?.objectKey}) + 외부 암호화 업로드(${json.externalRun.objectKey})가 성공했습니다.`,
        });
      } else if (json.externalRun?.status === 'FAILED') {
        setNotice({
          type: 'warn',
          text: `1차 로컬 백업은 성공했으나 외부 업로드 실패: ${json.externalRun.errorMessage || '원인 확인 필요'}`,
        });
      } else {
        setNotice({
          type: 'ok',
          text: `1차 로컬 스냅샷 저장 완료 (${json.localRun?.objectKey}). ${json.externalSkippedReason || ''}`,
        });
      }
    } catch {
      setNotice({ type: 'error', text: '백업 요청 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setRunningBackup(false);
    }
  };

  const handleDownload = async (params: { format?: 'json' | 'gz' | 'enc'; file?: string }) => {
    const key = params.file ? `file:${params.file}` : `fmt:${params.format}`;
    setDownloadingKey(key);
    setNotice(null);
    try {
      const query = params.file
        ? `file=${encodeURIComponent(params.file)}`
        : `format=${encodeURIComponent(params.format || 'gz')}`;
      const res = await fetch(`/api/backup/download?${query}`, {
        cache: 'no-store',
        headers: { 'x-admin-pin': ownerPin },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice({ type: 'error', text: err.error || '다운로드에 실패했습니다.' });
        return;
      }

      const blob = await res.blob();
      const cd = res.headers.get('content-disposition') || '';
      const matched = cd.match(/filename="([^"]+)"/);
      const fileName =
        matched?.[1] ||
        params.file ||
        `onnurild-balesync.${params.format === 'enc' ? 'json.gz.enc' : params.format === 'json' ? 'json' : 'json.gz'}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setNotice({
        type: 'ok',
        text: `PC 백업 다운로드 완료: ${fileName} (${formatBytes(blob.size)})`,
      });
      void fetchOverview();
    } catch {
      setNotice({ type: 'error', text: '파일 다운로드 중 오류가 발생했습니다.' });
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleConfirmLocalRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTarget) return;
    if (!restorePin.trim()) {
      setNotice({ type: 'error', text: '사장님(OWNER) 보안 비밀번호를 입력해 주세요.' });
      return;
    }

    setRestoring(true);
    setNotice(null);
    try {
      const res = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': restorePin.trim(),
        },
        body: JSON.stringify({ fileName: restoreTarget.fileName }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        restored?: {
          preRestoreFileName: string;
          restoredVersion: number;
          counts: { items: number; ledger: number; shipments: number; inquiries: number };
        };
        overview?: BackupOverviewResponse;
      };

      if (!res.ok || !json.ok) {
        setNotice({ type: 'error', text: json.error || '백업 복원에 실패했습니다.' });
        return;
      }

      if (json.overview) setOverview(json.overview);
      setRestoreTarget(null);
      setRestorePin('');
      setNotice({
        type: 'ok',
        text: `복원 완료 (v${json.restored?.restoredVersion} · 원장 ${json.restored?.counts.ledger}건 · 문의 ${json.restored?.counts.inquiries}건). 직전 데이터는 안전본(${json.restored?.preRestoreFileName})으로 자동 저장되었으며, 연결된 모든 기기에 실시간 반영되었습니다.`,
      });
    } catch {
      setNotice({ type: 'error', text: '복원 요청 중 오류가 발생했습니다.' });
    } finally {
      setRestoring(false);
    }
  };

  const handleUploadRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setNotice({ type: 'error', text: '복원할 백업 파일을 먼저 선택해 주세요.' });
      return;
    }
    if (!uploadPin.trim()) {
      setNotice({ type: 'error', text: '사장님(OWNER) 보안 비밀번호를 입력해 주세요.' });
      return;
    }

    setUploadingRestore(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      if (uploadPassphrase.trim()) {
        fd.append('passphrase', uploadPassphrase.trim());
      }

      const res = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: { 'x-admin-pin': uploadPin.trim() },
        body: fd,
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        restored?: {
          preRestoreFileName: string;
          restoredVersion: number;
          counts: { items: number; ledger: number; inquiries: number };
        };
        overview?: BackupOverviewResponse;
      };

      if (!res.ok || !json.ok) {
        setNotice({ type: 'error', text: json.error || '업로드 파일 복원에 실패했습니다.' });
        return;
      }

      if (json.overview) setOverview(json.overview);
      setUploadFile(null);
      setUploadPassphrase('');
      setUploadPin('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice({
        type: 'ok',
        text: `파일 복원 성공 (v${json.restored?.restoredVersion} · 원장 ${json.restored?.counts.ledger}건). 직전 운영본(${json.restored?.preRestoreFileName})도 안전하게 보관되었습니다.`,
      });
    } catch {
      setNotice({ type: 'error', text: '파일 복원 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setUploadingRestore(false);
    }
  };

  // 직원(STAFF) 계정 접근 차단 안내
  if (adminRole !== 'OWNER') {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div
          className="lx-card p-8 text-center space-y-4"
          style={{ border: '1px solid var(--ux-line)' }}
        >
          <div
            className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center"
            style={{ background: 'rgba(245,158,11,0.14)', color: '#f59e0b' }}
          >
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--ux-ink)' }}>
            사장님(OWNER) 전용 보안 관제 구역
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-muted)' }}>
            백업 파일에는 전체 재고 원장(<code>stock_ledger</code>), 손익·급여, 바이어 문의 연락처 및 보안
            설정이 포함됩니다. 대표자(OWNER) 계정으로 로그인한 뒤 이용해 주세요.
          </p>
        </div>
      </div>
    );
  }

  const health = overview?.health;
  const storage = overview?.storage;
  const metrics = overview?.metrics;
  const diagEntries: Array<[string, EnvDiagItem]> = storage
    ? Object.entries(storage.diagnostics)
    : [];

  return (
    <div className="space-y-6 pb-10">
      {/* 상단 헤더 & 원클릭 실행 바 */}
      <div
        className="lx-card p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        style={{ border: '1px solid var(--ux-line)' }}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
              style={{
                background: health?.ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
                color: health?.ok ? '#10b981' : '#ef4444',
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {health?.ok ? '정상 가동 (HEALTHY)' : loading ? '점검 중...' : '점검 필요 (DEGRADED)'}
            </span>
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink-muted)',
                border: '1px solid var(--ux-line)',
              }}
            >
              <Clock className="w-3.5 h-3.5" />
              {health?.backup.realtimeSyncMinutes
                ? `변경 시 ${health.backup.realtimeSyncMinutes}분 자동 · 03:00 일일`
                : '매일 03:00 KST 자동 백업'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--ux-ink)' }}>
            백업 · 보안 관제 <span className="font-normal text-sm opacity-70">(Backup &amp; Security)</span>
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--ux-ink-muted)' }}>
            변경 시 5분 자동 R2 동기화(24시간 타임머신) · 매일 03:00 일일 아카이브(30일) · PC 다운로드 및 1클릭 안전 복원
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer disabled:opacity-50"
            style={{
              background: 'var(--ux-surface-2)',
              color: 'var(--ux-ink)',
              border: '1px solid var(--ux-line)',
            }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            새로고침 (Refresh)
          </button>
          <button
            type="button"
            onClick={() => void handleRunBackup(true)}
            disabled={runningBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
            style={{
              background: 'linear-gradient(135deg, #2563eb, #10b981)',
              boxShadow: '0 8px 20px -8px rgba(37, 99, 235, 0.5)',
            }}
          >
            <CloudUpload className={`w-4 h-4 ${runningBackup ? 'animate-bounce' : ''}`} />
            {runningBackup ? '백업 실행 중...' : '지금 백업 실행 (Run Backup)'}
          </button>
        </div>
      </div>

      {/* 알림 배너 */}
      {notice && (
        <div
          className="rounded-xl px-4 py-3 text-sm flex items-start justify-between gap-3"
          style={{
            background:
              notice.type === 'ok'
                ? 'rgba(16,185,129,0.12)'
                : notice.type === 'warn'
                  ? 'rgba(245,158,11,0.14)'
                  : 'rgba(239,68,68,0.14)',
            border: `1px solid ${
              notice.type === 'ok'
                ? 'rgba(16,185,129,0.35)'
                : notice.type === 'warn'
                  ? 'rgba(245,158,11,0.4)'
                  : 'rgba(239,68,68,0.4)'
            }`,
            color: 'var(--ux-ink)',
          }}
        >
          <div className="flex items-start gap-2.5">
            {notice.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  notice.type === 'warn' ? 'text-amber-400' : 'text-red-400'
                }`}
              />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="알림 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4대 KPI 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: 서버·볼륨 상태 */}
        <div className="lx-card p-4 space-y-2" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            <span>서버 · 볼륨 상태 (Server)</span>
            <Server className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-bold" style={{ color: health?.ok ? '#10b981' : '#f59e0b' }}>
            {health ? (health.ok ? `정상 · ${health.latencyMs}ms` : '점검 필요') : '—'}
          </div>
          <div className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-muted)' }}>
            {health
              ? `가동 ${formatUptime(health.uptimeSec)} · 원장 ${health.snapshot.ledger.toLocaleString('en-US')}건 · 품목 ${health.snapshot.items}종`
              : '볼륨 응답 조회 중'}
          </div>
        </div>

        {/* KPI 2: 최근 외부 암호화 백업 */}
        <div className="lx-card p-4 space-y-2" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            <span>외부 암호화 백업 (R2 / S3)</span>
            <CloudUpload className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-base font-bold leading-snug" style={{ color: 'var(--ux-ink)' }}>
            {storage?.configured
              ? metrics?.lastExternalBackupAt
                ? formatKstDateTime(metrics.lastExternalBackupAt)
                : '연결됨 · 첫 실행 대기'
              : '미연결 (로컬 백업 활성)'}
          </div>
          <div className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            {storage?.configured
              ? `${storage.provider === 'RAILWAY_S3' ? 'Railway S3' : 'Cloudflare R2'} · ${storage.bucketName}`
              : '아래 5종 키 입력 시 자동 이중화'}
          </div>
        </div>

        {/* KPI 3: 30일 백업 성공률 */}
        <div className="lx-card p-4 space-y-2" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            <span>30일 성공률 (30d Rate)</span>
            <Database className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-xl font-bold" style={{ color: 'var(--ux-ink)' }}>
            {metrics?.successRate30d !== null && metrics?.successRate30d !== undefined
              ? `${metrics.successRate30d.toFixed(1)}%`
              : '실행 대기'}
          </div>
          <div className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            {metrics
              ? `성공 ${metrics.successRuns30d} / 전체 ${metrics.totalRuns30d}회 · 다음 ${formatKstTimeHHmm(health?.backup.nextAutoBackupAt)} KST`
              : '이력 집계 중'}
          </div>
        </div>

        {/* KPI 4: 로컬 보관본 */}
        <div className="lx-card p-4 space-y-2" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            <span>로컬 스냅샷 (Local 30d)</span>
            <HardDrive className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-bold" style={{ color: 'var(--ux-ink)' }}>
            {metrics ? `${metrics.localSnapshotCount}개` : '—'}
          </div>
          <div className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
            {metrics
              ? `총 ${formatBytes(metrics.localSnapshotTotalBytes)} · 최대 ${metrics.localRetentionDays}일 자동 보관`
              : '보관함 확인 중'}
          </div>
        </div>
      </div>

      {/* PC 즉시 다운로드 & 파일 업로드 복원 (2컬럼) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* PC 다운로드 */}
        <div className="lx-card p-5 space-y-4" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center gap-2.5">
            <Download className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
                PC 수동 백업 다운로드 (Local Download)
              </h2>
              <p className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
                재고 원장 · 출고 · 직원 · 급여 · 손익 · 홈페이지 문의함을 한 번에 내 컴퓨터에 저장합니다.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => void handleDownload({ format: 'enc' })}
              disabled={downloadingKey !== null}
              className="p-3.5 rounded-xl text-left transition cursor-pointer disabled:opacity-50"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid rgba(16,185,129,0.35)',
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-emerald-400">암호화 (ENC)</span>
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--ux-ink)' }}>
                .json.gz.enc
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-muted)' }}>
                {downloadingKey === 'fmt:enc' ? '생성 중...' : 'AES-256-GCM 보안'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownload({ format: 'gz' })}
              disabled={downloadingKey !== null}
              className="p-3.5 rounded-xl text-left transition cursor-pointer disabled:opacity-50"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-sky-400">압축 (GZIP)</span>
                <FileArchive className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--ux-ink)' }}>
                .json.gz
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-muted)' }}>
                {downloadingKey === 'fmt:gz' ? '생성 중...' : '초경량 빠른 복원'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownload({ format: 'json' })}
              disabled={downloadingKey !== null}
              className="p-3.5 rounded-xl text-left transition cursor-pointer disabled:opacity-50"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold" style={{ color: 'var(--ux-ink)' }}>
                  원본 (JSON)
                </span>
                <Download className="w-3.5 h-3.5 opacity-70" />
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--ux-ink)' }}>
                .json
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-muted)' }}>
                {downloadingKey === 'fmt:json' ? '생성 중...' : '직접 열람 가능'}
              </div>
            </button>
          </div>

          <div
            className="text-xs px-3 py-2 rounded-lg"
            style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-muted)' }}
          >
            현재 운영 파일 크기: 원장{' '}
            <strong style={{ color: 'var(--ux-ink)' }}>
              {formatBytes(health?.volume.dataFileBytes ?? 0)}
            </strong>{' '}
            · 문의함{' '}
            <strong style={{ color: 'var(--ux-ink)' }}>
              {formatBytes(health?.volume.inquiryFileBytes ?? 0)}
            </strong>
          </div>
        </div>

        {/* PC 백업 파일 업로드 복원 */}
        <form
          onSubmit={(e) => void handleUploadRestore(e)}
          className="lx-card p-5 space-y-3.5"
          style={{ border: '1px solid var(--ux-line)' }}
        >
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
                PC 백업 파일 복원 (Upload &amp; Restore)
              </h2>
              <p className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
                복원 직전 현재 데이터는 <strong>자동 안전본(pre-restore)</strong>으로 먼저 저장됩니다.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.gz,.enc"
            onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
            className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:cursor-pointer"
            style={{ color: 'var(--ux-ink-muted)' }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="password"
              value={uploadPin}
              onChange={(e) => setUploadPin(e.target.value)}
              placeholder="사장님 PIN 재입력 (필수)"
              className="px-3 py-2 rounded-lg text-xs outline-none"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink)',
                border: '1px solid var(--ux-line)',
              }}
            />
            <input
              type="password"
              value={uploadPassphrase}
              onChange={(e) => setUploadPassphrase(e.target.value)}
              placeholder=".enc 복호화 키 (변경 시만 입력)"
              className="px-3 py-2 rounded-lg text-xs outline-none"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink)',
                border: '1px solid var(--ux-line)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={uploadingRestore || !uploadFile}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-45"
            style={{
              background: 'rgba(245,158,11,0.18)',
              color: '#fbbf24',
              border: '1px solid rgba(245,158,11,0.4)',
            }}
          >
            <RotateCcw className={`w-3.5 h-3.5 ${uploadingRestore ? 'animate-spin' : ''}`} />
            {uploadingRestore ? '검증 및 복원 중...' : '선택 파일로 안전 복원 실행 (Restore)'}
          </button>
        </form>
      </div>

      {/* 로컬 스냅샷 보관함 (/data/backups/) */}
      <div className="lx-card p-5 space-y-4" style={{ border: '1px solid var(--ux-line)' }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
                로컬 스냅샷 보관함 (Local Snapshots · 30일)
              </h2>
              <p className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
                실수로 재고·출고·직원 데이터를 삭제해도 원하는 시점으로 1초 복원할 수 있습니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRunBackup(false)}
            disabled={runningBackup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{
              background: 'var(--ux-surface-2)',
              color: 'var(--ux-ink)',
              border: '1px solid var(--ux-line)',
            }}
          >
            <FileArchive className="w-3.5 h-3.5" />
            로컬 스냅샷만 생성
          </button>
        </div>

        {!overview || overview.localSnapshots.length === 0 ? (
          <div
            className="text-center py-8 rounded-xl text-sm"
            style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-muted)' }}
          >
            아직 생성된 로컬 스냅샷이 없습니다. 우측 상단{' '}
            <strong style={{ color: 'var(--ux-ink)' }}>[지금 백업 실행]</strong>을 눌러 첫 백업을
            만들어 보세요.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-muted)' }}
                >
                  <th className="py-2.5 pr-3 font-semibold">구분 (Type)</th>
                  <th className="py-2.5 px-3 font-semibold">파일명 (File)</th>
                  <th className="py-2.5 px-3 font-semibold">생성 시각 (KST)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">용량 (Size)</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">작업 (Action)</th>
                </tr>
              </thead>
              <tbody>
                {overview.localSnapshots.map((item) => {
                  const badge = getTagBadge(item.tag);
                  return (
                    <tr
                      key={item.fileName}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--ux-line)' }}
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span
                          className="inline-block px-2 py-0.5 rounded-md font-semibold text-[11px]"
                          style={{ background: badge.bg, color: badge.color }}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td
                        className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap"
                        style={{ color: 'var(--ux-ink)' }}
                      >
                        {item.fileName}
                      </td>
                      <td
                        className="py-2.5 px-3 whitespace-nowrap"
                        style={{ color: 'var(--ux-ink-muted)' }}
                      >
                        {formatKstDateTime(item.createdAt)} ({item.ageDays === 0 ? '오늘' : `${item.ageDays}일 전`})
                      </td>
                      <td
                        className="py-2.5 px-3 text-right whitespace-nowrap font-mono"
                        style={{ color: 'var(--ux-ink)' }}
                      >
                        {formatBytes(item.byteSize)}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDownload({ file: item.fileName })}
                          disabled={downloadingKey !== null}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer"
                          style={{
                            background: 'var(--ux-surface-2)',
                            color: 'var(--ux-ink)',
                            border: '1px solid var(--ux-line)',
                          }}
                        >
                          <Download className="w-3 h-3" />
                          받기
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRestoreTarget(item);
                            setRestorePin('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                          style={{
                            background: 'rgba(245,158,11,0.14)',
                            color: '#fbbf24',
                            border: '1px solid rgba(245,158,11,0.35)',
                          }}
                        >
                          <RotateCcw className="w-3 h-3" />
                          복원
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 외부 저장소 환경변수 5종 비비밀 자가진단 & 도메인/알림 가이드 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* R2 / S3 자가진단 */}
        <div className="lx-card p-5 space-y-4" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-indigo-400" />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
                  외부 백업 환경변수 자가진단 (R2 / S3 Env)
                </h2>
                <p className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
                  원본 비밀값은 절대 표시되지 않으며 형식·길이·끝 4자리만 안전하게 검증합니다.
                </p>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap"
              style={{
                background: storage?.configured ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)',
                color: storage?.configured ? '#10b981' : '#f59e0b',
              }}
            >
              {storage?.configured ? '연결 완료' : '설정 대기'}
            </span>
          </div>

          <div className="space-y-2">
            {diagEntries.map(([key, diag]) => {
              const meta = ENV_META[key] || { labelKo: key, labelEn: key, hint: '' };
              const stateColor = diag.formatOk
                ? '#10b981'
                : diag.configured
                  ? '#f59e0b'
                  : '#94a3b8';
              return (
                <div
                  key={key}
                  className="p-3 rounded-xl flex flex-col gap-1"
                  style={{
                    background: 'var(--ux-surface-2)',
                    border: '1px solid var(--ux-line)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ background: stateColor }}
                      />
                      <span className="font-mono text-xs font-semibold truncate" style={{ color: 'var(--ux-ink)' }}>
                        {key}
                      </span>
                      <span className="text-[11px] hidden sm:inline" style={{ color: 'var(--ux-ink-muted)' }}>
                        {meta.labelKo}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] whitespace-nowrap" style={{ color: stateColor }}>
                      {diag.configured
                        ? `${diag.masked || '••••'} (${diag.length}자)`
                        : '미설정'}
                    </span>
                  </div>
                  {diag.warning && (
                    <div className="text-[11px] pl-4" style={{ color: 'var(--ux-ink-muted)' }}>
                      {diag.warning}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 도메인 · 헬스체크 마무리 체크리스트 */}
        <div className="lx-card p-5 space-y-4" style={{ border: '1px solid var(--ux-line)' }}>
          <div className="flex items-center gap-2.5">
            <Globe2 className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
                도메인 · 무중단 모니터링 가이드 (Setup Guide)
              </h2>
              <p className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
                Cloudflare R2(월 10GB 무료) 및 UptimeRobot(5분 무료 장애 알림) 연동 안내
              </p>
            </div>
          </div>

          <div
            className="p-3.5 rounded-xl space-y-2"
            style={{ background: 'var(--ux-surface-2)', border: '1px solid var(--ux-line)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--ux-ink)' }}>
              1. 실시간 헬스체크 URL (Health Check Endpoint)
            </div>
            <div className="flex items-center justify-between gap-2">
              <code
                className="text-[11px] px-2.5 py-1.5 rounded-lg flex-1 truncate"
                style={{ background: 'var(--ux-surface)', color: 'var(--ux-ink)' }}
              >
                {overview?.domainInfo.healthUrl || 'https://www.onnurild.com/api/health'}
              </code>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'health',
                    overview?.domainInfo.healthUrl || 'https://www.onnurild.com/api/health'
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0"
                style={{
                  background: 'var(--ux-accent-soft)',
                  color: 'var(--ux-accent)',
                }}
              >
                {copiedId === 'health' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'health' ? '복사됨' : '복사'}
              </button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-muted)' }}>
              볼륨(<code>/data</code>)이나 원장 스냅샷 이상 시 HTTP 503을 반환합니다. UptimeRobot에 등록하면
              장애 시 이메일/텔레그램 알림을 무료로 받을 수 있습니다.
            </p>
          </div>

          <div
            className="p-3.5 rounded-xl space-y-1.5 text-xs"
            style={{ background: 'var(--ux-surface-2)', border: '1px solid var(--ux-line)' }}
          >
            <div className="font-semibold" style={{ color: 'var(--ux-ink)' }}>
              2. Cloudflare R2 외부 백업 연결 (옷장정리와 동일)
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[11px]" style={{ color: 'var(--ux-ink-muted)' }}>
              <li>Cloudflare → <strong>R2 Object Storage</strong> → 새 버킷 <code>onnurild-erp-backup</code> 생성</li>
              <li><strong>Manage R2 API Tokens</strong> → Object Read &amp; Write 권한 토큰 1개 발급</li>
              <li>Railway <code>수출재고관리</code> → <strong>Variables</strong>에 좌측 5종 키 저장 후 <strong>[지금 백업 실행]</strong> 클릭</li>
            </ol>
          </div>

          <div
            className="p-3.5 rounded-xl space-y-1.5 text-xs"
            style={{ background: 'var(--ux-surface-2)', border: '1px solid var(--ux-line)' }}
          >
            <div className="font-semibold" style={{ color: 'var(--ux-ink)' }}>
              3. Cloudflare 도메인 DNS 핵심 레코드 (onnurild.com)
            </div>
            <div className="font-mono text-[11px] space-y-1" style={{ color: 'var(--ux-ink-muted)' }}>
              <div>• CNAME <strong>www</strong> → <code>8elqrgf8.up.railway.app</code></div>
              <div>• CNAME <strong>@</strong> → <code>4gkiuit6.up.railway.app</code> (onnurild.com → www 자동이동)</div>
              <div className="font-sans pt-1">
                SSL/TLS는 <strong>Full (strict)</strong> 권장. 처음 인증서 발급 시{' '}
                <strong>DNS only(회색 구름)</strong>로 두고 발급 후 주황 구름으로 전환하세요.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 최근 백업 · 복원 실행 이력 */}
      <div className="lx-card p-5 space-y-4" style={{ border: '1px solid var(--ux-line)' }}>
        <h2 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
          최근 백업 · 복원 이력 (Recent Backup &amp; Restore Logs)
        </h2>
        {!overview || overview.recentRuns.length === 0 ? (
          <div
            className="text-center py-6 rounded-xl text-xs"
            style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-muted)' }}
          >
            아직 실행 이력이 없습니다.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-muted)' }}
                >
                  <th className="py-2 pr-3 font-semibold">일시 (KST)</th>
                  <th className="py-2 px-3 font-semibold">유형 (Trigger)</th>
                  <th className="py-2 px-3 font-semibold">대상 (Target)</th>
                  <th className="py-2 px-3 font-semibold">결과 (Status)</th>
                  <th className="py-2 px-3 font-semibold">파일 / 내용 (Object)</th>
                  <th className="py-2 px-3 font-semibold text-right">용량 (Size)</th>
                  <th className="py-2 px-3 font-semibold">해시 (SHA-256)</th>
                  <th className="py-2 pl-3 font-semibold text-right">소요 (ms)</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentRuns.map((run) => (
                  <tr
                    key={run.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--ux-line)' }}
                  >
                    <td className="py-2 pr-3 whitespace-nowrap" style={{ color: 'var(--ux-ink-muted)' }}>
                      {formatKstDateTime(run.createdAt)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap" style={{ color: 'var(--ux-ink)' }}>
                      {getTriggerLabel(run.triggerType)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px]" style={{ color: 'var(--ux-ink)' }}>
                      {run.storageTarget}
                      {run.encrypted ? ' 🔒' : ''}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold"
                        style={{
                          background:
                            run.status === 'SUCCESS'
                              ? 'rgba(16,185,129,0.14)'
                              : 'rgba(239,68,68,0.14)',
                          color: run.status === 'SUCCESS' ? '#10b981' : '#ef4444',
                        }}
                      >
                        {run.status === 'SUCCESS' ? '성공 (OK)' : '실패 (FAIL)'}
                      </span>
                    </td>
                    <td className="py-2 px-3 max-w-[280px]">
                      <div className="truncate font-mono text-[11px]" style={{ color: 'var(--ux-ink)' }}>
                        {run.objectKey || '—'}
                      </div>
                      {(run.errorMessage || run.summary) && (
                        <div
                          className="truncate text-[11px]"
                          style={{ color: run.errorMessage ? '#f87171' : 'var(--ux-ink-muted)' }}
                          title={run.errorMessage || run.summary || undefined}
                        >
                          {run.errorMessage || run.summary}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap font-mono" style={{ color: 'var(--ux-ink)' }}>
                      {formatBytes(run.byteSize)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px]" style={{ color: 'var(--ux-ink-muted)' }}>
                      {run.sha256Short || '—'}
                    </td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap font-mono" style={{ color: 'var(--ux-ink-muted)' }}>
                      {run.durationMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 로컬 스냅샷 복원 확인 모달 */}
      {restoreTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => !restoring && setRestoreTarget(null)}
        >
          <form
            onSubmit={(e) => void handleConfirmLocalRestore(e)}
            onClick={(e) => e.stopPropagation()}
            className="lx-card w-full max-w-md p-6 space-y-4"
            style={{ border: '1px solid var(--ux-line)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: 'rgba(245,158,11,0.16)', color: '#f59e0b' }}
                >
                  <RotateCcw className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold" style={{ color: 'var(--ux-ink)' }}>
                    스냅샷 시점으로 복원 (Restore)
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--ux-ink-muted)' }}>
                    복원 직전 현재 상태가 안전본으로 자동 저장됩니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={restoring}
                onClick={() => setRestoreTarget(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-3 rounded-xl text-xs space-y-1"
              style={{ background: 'var(--ux-surface-2)', border: '1px solid var(--ux-line)' }}
            >
              <div className="font-mono font-semibold" style={{ color: 'var(--ux-ink)' }}>
                {restoreTarget.fileName}
              </div>
              <div style={{ color: 'var(--ux-ink-muted)' }}>
                생성: {formatKstDateTime(restoreTarget.createdAt)} · 크기:{' '}
                {formatBytes(restoreTarget.byteSize)}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold block" style={{ color: 'var(--ux-ink)' }}>
                사장님(OWNER) 보안 비밀번호 재확인
              </label>
              <input
                type="password"
                autoFocus
                required
                value={restorePin}
                onChange={(e) => setRestorePin(e.target.value)}
                placeholder="보안 PIN 입력"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink)',
                  border: '1px solid var(--ux-line)',
                }}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={restoring}
                onClick={() => setRestoreTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink)',
                  border: '1px solid var(--ux-line)',
                }}
              >
                취소 (Cancel)
              </button>
              <button
                type="submit"
                disabled={restoring || !restorePin.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 cursor-pointer disabled:opacity-50"
              >
                {restoring ? '복원 진행 중...' : '안전 복원 실행'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
