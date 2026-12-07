import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import type { NextRequest } from 'next/server';
import {
  listInquiries,
  replaceAllInquiries,
  type WebsiteInquiry,
} from '@/lib/server/inquiry-store';
import {
  commitServerSnapshot,
  getServerSnapshot,
} from '@/lib/server/lan-state-hub';
import type { AuditLogEntry, BaleSyncStateSnapshot } from '@/types/balesync';
import type {
  BackupArchiveCounts,
  BackupOverviewResponse,
  BackupRunItem,
  BackupStorageTarget,
  BackupTriggerType,
  EnvDiagItem,
  ExternalStorageProvider,
  LocalBackupFileItem,
  ServerHealthReport,
} from '@/types/backup';

export type {
  BackupArchiveCounts,
  BackupOverviewResponse,
  BackupRunItem,
  BackupStorageTarget,
  BackupTriggerType,
  EnvDiagItem,
  ExternalStorageProvider,
  LocalBackupFileItem,
  ServerHealthReport,
};

/**
 * 온누리LD무역 (BaleSync ERP) — 3중 암호화 백업 · 무중단 복구 · 자가진단 엔진
 *
 * [설계 의도]
 * 1. 외부 AWS SDK 없이 Node.js 내장(node:crypto, node:zlib, node:https)만 사용해
 *    패키지 취약점·번들 비대화를 방지하고, '옷장정리' 검증 SigV4 서명 규칙을 그대로 이식했습니다.
 * 2. 온누리LD무역의 단일 진실 공급원(SSOT)인 영속 볼륨(/data)의 JSON 2종
 *    (.balesync-data.json + .balesync-inquiries.json)을 하나의 무결성 아카이브로 묶어
 *    1차 로컬 30일 롤링(/data/backups/) + 2차 외부 R2/S3 AES-256-GCM 암호화 + 3차 PC 다운로드로 보호합니다.
 * 3. 복원 직전에는 항상 현재 운영 데이터를 pre-restore 스냅샷으로 먼저 보관하고,
 *    commitServerSnapshot(..., { forceReset: true })를 통해 SSE 연결된 모든 PC·현장 기기에 즉시 전파합니다.
 */

const gzipAsync = promisify(zlib.gzip);
const gunzipAsync = promisify(zlib.gunzip);

/** AES-256-GCM 봉투 매직 헤더 (8바이트 고정: BaleSync Backup v1) */
const ENVELOPE_MAGIC = Buffer.from('BLSBK1\0\0', 'ascii');
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KDF_SALT = 'onnurild-balesync-backup-salt-v1';

const ARCHIVE_FORMAT = 'balesync-backup-v1' as const;
export const LOCAL_RETENTION_DAYS = 30;
const LOCAL_MAX_FILES = 60;
const MAX_RUN_HISTORY = 200;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB 안전 상한

/** 경로 탐색(../) 차단을 위한 엄격한 로컬 백업 파일명 정규식 */
const LOCAL_BACKUP_FILENAME_RE = /^balesync-\d{8}-\d{6}-[a-z-]{3,16}\.json\.gz$/;

export interface ExternalStorageConfig {
  configured: boolean;
  provider: ExternalStorageProvider;
  endpoint: string | null;
  host: string | null;
  port: number | null;
  bucketName: string | null;
  accessKeyId: string | null;
  secretAccessKey: string | null;
  region: string;
  keyPrefix: string;
  hasDedicatedEncryptionKey: boolean;
}

export interface BaleSyncBackupArchive {
  format: typeof ARCHIVE_FORMAT;
  createdAt: string;
  service: 'balesync-erp';
  organizationName: string;
  counts: BackupArchiveCounts;
  snapshot: BaleSyncStateSnapshot;
  inquiries: WebsiteInquiry[];
}

declare global {
  // eslint-disable-next-line no-var
  var __balesyncBackupSchedulerStarted: boolean | undefined;
  // eslint-disable-next-line no-var
  var __balesyncBackupTimer: ReturnType<typeof setTimeout> | undefined;
  // eslint-disable-next-line no-var
  var __balesyncBackupInFlight: boolean | undefined;
}

/**
 * 데이터 저장 디렉터리를 동적으로 조회합니다 (기본: process.env.BALESYNC_DATA_DIR 또는 cwd).
 */
export function getDataDir(): string {
  return process.env.BALESYNC_DATA_DIR?.trim() || process.cwd();
}

function getBackupDir(): string {
  return path.join(getDataDir(), 'backups');
}

function getRunHistoryPath(): string {
  return path.join(getDataDir(), '.balesync-backup-runs.json');
}

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function writeAtomic(filePath: string, data: Buffer | string): void {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, data);
  fs.renameSync(tmpPath, filePath);
}

/**
 * Railway Variables 복사·붙여넣기 시 실수로 섞이는 앞뒤 따옴표,
 * 보이지 않는 공백(\u200B/\uFEFF), 줄바꿈(\r/\n)을 자동 제거합니다.
 */
export function sanitizeEnvSecret(raw?: string): string {
  let s = String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n]+/g, '')
    .trim();
  while (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * Cloudflare R2 Account ID 칸에 실수로 전체 URL을 붙여넣은 경우 Account ID만 추출합니다.
 */
export function normalizeR2AccountId(raw?: string): string {
  const cleaned = sanitizeEnvSecret(raw);
  if (!cleaned) return '';
  const urlMatch = cleaned.match(/^https?:\/\/([a-fA-F0-9]+)\.(?:[a-z]+\.)?r2\.cloudflarestorage\.com/i);
  if (urlMatch?.[1]) return urlMatch[1].toLowerCase();
  return cleaned.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
}

function maskSecret(val: string): string | null {
  if (!val) return null;
  if (val.length < 8) return '••••';
  return `••••${val.slice(-4)}`;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

/** 상수 시간 문자열 비교 (PIN·Cron 시크릿 타이밍 공격 방지) */
function timingSafeEqualStr(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a, 'utf8').digest();
  const db = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(da, db);
}

/**
 * 사장님(OWNER) 전용 PIN 검증 결과
 * - 백업 파일에는 급여·손익·바이어 연락처·보안 PIN이 포함되므로 STAFF(직원) 계정은 403 차단합니다.
 */
export function verifyOwnerAccess(req: NextRequest): {
  ok: boolean;
  status: 200 | 401 | 403;
  error?: string;
} {
  const supplied = req.headers.get('x-admin-pin')?.trim() ?? '';
  if (!supplied) {
    return {
      ok: false,
      status: 401,
      error: '사장님(OWNER) 보안 인증이 필요합니다. (Unauthorized)',
    };
  }
  const snap = getServerSnapshot();
  const ownerPin = snap.organization?.security_pin?.trim() || '1234';
  const staffPin = snap.organization?.staff_pin?.trim() || '0000';

  if (timingSafeEqualStr(supplied, ownerPin)) {
    return { ok: true, status: 200 };
  }
  if (timingSafeEqualStr(supplied, staffPin)) {
    return {
      ok: false,
      status: 403,
      error: '백업·복원은 사장님(OWNER) 계정 전용 기능입니다. (Forbidden)',
    };
  }
  return {
    ok: false,
    status: 401,
    error: '사장님 보안 비밀번호가 올바르지 않습니다. (Invalid PIN)',
  };
}

/** 외부 Cron 호출용 선택 시크릿 검증 (`BACKUP_CRON_SECRET`) */
export function verifyCronSecret(req: NextRequest): boolean {
  const expected = sanitizeEnvSecret(process.env.BACKUP_CRON_SECRET);
  if (!expected || expected.length < 12) return false;
  const headerSecret = sanitizeEnvSecret(req.headers.get('x-cron-secret') || '');
  if (headerSecret && timingSafeEqualStr(headerSecret, expected)) return true;
  const auth = req.headers.get('authorization')?.trim() || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const token = sanitizeEnvSecret(auth.slice(7));
    if (token && timingSafeEqualStr(token, expected)) return true;
  }
  return false;
}

