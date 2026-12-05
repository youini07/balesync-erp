import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 온누리엘디 무역 ERP — '옷장정리(api.ot-zzang.com)' 서버 전용 연동 설정 보관소
 *
 * [왜 .balesync-data.json(/api/state)과 완전히 분리했는가?]
 * /api/state는 현장 키오스크(/field)와 직원 포털(/staff)에서도 실시간 동기화로 수신합니다.
 * 옷장정리 관리자 로그인 계정이 일반 스냅샷에 섞이지 않도록 서버 디스크의 별도 파일에
 * AES-256-GCM으로 암호화해 격리 저장합니다.
 */

export const DEFAULT_OTZZANG_API_URL = 'https://api.ot-zzang.com';

const DATA_DIR = process.env.BALESYNC_DATA_DIR?.trim() || process.cwd();
const CONFIG_FILE_PATH = path.join(DATA_DIR, '.otzzang-sync.json');

interface StoredOtzzangFile {
  apiUrl: string;
  email: string;
  passwordEnc: string;
  iv: string;
  tag: string;
  defaultPartnerId?: string;
  defaultPartnerName?: string;
  lastSyncedAt?: string;
  updatedAt: string;
}

export interface ResolvedOtzzangCredentials {
  apiUrl: string;
  email: string;
  password: string;
  defaultPartnerId?: string;
  defaultPartnerName?: string;
  source: 'env' | 'saved';
}

export interface OtzzangPublicStatus {
  configured: boolean;
  source: 'env' | 'saved' | 'none';
  apiUrl: string;
  emailMasked: string | null;
  defaultPartnerId: string | null;
  defaultPartnerName: string | null;
  lastSyncedAt: string | null;
}

function getVaultKey(): Buffer {
  const secret =
    process.env.OTZZANG_VAULT_SECRET?.trim() ||
    process.env.BALESYNC_DATA_DIR?.trim() ||
    'onnuri-ld-otzzang-vault-v1';
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptText(plain: string): { enc: string; iv: string; tag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    enc: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

function decryptText(enc: string, iv: string, tag: string): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getVaultKey(),
    Buffer.from(iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(enc, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function normalizeOtzzangApiUrl(raw?: string | null): string {
  const clean = (raw ?? '').trim().replace(/\/+$/, '');
  if (!clean) return DEFAULT_OTZZANG_API_URL;
  // 혹시 사용자가 /api 까지 붙여서 입력한 경우 자동 정리
  const withoutApi = clean.replace(/\/api$/i, '');
  if (!/^https?:\/\//i.test(withoutApi)) {
    return `https://${withoutApi}`;
  }
  return withoutApi;
}

function maskEmail(email: string): string {
  const clean = email.trim();
  if (!clean) return '';
  const atIdx = clean.indexOf('@');
  if (atIdx > 2) {
    return `${clean.slice(0, 2)}***${clean.slice(atIdx)}`;
  }
  if (clean.length <= 3) return `${clean.slice(0, 1)}***`;
  return `${clean.slice(0, 2)}***${clean.slice(-1)}`;
}

function readStoredFile(): StoredOtzzangFile | null {
  try {
    if (!fs.existsSync(CONFIG_FILE_PATH)) return null;
    const raw = fs.readFileSync(CONFIG_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredOtzzangFile>;
    if (!parsed.email || !parsed.passwordEnc || !parsed.iv || !parsed.tag) {
      return null;
    }
    return parsed as StoredOtzzangFile;
  } catch {
    return null;
  }
}

export function getOtzzangPublicStatus(): OtzzangPublicStatus {
  const envEmail = process.env.OTZZANG_EMAIL?.trim();
  const envPassword = process.env.OTZZANG_PASSWORD?.trim();
  const stored = readStoredFile();

  if (stored) {
    return {
      configured: true,
      source: 'saved',
      apiUrl: normalizeOtzzangApiUrl(stored.apiUrl),
      emailMasked: maskEmail(stored.email),
      defaultPartnerId: stored.defaultPartnerId ?? null,
      defaultPartnerName: stored.defaultPartnerName ?? null,
      lastSyncedAt: stored.lastSyncedAt ?? null,
    };
  }

  if (envEmail && envPassword) {
    return {
      configured: true,
      source: 'env',
      apiUrl: normalizeOtzzangApiUrl(process.env.OTZZANG_API_URL),
      emailMasked: maskEmail(envEmail),
      defaultPartnerId: process.env.OTZZANG_PARTNER_ID?.trim() || null,
      defaultPartnerName: null,
      lastSyncedAt: null,
    };
  }

  return {
    configured: false,
    source: 'none',
    apiUrl: normalizeOtzzangApiUrl(process.env.OTZZANG_API_URL),
    emailMasked: null,
    defaultPartnerId: null,
    defaultPartnerName: null,
    lastSyncedAt: null,
  };
}

export function resolveSavedOtzzangCredentials(): ResolvedOtzzangCredentials | null {
  const stored = readStoredFile();
  if (stored) {
    try {
      const password = decryptText(stored.passwordEnc, stored.iv, stored.tag);
      return {
        apiUrl: normalizeOtzzangApiUrl(stored.apiUrl),
        email: stored.email,
        password,
        defaultPartnerId: stored.defaultPartnerId,
        defaultPartnerName: stored.defaultPartnerName,
        source: 'saved',
      };
    } catch {
      // 키 변경 등으로 복호화 실패 시 env 폴백 시도
    }
  }

  const envEmail = process.env.OTZZANG_EMAIL?.trim();
  const envPassword = process.env.OTZZANG_PASSWORD?.trim();
  if (envEmail && envPassword) {
    return {
      apiUrl: normalizeOtzzangApiUrl(process.env.OTZZANG_API_URL),
      email: envEmail,
      password: envPassword,
      defaultPartnerId: process.env.OTZZANG_PARTNER_ID?.trim() || undefined,
      source: 'env',
    };
  }

  return null;
}

export function saveOtzzangCredentials(params: {
  apiUrl: string;
  email: string;
  password: string;
  defaultPartnerId?: string;
  defaultPartnerName?: string;
}): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const prev = readStoredFile();
  const { enc, iv, tag } = encryptText(params.password);
  const payload: StoredOtzzangFile = {
    apiUrl: normalizeOtzzangApiUrl(params.apiUrl),
    email: params.email.trim(),
    passwordEnc: enc,
    iv,
    tag,
    defaultPartnerId: params.defaultPartnerId ?? prev?.defaultPartnerId,
    defaultPartnerName: params.defaultPartnerName ?? prev?.defaultPartnerName,
    lastSyncedAt: prev?.lastSyncedAt,
    updatedAt: new Date().toISOString(),
  };
  const tmpPath = `${CONFIG_FILE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, CONFIG_FILE_PATH);
}

export function touchOtzzangLastSynced(params?: {
  partnerId?: string;
  partnerName?: string;
}): void {
  const prev = readStoredFile();
  if (!prev) return;
  const next: StoredOtzzangFile = {
    ...prev,
    defaultPartnerId: params?.partnerId ?? prev.defaultPartnerId,
    defaultPartnerName: params?.partnerName ?? prev.defaultPartnerName,
    lastSyncedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  try {
    const tmpPath = `${CONFIG_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, CONFIG_FILE_PATH);
  } catch {
    // 무시
  }
}

export function clearOtzzangCredentials(): void {
  try {
    if (fs.existsSync(CONFIG_FILE_PATH)) {
      fs.unlinkSync(CONFIG_FILE_PATH);
    }
  } catch {
    // 무시
  }
}
