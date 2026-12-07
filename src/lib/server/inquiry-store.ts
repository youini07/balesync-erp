import fs from 'node:fs';
import path from 'node:path';

/**
 * 홈페이지 공개 문의함 영속 저장소 (${BALESYNC_DATA_DIR}/.balesync-inquiries.json)
 *
 * [왜 ERP 스냅샷(.balesync-data.json)과 별도 파일로 분리했는가?]
 * 1. 외부 방문자의 문의 접수가 사내 실시간 재고·수불 원장(stock_ledger) 파일 및 SSE 브로드캐스트와
 *    경합하거나 버전을 오염시키지 않도록 완전히 격리합니다.
 * 2. Railway 영속 볼륨(/data)에 동일하게 보관되므로 재배포 후에도 접수된 바이어 문의가 유지됩니다.
 */

export type InquiryType = 'EXPORT' | 'SUPPLY' | 'VISIT';
export type InquiryStatus = 'NEW' | 'IN_PROGRESS' | 'DONE';
export type InquiryLang = 'ko' | 'en' | 'es' | 'th';

export interface WebsiteInquiry {
  id: string;
  /** 방문자에게 안내되는 고유 접수 번호 (예: INQ-20261207-4821) */
  refNo: string;
  type: InquiryType;
  status: InquiryStatus;
  name: string;
  company?: string;
  contact: string;
  /** EXPORT: 국가/도착항, SUPPLY: 수거·납품 지역 */
  region?: string;
  /** EXPORT: 컨테이너 규격(20ft/40ft HQ), SUPPLY: 예상 물량, VISIT: 희망 방문일 */
  optionTag?: string;
  /** 홈페이지 카탈로그에서 [견적 담기]로 선택한 품목 코드 목록 */
  selectedCodes: string[];
  message: string;
  lang: InquiryLang;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

const DATA_DIR = process.env.BALESYNC_DATA_DIR?.trim() || process.cwd();
const INQUIRY_FILE_PATH = path.join(DATA_DIR, '.balesync-inquiries.json');
const MAX_STORED_INQUIRIES = 1000;

declare global {
  // Next.js 개발 모드 핫리로드 간 메모리 캐시 유지
  // eslint-disable-next-line no-var
  var __balesyncInquiries: WebsiteInquiry[] | undefined;
}

function readFromDisk(): WebsiteInquiry[] {
  try {
    if (!fs.existsSync(INQUIRY_FILE_PATH)) return [];
    const raw = fs.readFileSync(INQUIRY_FILE_PATH, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is WebsiteInquiry =>
        Boolean(row) &&
        typeof row === 'object' &&
        typeof (row as WebsiteInquiry).id === 'string' &&
        typeof (row as WebsiteInquiry).refNo === 'string'
    );
  } catch {
    return [];
  }
}

function writeToDisk(rows: WebsiteInquiry[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${INQUIRY_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(rows, null, 2), 'utf8');
    fs.renameSync(tmp, INQUIRY_FILE_PATH);
  } catch {
    // 읽기 전용 환경에서는 메모리만 유지
  }
}

function ensureList(): WebsiteInquiry[] {
  if (!globalThis.__balesyncInquiries) {
    globalThis.__balesyncInquiries = readFromDisk();
  }
  return globalThis.__balesyncInquiries;
}

function makeRefNo(type: InquiryType): string {
  const prefix = type === 'EXPORT' ? 'EXP' : type === 'SUPPLY' ? 'SUP' : 'VIS';
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rnd = String(1000 + Math.floor(Math.random() * 9000));
  return `${prefix}-${ymd}-${rnd}`;
}

export function listInquiries(): WebsiteInquiry[] {
  return [...ensureList()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function countNewInquiries(): number {
  return ensureList().filter((r) => r.status === 'NEW').length;
}

export function createInquiry(
  input: Omit<WebsiteInquiry, 'id' | 'refNo' | 'status' | 'createdAt' | 'updatedAt'>
): WebsiteInquiry {
  const list = ensureList();
  const nowIso = new Date().toISOString();
  const created: WebsiteInquiry = {
    ...input,
    id: `inq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    refNo: makeRefNo(input.type),
    status: 'NEW',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const next = [created, ...list].slice(0, MAX_STORED_INQUIRIES);
  globalThis.__balesyncInquiries = next;
  writeToDisk(next);
  return created;
}

export function updateInquiry(
  id: string,
  patch: { status?: InquiryStatus; adminNote?: string }
): WebsiteInquiry | null {
  const list = ensureList();
  const target = list.find((r) => r.id === id);
  if (!target) return null;

  const updated: WebsiteInquiry = {
    ...target,
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.adminNote !== undefined ? { adminNote: patch.adminNote } : {}),
    updatedAt: new Date().toISOString(),
  };

  const next = list.map((r) => (r.id === id ? updated : r));
  globalThis.__balesyncInquiries = next;
  writeToDisk(next);
  return updated;
}

export function deleteInquiry(id: string): boolean {
  const list = ensureList();
  const next = list.filter((r) => r.id !== id);
  if (next.length === list.length) return false;
  globalThis.__balesyncInquiries = next;
  writeToDisk(next);
  return true;
}

/**
 * 백업 복원 시 홈페이지 문의함 목록 전체를 안전하게 교체·영속화합니다.
 */
export function replaceAllInquiries(rows: unknown[]): WebsiteInquiry[] {
  const sanitized = rows
    .filter(
      (row): row is WebsiteInquiry =>
        Boolean(row) &&
        typeof row === 'object' &&
        typeof (row as WebsiteInquiry).id === 'string' &&
        typeof (row as WebsiteInquiry).refNo === 'string'
    )
    .slice(0, MAX_STORED_INQUIRIES);

  globalThis.__balesyncInquiries = sanitized;
  writeToDisk(sanitized);
  return sanitized;
}