/** scrypt 기반 AES-256 키 파생 */
export function deriveAes256Key(passphrase: string): Buffer {
  const normalized = sanitizeEnvSecret(passphrase);
  if (!normalized) {
    throw new Error('백업 암호화 키(passphrase)가 비어 있습니다.');
  }
  return crypto.scryptSync(normalized, KDF_SALT, 32);
}

/** AES-256-GCM 암호화 봉투 생성 (`BLSBK1\0\0` + 12B IV + 16B AuthTag + Ciphertext) */
export function encryptBufferAes256Gcm(plain: Buffer, passphrase: string): Buffer {
  const key = deriveAes256Key(passphrase);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([ENVELOPE_MAGIC, iv, authTag, encrypted]);
}

/** AES-256-GCM 암호화 봉투 복호화 및 무결성 태그 검증 */
export function decryptBufferAes256Gcm(envelope: Buffer, passphrase: string): Buffer {
  const minLen = ENVELOPE_MAGIC.length + IV_LENGTH + AUTH_TAG_LENGTH;
  if (!Buffer.isBuffer(envelope) || envelope.length < minLen) {
    throw new Error('유효하지 않은 백업 암호화 파일 형식입니다.');
  }
  const magic = envelope.subarray(0, ENVELOPE_MAGIC.length);
  if (!magic.equals(ENVELOPE_MAGIC)) {
    throw new Error('온누리LD 백업 암호화 헤더(BLSBK1)가 일치하지 않습니다.');
  }

  const ivStart = ENVELOPE_MAGIC.length;
  const tagStart = ivStart + IV_LENGTH;
  const dataStart = tagStart + AUTH_TAG_LENGTH;

  const iv = envelope.subarray(ivStart, tagStart);
  const authTag = envelope.subarray(tagStart, dataStart);
  const ciphertext = envelope.subarray(dataStart);

  try {
    const key = deriveAes256Key(passphrase);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error(
      '복호화에 실패했습니다. 암호화 키(BACKUP_ENCRYPTION_KEY)가 다르거나 파일이 손상되었습니다.'
    );
  }
}

/** 암호화 패스프레이즈 반환 (전용 키 미설정 시 PIN 변경과 무관한 안정 폴백 제공) */
export function getActiveEncryptionPassphrase(): {
  passphrase: string;
  hasDedicatedKey: boolean;
} {
  const dedicated = sanitizeEnvSecret(process.env.BACKUP_ENCRYPTION_KEY);
  if (dedicated.length >= 16) {
    return { passphrase: dedicated, hasDedicatedKey: true };
  }
  if (dedicated.length > 0) {
    return { passphrase: dedicated, hasDedicatedKey: false };
  }
  // 전용 키를 아직 넣지 않은 초기 단계용 안정 폴백 (서비스 ID 기반, PIN 변경에 영향 없음)
  const serviceSeed =
    sanitizeEnvSecret(process.env.RAILWAY_SERVICE_ID) || 'onnurild-balesync-local-fallback';
  return {
    passphrase: `balesync-fallback-${serviceSeed}-v1`,
    hasDedicatedKey: false,
  };
}

/**
 * 외부 S3 호환 백업 저장소 설정 조회
 * - 1순위: Cloudflare R2 (`R2_ACCOUNT_ID` / `R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`)
 * - 2순위: Railway 자체 S3 Bucket (`ENDPOINT`, `BUCKET`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY`)
 */
export function getExternalStorageConfig(): ExternalStorageConfig {
  const r2AccountId = normalizeR2AccountId(process.env.R2_ACCOUNT_ID);
  const r2EndpointRaw = sanitizeEnvSecret(process.env.R2_ENDPOINT);
  const r2Bucket = sanitizeEnvSecret(process.env.R2_BUCKET_NAME);
  const r2Access = sanitizeEnvSecret(process.env.R2_ACCESS_KEY_ID);
  const r2Secret = sanitizeEnvSecret(process.env.R2_SECRET_ACCESS_KEY);
  const r2Region = sanitizeEnvSecret(process.env.R2_REGION) || 'auto';
  const keyPrefix =
    sanitizeEnvSecret(process.env.R2_PREFIX || process.env.BACKUP_KEY_PREFIX).replace(
      /^\/+|\/+$/g,
      ''
    ) || 'onnurild';

  const { hasDedicatedKey } = getActiveEncryptionPassphrase();

  const hasAnyR2 = Boolean(r2AccountId || r2EndpointRaw || r2Bucket || r2Access || r2Secret);

  // 1순위: Cloudflare R2 (또는 명시적 R2_ENDPOINT)
  if (hasAnyR2) {
    const endpoint =
      r2EndpointRaw || (r2AccountId ? `https://${r2AccountId}.r2.cloudflarestorage.com` : '');
    let host: string | null = null;
    let port: number | null = null;
    if (endpoint) {
      try {
        const u = new URL(endpoint);
        host = u.hostname.toLowerCase();
        port = u.port ? Number(u.port) : null;
      } catch {
        host = null;
      }
    }
    const configured = Boolean(host && r2Bucket && r2Access && r2Secret);
    return {
      configured,
      provider: 'CLOUDFLARE_R2',
      endpoint: endpoint || null,
      host,
      port,
      bucketName: r2Bucket || null,
      accessKeyId: r2Access || null,
      secretAccessKey: r2Secret || null,
      region: r2Region,
      keyPrefix,
      hasDedicatedEncryptionKey: hasDedicatedKey,
    };
  }

  // 2순위: Railway S3 Bucket 자동 주입 변수
  const s3Endpoint = sanitizeEnvSecret(process.env.ENDPOINT);
  const s3Bucket = sanitizeEnvSecret(process.env.BUCKET);
  const s3Access = sanitizeEnvSecret(process.env.ACCESS_KEY_ID);
  const s3Secret = sanitizeEnvSecret(process.env.SECRET_ACCESS_KEY);
  const s3Region = sanitizeEnvSecret(process.env.REGION) || 'auto';

  if (s3Endpoint || s3Bucket || s3Access || s3Secret) {
    let host: string | null = null;
    let port: number | null = null;
    if (s3Endpoint) {
      try {
        const u = new URL(s3Endpoint);
        host = u.hostname.toLowerCase();
        port = u.port ? Number(u.port) : null;
      } catch {
        host = null;
      }
    }
    return {
      configured: Boolean(host && s3Bucket && s3Access && s3Secret),
      provider: 'RAILWAY_S3',
      endpoint: s3Endpoint || null,
      host,
      port,
      bucketName: s3Bucket || null,
      accessKeyId: s3Access || null,
      secretAccessKey: s3Secret || null,
      region: s3Region,
      keyPrefix,
      hasDedicatedEncryptionKey: hasDedicatedKey,
    };
  }

  return {
    configured: false,
    provider: 'NONE',
    endpoint: null,
    host: null,
    port: null,
    bucketName: null,
    accessKeyId: null,
    secretAccessKey: null,
    region: 'auto',
    keyPrefix,
    hasDedicatedEncryptionKey: hasDedicatedKey,
  };
}

/**
 * 환경변수 5종 비비밀 자가진단 (원본 비밀값은 절대 반환하지 않음)
 */
export function buildEnvDiagnostics(): Record<string, EnvDiagItem> {
  const cfg = getExternalStorageConfig();
  const isRailwayS3 = cfg.provider === 'RAILWAY_S3';

  const accountRaw = sanitizeEnvSecret(process.env.R2_ACCOUNT_ID);
  const accountNorm = normalizeR2AccountId(accountRaw);
  const endpointRaw = sanitizeEnvSecret(
    isRailwayS3 ? process.env.ENDPOINT : process.env.R2_ENDPOINT
  );
  const bucketRaw = sanitizeEnvSecret(
    isRailwayS3 ? process.env.BUCKET : process.env.R2_BUCKET_NAME
  );
  const accessRaw = sanitizeEnvSecret(
    isRailwayS3 ? process.env.ACCESS_KEY_ID : process.env.R2_ACCESS_KEY_ID
  );
  const secretRaw = sanitizeEnvSecret(
    isRailwayS3 ? process.env.SECRET_ACCESS_KEY : process.env.R2_SECRET_ACCESS_KEY
  );
  const encRaw = sanitizeEnvSecret(process.env.BACKUP_ENCRYPTION_KEY);

  const accountConfigured = Boolean(accountNorm || endpointRaw);
  const accountHexOk = isRailwayS3
    ? Boolean(cfg.host)
    : endpointRaw
      ? Boolean(cfg.host)
      : /^[a-f0-9]{32}$/i.test(accountNorm);

  const bucketOk = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucketRaw);
  const accessOk = accessRaw.length >= 16 && !/\s/.test(accessRaw);
  const secretOk = secretRaw.length >= 32 && !/\s/.test(secretRaw);
  const encOk = encRaw.length >= 16;

  return {
    R2_ACCOUNT_ID: {
      configured: accountConfigured,
      masked: accountNorm ? maskSecret(accountNorm) : endpointRaw ? maskSecret(endpointRaw) : null,
      length: accountNorm ? accountNorm.length : endpointRaw.length,
      formatOk: accountConfigured && accountHexOk,
      warning: !accountConfigured
        ? 'Cloudflare R2 우측 상단 Account ID(32자)를 입력하세요.'
        : !accountHexOk
          ? '보통 32자리 16진수 ID입니다. 오타나 공백을 확인하세요.'
          : null,
    },
    R2_BUCKET_NAME: {
      configured: Boolean(bucketRaw),
      masked: bucketRaw || null, // 버킷명은 비비밀 식별자
      length: bucketRaw.length,
      formatOk: Boolean(bucketRaw) && bucketOk,
      warning: !bucketRaw
        ? '예: onnurild-erp-backup 버킷 이름을 입력하세요.'
        : !bucketOk
          ? '소문자·숫자·하이픈(-) 조합(3~63자)만 허용됩니다.'
          : null,
    },
    R2_ACCESS_KEY_ID: {
      configured: Boolean(accessRaw),
      masked: maskSecret(accessRaw),
      length: accessRaw.length,
      formatOk: Boolean(accessRaw) && accessOk,
      warning: !accessRaw
        ? 'R2 API Token(Object Read & Write)의 Access Key ID를 입력하세요.'
        : !accessOk
          ? '키 길이가 짧거나 공백이 포함되어 있습니다.'
          : null,
    },
    R2_SECRET_ACCESS_KEY: {
      configured: Boolean(secretRaw),
      masked: maskSecret(secretRaw),
      length: secretRaw.length,
      formatOk: Boolean(secretRaw) && secretOk,
      warning: !secretRaw
        ? 'R2 API Token 발급 시 1회 표시되는 Secret Access Key를 입력하세요.'
        : !secretOk
          ? 'Secret Key 길이가 짧거나 공백이 포함되어 있습니다.'
          : null,
    },
    BACKUP_ENCRYPTION_KEY: {
      configured: Boolean(encRaw),
      masked: maskSecret(encRaw),
      length: encRaw.length,
      formatOk: encOk,
      warning: !encRaw
        ? '16자 이상 전용 암호화 비밀번호를 설정하면 외부 유출 시에도 열람이 불가능합니다.'
        : !encOk
          ? `현재 ${encRaw.length}자입니다. 보안을 위해 16자 이상을 권장합니다.`
          : null,
    },
  };
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3CanonicalUri(bucket: string, objectKey: string): string {
  const parts = [bucket, ...objectKey.split('/').filter(Boolean)].map(encodeRfc3986);
  return `/${parts.join('/')}`;
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

/**
 * AWS SigV4 PUT 헤더 서명
 * - '옷장정리' 실전 검증 규칙: 중간 프록시 헤더 변형으로 인한 R2 403(SignatureDoesNotMatch)을
 *   원천 차단하기 위해 `host;x-amz-content-sha256;x-amz-date` 최소 3종만 서명합니다.
 */
export function signAwsV4PutRequest(params: {
  host: string;
  canonicalUri: string;
  payloadSha256: string;
  contentType: string;
  accessKeyId: string;
  secretAccessKey: string;
  region?: string;
  now?: Date;
}): Record<string, string> {
  const region = params.region || 'auto';
  const service = 's3';
  const normalizedHost = params.host.trim().toLowerCase();
  const { amzDate, dateStamp } = formatAmzDate(params.now || new Date());

  const canonicalHeaders =
    `host:${normalizedHost}\n` +
    `x-amz-content-sha256:${params.payloadSha256}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    params.canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    params.payloadSha256,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign, 'utf8')
    .digest('hex');

  return {
    'Content-Type': params.contentType,
    'x-amz-content-sha256': params.payloadSha256,
    'x-amz-date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

function parseS3ErrorXml(statusCode: number, body: string): string {
  const code = body.match(/<Code>([^<]+)<\/Code>/i)?.[1]?.trim();
  const message = body.match(/<Message>([^<]+)<\/Message>/i)?.[1]?.trim();

  if (code === 'SignatureDoesNotMatch') {
    return 'R2/S3 서명 불일치(403): R2_SECRET_ACCESS_KEY 오타나 앞뒤 공백을 확인하세요.';
  }
  if (code === 'InvalidAccessKeyId') {
    return 'R2/S3 Access Key ID 오류(403): R2_ACCESS_KEY_ID 값을 다시 확인하세요.';
  }
  if (code === 'NoSuchBucket') {
    return '지정한 버킷을 찾을 수 없습니다(404): R2_BUCKET_NAME을 확인하세요.';
  }
  if (code === 'AccessDenied') {
    return '버킷 쓰기 권한 거부(403): API 토큰에 Object Read & Write 권한이 있는지 확인하세요.';
  }
  if (code || message) {
    return `HTTP ${statusCode} (${code || 'Error'}): ${message || '업로드 실패'}`;
  }
  return `외부 저장소 업로드 실패 (HTTP ${statusCode})`;
}

async function uploadBufferToExternalStorage(params: {
  config: ExternalStorageConfig;
  objectKey: string;
  body: Buffer;
  contentType: string;
}): Promise<{ sha256: string }> {
  const { config, objectKey, body, contentType } = params;
  if (
    !config.configured ||
    !config.host ||
    !config.bucketName ||
    !config.accessKeyId ||
    !config.secretAccessKey
  ) {
    throw new Error('외부 백업 저장소(R2/S3) 환경변수가 아직 모두 설정되지 않았습니다.');
  }

  const canonicalUri = encodeS3CanonicalUri(config.bucketName, objectKey);
  const payloadSha256 = sha256Hex(body);
  const hostHeader = config.port ? `${config.host}:${config.port}` : config.host;
  const headers = signAwsV4PutRequest({
    host: hostHeader,
    canonicalUri,
    payloadSha256,
    contentType,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
  });

  await new Promise<void>((resolve, reject) => {
    const req = https.request(
      {
        hostname: config.host!,
        port: config.port || 443,
        method: 'PUT',
        path: canonicalUri,
        headers: {
          ...headers,
          'Content-Length': String(body.length),
        },
        timeout: 25_000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const code = res.statusCode ?? 0;
          if (code >= 200 && code < 300) {
            resolve();
          } else {
            const text = Buffer.concat(chunks).toString('utf8').slice(0, 1200);
            reject(new Error(parseS3ErrorXml(code, text)));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('외부 저장소 업로드 시간 초과 (25초)'));
    });
    req.on('error', (err) => {
      reject(new Error(`외부 저장소 네트워크 오류: ${err.message}`));
    });
    req.write(body);
    req.end();
  });

  return { sha256: payloadSha256 };
}

/** KST 기준 타임스탬프 문자열 (YYYYMMDD-HHmmss) */
function formatKstFileStamp(date: Date = new Date()): {
  stamp: string;
  year: string;
  month: string;
  kstDateKey: string;
} {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = String(kst.getUTCFullYear());
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const mm = String(kst.getUTCMinutes()).padStart(2, '0');
  const ss = String(kst.getUTCSeconds()).padStart(2, '0');
  return {
    stamp: `${y}${m}${d}-${hh}${mm}${ss}`,
    year: y,
    month: m,
    kstDateKey: `${y}-${m}-${d}`,
  };
}

/** 다음 한국시간(KST) 03:00:00 자동 백업 시각 계산 */
export function getNextKstAutoBackupDate(now: Date = new Date()): Date {
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kst = new Date(kstMs);
  const targetKst = Date.UTC(
    kst.getUTCFullYear(),
    kst.getUTCMonth(),
    kst.getUTCDate(),
    3,
    0,
    0,
    0
  );
  const nextKstMs = targetKst <= kstMs ? targetKst + 24 * 60 * 60 * 1000 : targetKst;
  return new Date(nextKstMs - 9 * 60 * 60 * 1000);
}

function readRunHistory(): BackupRunItem[] {
  try {
    const filePath = getRunHistoryPath();
    if (!fs.existsSync(filePath)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is BackupRunItem =>
        Boolean(row) && typeof row === 'object' && typeof (row as BackupRunItem).id === 'string'
    );
  } catch {
    return [];
  }
}

export function appendBackupRun(
  entry: Omit<BackupRunItem, 'id' | 'createdAt'> & { createdAt?: string }
): BackupRunItem {
  const item: BackupRunItem = {
    ...entry,
    id: `bk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    createdAt: entry.createdAt || new Date().toISOString(),
  };
  try {
    const prev = readRunHistory();
    const next = [item, ...prev].slice(0, MAX_RUN_HISTORY);
    writeAtomic(getRunHistoryPath(), JSON.stringify(next, null, 2));
  } catch {
    // 디스크 쓰기 실패 시 호출 흐름을 중단하지 않음
  }
  return item;
}

/** 현재 live ERP 스냅샷 + 홈페이지 문의함 통합 아카이브 생성 */
export function buildBackupArchive(): BaleSyncBackupArchive {
  const snapshot = getServerSnapshot();
  const inquiries = listInquiries();
  return {
    format: ARCHIVE_FORMAT,
    createdAt: new Date().toISOString(),
    service: 'balesync-erp',
    organizationName: snapshot.organization?.name || '온누리엘디 무역 (Onnuri LD Trading)',
    counts: {
      items: snapshot.items.length,
      ledger: snapshot.ledger.length,
      shipments: snapshot.shipments.length,
      devices: snapshot.devices.length,
      employees: snapshot.employees?.length ?? 0,
      attendanceRecords: snapshot.attendanceRecords?.length ?? 0,
      leaveRecords: snapshot.leaveRecords?.length ?? 0,
      calendarMemos: snapshot.calendarMemos?.length ?? 0,
      financeEntries: snapshot.financeEntries?.length ?? 0,
      auditLogs: snapshot.auditLogs?.length ?? 0,
      inquiries: inquiries.length,
    },
    snapshot,
    inquiries,
  };
}

/** PC 수동 다운로드용 페이로드 생성 (json / gz / enc) */
export async function buildDownloadPayload(format: 'json' | 'gz' | 'enc'): Promise<{
  buffer: Buffer;
  fileName: string;
  contentType: string;
  sha256: string;
  encrypted: boolean;
  counts: BackupArchiveCounts;
}> {
  const archive = buildBackupArchive();
  const { stamp } = formatKstFileStamp();
  const jsonBuf = Buffer.from(JSON.stringify(archive, null, 2), 'utf8');

  if (format === 'json') {
    return {
      buffer: jsonBuf,
      fileName: `onnurild-balesync-${stamp}.json`,
      contentType: 'application/json; charset=utf-8',
      sha256: sha256Hex(jsonBuf),
      encrypted: false,
      counts: archive.counts,
    };
  }

  const gzBuf = await gzipAsync(jsonBuf, { level: 6 });
  if (format === 'gz') {
    return {
      buffer: gzBuf,
      fileName: `onnurild-balesync-${stamp}.json.gz`,
      contentType: 'application/gzip',
      sha256: sha256Hex(gzBuf),
      encrypted: false,
      counts: archive.counts,
    };
  }

  const { passphrase } = getActiveEncryptionPassphrase();
  const encBuf = encryptBufferAes256Gcm(gzBuf, passphrase);
  return {
    buffer: encBuf,
    fileName: `onnurild-balesync-${stamp}.json.gz.enc`,
    contentType: 'application/octet-stream',
    sha256: sha256Hex(encBuf),
    encrypted: true,
    counts: archive.counts,
  };
}

/** 로컬 롤링 스냅샷 목록 조회 (최신순) */
export function listLocalSnapshots(): LocalBackupFileItem[] {
  const dir = getBackupDir();
  if (!fs.existsSync(dir)) return [];

  const nowMs = Date.now();
  const entries = fs.readdirSync(dir);
  const items: LocalBackupFileItem[] = [];

  for (const name of entries) {
    if (!LOCAL_BACKUP_FILENAME_RE.test(name)) continue;
    try {
      const stat = fs.statSync(path.join(dir, name));
      if (!stat.isFile()) continue;
      const tagMatch = name.match(/^balesync-\d{8}-\d{6}-([a-z-]+)\.json\.gz$/);
      const createdMs = stat.mtimeMs;
      items.push({
        fileName: name,
        tag: tagMatch?.[1] || 'manual',
        byteSize: stat.size,
        createdAt: new Date(createdMs).toISOString(),
        ageDays: Math.max(0, Math.floor((nowMs - createdMs) / (24 * 60 * 60 * 1000))),
      });
    } catch {
      // 개별 파일 조회 실패 무시
    }
  }

  return items.sort((a, b) => b.fileName.localeCompare(a.fileName));
}

/** 30일 경과 또는 최대 60개 초과 로컬 백업 자동 정리 */
export function pruneOldLocalSnapshots(): number {
  const dir = getBackupDir();
  if (!fs.existsSync(dir)) return 0;

  const list = listLocalSnapshots();
  const cutoffMs = Date.now() - LOCAL_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;

  list.forEach((item, index) => {
    const fileMs = Date.parse(item.createdAt);
    const expired = Number.isFinite(fileMs) && fileMs < cutoffMs;
    const overLimit = index >= LOCAL_MAX_FILES;
    // 최소 최신 3개는 항상 보존
    if (index >= 3 && (expired || overLimit)) {
      try {
        fs.unlinkSync(path.join(dir, item.fileName));
        removed += 1;
      } catch {
        // 삭제 실패 무시
      }
    }
  });

  return removed;
}

/** 안전한 로컬 스냅샷 파일 읽기 (path traversal 차단) */
export function readLocalSnapshotFile(fileName: string): Buffer {
  const trimmed = fileName.trim();
  if (!LOCAL_BACKUP_FILENAME_RE.test(trimmed)) {
    throw new Error('허용되지 않은 백업 파일명입니다.');
  }
  const dir = path.resolve(getBackupDir());
  const fullPath = path.resolve(dir, trimmed);
  if (!fullPath.startsWith(dir + path.sep) || !fs.existsSync(fullPath)) {
    throw new Error('해당 로컬 백업 파일을 찾을 수 없습니다.');
  }
  return fs.readFileSync(fullPath);
}

/** 1차 로컬 스냅샷(.json.gz) 생성 */
export async function createLocalSnapshot(params: {
  tag: 'auto' | 'manual' | 'cron' | 'pre-restore';
  triggerType: BackupTriggerType;
  triggeredBy: string;
  recordRun?: boolean;
}): Promise<{
  fileName: string;
  gzBuffer: Buffer;
  sha256: string;
  counts: BackupArchiveCounts;
  run: BackupRunItem | null;
}> {
  const started = Date.now();
  const archive = buildBackupArchive();
  const jsonBuf = Buffer.from(JSON.stringify(archive), 'utf8');
  const gzBuffer = await gzipAsync(jsonBuf, { level: 6 });
  const sha256 = sha256Hex(gzBuffer);
  const { stamp } = formatKstFileStamp();
  const fileName = `balesync-${stamp}-${params.tag}.json.gz`;
  const targetPath = path.join(getBackupDir(), fileName);

  writeAtomic(targetPath, gzBuffer);
  const pruned = pruneOldLocalSnapshots();

  const summary = `품목 ${archive.counts.items} · 원장 ${archive.counts.ledger} · 출고 ${archive.counts.shipments} · 문의 ${archive.counts.inquiries}${pruned > 0 ? ` (만료 ${pruned}건 정리)` : ''}`;

  const run =
    params.recordRun === false
      ? null
      : appendBackupRun({
          triggerType: params.triggerType,
          storageTarget: 'LOCAL',
          status: 'SUCCESS',
          objectKey: fileName,
          byteSize: gzBuffer.length,
          sha256Short: sha256.slice(0, 12),
          encrypted: false,
          durationMs: Date.now() - started,
          triggeredBy: params.triggeredBy,
          summary,
          errorMessage: null,
        });

  return { fileName, gzBuffer, sha256, counts: archive.counts, run };
}

/**
 * 통합 백업 실행 (1차 로컬 롤링 + 2차 외부 R2/S3 AES-256-GCM 암호화 업로드)
 */
export async function runFullBackup(params: {
  triggerType: 'AUTO' | 'MANUAL' | 'CRON_API';
  triggeredBy: string;
  includeExternal?: boolean;
}): Promise<{
  ok: boolean;
  localRun: BackupRunItem;
  externalRun: BackupRunItem | null;
  externalSkippedReason: string | null;
}> {
  if (globalThis.__balesyncBackupInFlight) {
    throw new Error('이미 백업 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.');
  }
  globalThis.__balesyncBackupInFlight = true;

  try {
    const tag =
      params.triggerType === 'AUTO'
        ? 'auto'
        : params.triggerType === 'CRON_API'
          ? 'cron'
          : 'manual';

    // 1차: 로컬 영속 볼륨(/data/backups/) 스냅샷 생성
    let localResult: Awaited<ReturnType<typeof createLocalSnapshot>>;
    try {
      localResult = await createLocalSnapshot({
        tag,
        triggerType: params.triggerType,
        triggeredBy: params.triggeredBy,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '로컬 백업 저장 실패';
      const failedLocal = appendBackupRun({
        triggerType: params.triggerType,
        storageTarget: 'LOCAL',
        status: 'FAILED',
        objectKey: null,
        byteSize: 0,
        sha256Short: null,
        encrypted: false,
        durationMs: 0,
        triggeredBy: params.triggeredBy,
        summary: null,
        errorMessage: msg,
      });
      return {
        ok: false,
        localRun: failedLocal,
        externalRun: null,
        externalSkippedReason: '로컬 스냅샷 생성 실패로 외부 업로드를 중단했습니다.',
      };
    }

    const shouldUploadExternal = params.includeExternal !== false;
    const extCfg = getExternalStorageConfig();

    if (!shouldUploadExternal) {
      return {
        ok: true,
        localRun: localResult.run!,
        externalRun: null,
        externalSkippedReason: '로컬 스냅샷 전용 실행으로 요청되었습니다.',
      };
    }

    if (!extCfg.configured) {
      return {
        ok: true,
        localRun: localResult.run!,
        externalRun: null,
        externalSkippedReason:
          '외부 저장소(Cloudflare R2 / S3) 환경변수 5종이 아직 설정되지 않아 1차 로컬 백업만 완료되었습니다.',
      };
    }

    // 2차: AES-256-GCM 암호화 후 Cloudflare R2 또는 Railway S3 업로드
    const extStarted = Date.now();
    const { year, month } = formatKstFileStamp();
    const objectKey = `${extCfg.keyPrefix}/${year}/${month}/${localResult.fileName}.enc`;
    const target: BackupStorageTarget = extCfg.provider === 'RAILWAY_S3' ? 'S3' : 'R2';

    try {
      const { passphrase } = getActiveEncryptionPassphrase();
      const encBuf = encryptBufferAes256Gcm(localResult.gzBuffer, passphrase);
      const { sha256 } = await uploadBufferToExternalStorage({
        config: extCfg,
        objectKey,
        body: encBuf,
        contentType: 'application/octet-stream',
      });

      const extRun = appendBackupRun({
        triggerType: params.triggerType,
        storageTarget: target,
        status: 'SUCCESS',
        objectKey,
        byteSize: encBuf.length,
        sha256Short: sha256.slice(0, 12),
        encrypted: true,
        durationMs: Date.now() - extStarted,
        triggeredBy: params.triggeredBy,
        summary: `버킷 ${extCfg.bucketName} · AES-256-GCM 암호화 업로드 완료`,
        errorMessage: null,
      });

      return {
        ok: true,
        localRun: localResult.run!,
        externalRun: extRun,
        externalSkippedReason: null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '외부 업로드 실패';
      const failedExt = appendBackupRun({
        triggerType: params.triggerType,
        storageTarget: target,
        status: 'FAILED',
        objectKey,
        byteSize: 0,
        sha256Short: null,
        encrypted: true,
        durationMs: Date.now() - extStarted,
        triggeredBy: params.triggeredBy,
        summary: `버킷 ${extCfg.bucketName}`,
        errorMessage: msg,
      });
      return {
        ok: false,
        localRun: localResult.run!,
        externalRun: failedExt,
        externalSkippedReason: null,
      };
    }
  } finally {
    globalThis.__balesyncBackupInFlight = false;
  }
}

function isValidSnapshotCandidate(candidate: unknown): candidate is BaleSyncStateSnapshot {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<BaleSyncStateSnapshot>;
  return (
    typeof obj.version === 'number' &&
    Boolean(obj.organization && typeof obj.organization === 'object') &&
    Array.isArray(obj.items) &&
    Array.isArray(obj.devices) &&
    Array.isArray(obj.ledger) &&
    Array.isArray(obj.shipments)
  );
}

/**
 * `.json.gz.enc` / `.json.gz` / `.json` 버퍼를 자동 판별·복호화·검증해 파싱합니다.
 */
export async function parseBackupBuffer(
  rawBuffer: Buffer,
  customPassphrase?: string
): Promise<{
  snapshot: BaleSyncStateSnapshot;
  inquiries: WebsiteInquiry[] | null;
  sourceFormat: 'enc' | 'gz' | 'json';
  createdAt: string | null;
}> {
  if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) {
    throw new Error('백업 파일이 비어 있습니다.');
  }
  if (rawBuffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('백업 파일 용량이 50MB 상한을 초과했습니다.');
  }

  let working = rawBuffer;
  let sourceFormat: 'enc' | 'gz' | 'json' = 'json';

  // 1) AES-256-GCM 봉투 여부 확인 (`BLSBK1\0\0`)
  if (
    working.length >= ENVELOPE_MAGIC.length &&
    working.subarray(0, ENVELOPE_MAGIC.length).equals(ENVELOPE_MAGIC)
  ) {
    const pass =
      sanitizeEnvSecret(customPassphrase) || getActiveEncryptionPassphrase().passphrase;
    working = decryptBufferAes256Gcm(working, pass);
    sourceFormat = 'enc';
  }

  // 2) Gzip 매직 바이트 여부 확인 (0x1f 0x8b)
  if (working.length >= 2 && working[0] === 0x1f && working[1] === 0x8b) {
    try {
      working = await gunzipAsync(working);
      if (sourceFormat === 'json') sourceFormat = 'gz';
    } catch {
      throw new Error('Gzip 압축 해제에 실패했습니다. 손상된 백업 파일입니다.');
    }
  }

  // 3) JSON 파싱 및 스키마 검증
  let parsed: unknown;
  try {
    parsed = JSON.parse(working.toString('utf8'));
  } catch {
    throw new Error('JSON 형식이 올바르지 않습니다. 온누리LD 백업 파일인지 확인하세요.');
  }

  if (
    parsed &&
    typeof parsed === 'object' &&
    (parsed as Partial<BaleSyncBackupArchive>).format === ARCHIVE_FORMAT
  ) {
    const arch = parsed as Partial<BaleSyncBackupArchive>;
    if (!isValidSnapshotCandidate(arch.snapshot)) {
      throw new Error('아카이브 내부 ERP 스냅샷(stock_ledger 포함) 구조가 올바르지 않습니다.');
    }
    return {
      snapshot: arch.snapshot,
      inquiries: Array.isArray(arch.inquiries) ? arch.inquiries : null,
      sourceFormat,
      createdAt: typeof arch.createdAt === 'string' ? arch.createdAt : null,
    };
  }

  // 레거시 raw BaleSyncStateSnapshot JSON도 호환 지원
  if (isValidSnapshotCandidate(parsed)) {
    return {
      snapshot: parsed,
      inquiries: null,
      sourceFormat,
      createdAt: null,
    };
  }

  throw new Error('유효한 온누리LD BaleSync 백업 스키마가 아닙니다.');
}

/**
 * 안전 백업 복원 실행
 * 1. 입력 파일 검증 (실패 시 현재 데이터 무접촉)
 * 2. 현재 Live 운영 상태를 무조건 `pre-restore` 로컬 스냅샷으로 먼저 저장
 * 3. 복원 감사 로그(AuditLog) 기록 + commitServerSnapshot(forceReset: true)로 SSE 전 기기 즉시 전파
 * 4. 문의함 데이터가 포함된 아카이브면 문의함도 동시 복원
 */
export async function restoreFromBackupBuffer(params: {
  buffer: Buffer;
  sourceLabel: string;
  triggeredBy: string;
  customPassphrase?: string;
}): Promise<{
  preRestoreFileName: string;
  restoredVersion: number;
  counts: BackupArchiveCounts;
  inquiriesRestored: boolean;
  sourceFormat: 'enc' | 'gz' | 'json';
}> {
  const started = Date.now();

  // 1) 복원 전 철저한 파싱·검증
  const decoded = await parseBackupBuffer(params.buffer, params.customPassphrase);

  // 2) 복원 직전 현재 운영 데이터 안전 체크포인트 저장
  const preRestore = await createLocalSnapshot({
    tag: 'pre-restore',
    triggerType: 'PRE_RESTORE',
    triggeredBy: params.triggeredBy,
  });

  // 3) 감사 로그 추가 (기존 AuditActionType 유지)
  const nowIso = new Date().toISOString();
  const { kstDateKey } = formatKstFileStamp();
  const restoreAudit: AuditLogEntry = {
    id: `audit_restore_${Date.now()}`,
    timestamp: nowIso,
    work_date: kstDateKey,
    actor_type: 'OWNER',
    actor_name: params.triggeredBy || '사장님 (OWNER)',
    action: 'STOCK_RESET',
    summary: `백업 복원 실행: ${params.sourceLabel} (직전 안전본: ${preRestore.fileName})`,
    note: `품목 ${decoded.snapshot.items.length} · 원장 ${decoded.snapshot.ledger.length} · 출고 ${decoded.snapshot.shipments.length}`,
  };

  const nextSnapshotInput: BaleSyncStateSnapshot = {
    ...decoded.snapshot,
    auditLogs: [restoreAudit, ...(decoded.snapshot.auditLogs || [])].slice(0, 1000),
  };

  // 4) 메모리·디스크 영속화 및 SSE 전 기기 즉시 동기화
  const committed = commitServerSnapshot({
    snapshot: nextSnapshotInput,
    senderTabId: 'server-backup-restore',
    forceReset: true,
  });

  let inquiriesRestored = false;
  let inquiryCount = listInquiries().length;
  if (decoded.inquiries) {
    const replaced = replaceAllInquiries(decoded.inquiries);
    inquiriesRestored = true;
    inquiryCount = replaced.length;
  }

  const counts: BackupArchiveCounts = {
    items: committed.items.length,
    ledger: committed.ledger.length,
    shipments: committed.shipments.length,
    devices: committed.devices.length,
    employees: committed.employees?.length ?? 0,
    attendanceRecords: committed.attendanceRecords?.length ?? 0,
    leaveRecords: committed.leaveRecords?.length ?? 0,
    calendarMemos: committed.calendarMemos?.length ?? 0,
    financeEntries: committed.financeEntries?.length ?? 0,
    auditLogs: committed.auditLogs?.length ?? 0,
    inquiries: inquiryCount,
  };

  appendBackupRun({
    triggerType: 'RESTORE',
    storageTarget: 'LOCAL',
    status: 'SUCCESS',
    objectKey: params.sourceLabel,
    byteSize: params.buffer.length,
    sha256Short: sha256Hex(params.buffer).slice(0, 12),
    encrypted: decoded.sourceFormat === 'enc',
    durationMs: Date.now() - started,
    triggeredBy: params.triggeredBy,
    summary: `복원 완료 (v${committed.version} · 원장 ${counts.ledger}건 · 안전본 ${preRestore.fileName})`,
    errorMessage: null,
  });

  return {
    preRestoreFileName: preRestore.fileName,
    restoredVersion: committed.version,
    counts,
    inquiriesRestored,
    sourceFormat: decoded.sourceFormat,
  };
}

/** 실시간 서버·영속 볼륨·스냅샷 헬스체크 (비비밀 요약만 반환) */
export function getServerHealthReport(): ServerHealthReport {
  const started = Date.now();
  const dataDir = getDataDir();
  const dataFile = path.join(dataDir, '.balesync-data.json');
  const inquiryFile = path.join(dataDir, '.balesync-inquiries.json');

  let accessible = false;
  let writable = false;
  let dataFileExists = false;
  let dataFileBytes = 0;
  let inquiryFileBytes = 0;

  try {
    ensureDir(dataDir);
    fs.accessSync(dataDir, fs.constants.R_OK);
    accessible = true;
    fs.accessSync(dataDir, fs.constants.W_OK);
    writable = true;
    if (fs.existsSync(dataFile)) {
      dataFileExists = true;
      dataFileBytes = fs.statSync(dataFile).size;
    }
    if (fs.existsSync(inquiryFile)) {
      inquiryFileBytes = fs.statSync(inquiryFile).size;
    }
  } catch {
    // 접근 불가 시 ok=false(HTTP 503)로 보고
  }

  let snapValid = false;
  let snapSummary = {
    version: 0,
    items: 0,
    ledger: 0,
    shipments: 0,
    devices: 0,
    employees: 0,
    inquiries: 0,
  };

  try {
    const snap = getServerSnapshot();
    const inq = listInquiries();
    snapValid = isValidSnapshotCandidate(snap) && snap.items.length > 0;
    snapSummary = {
      version: snap.version,
      items: snap.items.length,
      ledger: snap.ledger.length,
      shipments: snap.shipments.length,
      devices: snap.devices.length,
      employees: snap.employees?.length ?? 0,
      inquiries: inq.length,
    };
  } catch {
    snapValid = false;
  }

  const runs = readRunHistory();
  const lastLocal =
    runs.find(
      (r) =>
        r.storageTarget === 'LOCAL' &&
        r.status === 'SUCCESS' &&
        r.triggerType !== 'RESTORE'
    )?.createdAt ?? null;
  const lastExternal =
    runs.find(
      (r) =>
        (r.storageTarget === 'R2' || r.storageTarget === 'S3') &&
        r.status === 'SUCCESS'
    )?.createdAt ?? null;

  const localFiles = listLocalSnapshots();
  const extCfg = getExternalStorageConfig();
  const ok = accessible && writable && snapValid;

  return {
    ok,
    status: ok ? 'ok' : 'degraded',
    service: 'balesync-erp',
    timestamp: new Date().toISOString(),
    latencyMs: Math.max(1, Date.now() - started),
    uptimeSec: Math.floor(process.uptime()),
    volume: {
      accessible,
      writable,
      dataFileExists,
      dataFileBytes,
      inquiryFileBytes,
      localBackupCount: localFiles.length,
    },
    snapshot: {
      valid: snapValid,
      ...snapSummary,
    },
    backup: {
      externalConfigured: extCfg.configured,
      externalProvider: extCfg.provider,
      hasDedicatedEncryptionKey: extCfg.hasDedicatedEncryptionKey,
      lastLocalBackupAt: lastLocal,
      lastExternalBackupAt: lastExternal,
      nextAutoBackupAt: getNextKstAutoBackupDate().toISOString(),
      schedulerActive: Boolean(globalThis.__balesyncBackupSchedulerStarted),
    },
  };
}

/** 사장님 전용 백업·보안 관제 대시보드 통합 데이터 */
export function getBackupOverview(): BackupOverviewResponse {
  const health = getServerHealthReport();
  const extCfg = getExternalStorageConfig();
  const runs = readRunHistory();
  const localSnapshots = listLocalSnapshots();

  const cutoff30d = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const backupRuns30d = runs.filter(
    (r) =>
      r.triggerType !== 'RESTORE' &&
      r.triggerType !== 'LOCAL_DOWNLOAD' &&
      Date.parse(r.createdAt) >= cutoff30d
  );
  const successRuns30d = backupRuns30d.filter((r) => r.status === 'SUCCESS').length;
  const totalRuns30d = backupRuns30d.length;
  const successRate30d =
    totalRuns30d > 0 ? Math.round((successRuns30d / totalRuns30d) * 1000) / 10 : null;

  const lastAnyBackupAt =
    runs.find((r) => r.status === 'SUCCESS' && r.triggerType !== 'RESTORE')?.createdAt ?? null;
  const localSnapshotTotalBytes = localSnapshots.reduce((sum, f) => sum + f.byteSize, 0);

  return {
    health,
    storage: {
      configured: extCfg.configured,
      provider: extCfg.provider,
      bucketName: extCfg.bucketName,
      keyPrefix: extCfg.keyPrefix,
      hasDedicatedEncryptionKey: extCfg.hasDedicatedEncryptionKey,
      diagnostics: buildEnvDiagnostics(),
    },
    metrics: {
      lastExternalBackupAt: health.backup.lastExternalBackupAt,
      lastLocalBackupAt: health.backup.lastLocalBackupAt,
      lastAnyBackupAt,
      totalRuns30d,
      successRuns30d,
      successRate30d,
      localSnapshotCount: localSnapshots.length,
      localSnapshotTotalBytes,
      localRetentionDays: LOCAL_RETENTION_DAYS,
    },
    localSnapshots,
    recentRuns: runs.slice(0, 40),
    domainInfo: {
      primaryUrl: 'https://www.onnurild.com',
      apexDomain: 'onnurild.com',
      healthUrl: 'https://www.onnurild.com/api/health',
    },
  };
}

/**
 * 매일 새벽 03:00 KST 자동 백업 스케줄러 등록
 * - globalThis 가드로 중복 등록을 방지하고, timer.unref()로 Railway SIGTERM 정상 종료를 방해하지 않습니다.
 */
export function startDailyBackupScheduler(): void {
  if (globalThis.__balesyncBackupSchedulerStarted) return;
  if (process.env.DISABLE_AUTO_BACKUP === '1') return;

  globalThis.__balesyncBackupSchedulerStarted = true;

  const scheduleNext = () => {
    const nextRun = getNextKstAutoBackupDate();
    const delayMs = Math.max(5_000, nextRun.getTime() - Date.now());

    const timer = setTimeout(async () => {
      try {
        const { kstDateKey } = formatKstFileStamp();
        const runs = readRunHistory();
        const alreadyRanToday = runs.some((r) => {
          if (r.triggerType !== 'AUTO' || r.storageTarget !== 'LOCAL' || r.status !== 'SUCCESS') {
            return false;
          }
          return formatKstFileStamp(new Date(r.createdAt)).kstDateKey === kstDateKey;
        });

        if (!alreadyRanToday) {
          const result = await runFullBackup({
            triggerType: 'AUTO',
            triggeredBy: 'SYSTEM_CRON_0300_KST',
            includeExternal: true,
          });
          console.info(
            `[BaleSync Backup] 03:00 KST 자동 백업 완료 (local=${result.localRun.status}, external=${result.externalRun?.status ?? 'SKIPPED'})`
          );
        }
      } catch (err) {
        console.error('[BaleSync Backup] 자동 백업 실행 오류:', err);
      } finally {
        scheduleNext();
      }
    }, delayMs);

    // 정상 종료(SIGTERM) 시 타이머 때문에 프로세스가 지연되지 않도록 unref 호출
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    globalThis.__balesyncBackupTimer = timer;
  };

  scheduleNext();
}
