import fs from 'node:fs';
import path from 'node:path';
import {
  createInitialDemoState,
  createInitialSeedAttendance,
  createInitialSeedCalendarMemos,
  createInitialSeedEmployees,
  createInitialSeedFinanceEntries,
  createInitialSeedLeaves,
  createInitialSeedOtzzangSnapshots,
} from '@/data/seed-demo';
import type { BaleSyncStateSnapshot } from '@/types/balesync';

/**
 * BaleSync ERP — 사내 LAN 멀티 기기(PC ↔ 실제 스마트폰/태블릿) 실시간 동기화 허브
 *
 * [왜 서버 허브가 필요한가?]
 * 브라우저의 localStorage와 BroadcastChannel은 같은 기기의 같은 브라우저 안에서만 공유됩니다.
 * 따라서 PC에서 발급한 QR코드를 실제 스마트폰 카메라로 찍어 접속하면, 스마트폰의 localStorage에는
 * 새 PIN이 전혀 없어 페어링이 실패하고, 스마트폰에서 찍은 베일 수량도 PC에 반영되지 않습니다.
 * Next.js Node 서버가 메모리 + .balesync-data.json 영속 저장소와 SSE(Server-Sent Events) 허브를
 * 겸함으로써, Supabase 환경변수 없이도 같은 Wi-Fi의 실제 스마트폰 ↔ PC 실시간 페어링·타건이 작동합니다.
 */

export interface LanBroadcastPayload {
  senderTabId: string;
  snapshot: BaleSyncStateSnapshot;
  highlightedIds: string[];
  timestamp: number;
}

type SseListener = (payload: LanBroadcastPayload) => void;

interface GlobalLanHub {
  snapshot: BaleSyncStateSnapshot;
  listeners: Set<SseListener>;
}

const DATA_DIR = process.env.BALESYNC_DATA_DIR?.trim() || process.cwd();
const DATA_FILE_PATH = path.join(DATA_DIR, '.balesync-data.json');

declare global {
  // Next.js 개발 모드 핫리로드 및 라우트 번들 분리를 넘어 단일 허브 인스턴스 유지
  // eslint-disable-next-line no-var
  var __balesyncLanHub: GlobalLanHub | undefined;
}

function isValidSnapshot(candidate: unknown): candidate is BaleSyncStateSnapshot {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<BaleSyncStateSnapshot>;
  return (
    typeof obj.version === 'number' &&
    !!obj.organization &&
    Array.isArray(obj.items) &&
    Array.isArray(obj.devices) &&
    Array.isArray(obj.ledger) &&
    Array.isArray(obj.shipments)
  );
}

const DEFAULT_ORG_NAME = '온누리엘디 무역 (Onnuri LD Trading)';
const DEFAULT_SELLER_EN_NAME = 'Onnuri LD Trading Co., Ltd.';
const DEFAULT_SELLER_EN_ADDRESS = 'Republic of Korea';
const DEFAULT_SECURITY_PIN = '1234';
const DEFAULT_STAFF_PIN = '0000';

/**
 * 기존 영속 파일에 남아있는 옛 데모 회사명 및 누락된 보안/작업자/로그 필드를 무손실 마이그레이션합니다.
 */
function normalizeSnapshot(snapshot: BaleSyncStateSnapshot): BaleSyncStateSnapshot {
  const rawName = snapshot.organization?.name ?? '';
  const shouldMigrateName =
    !rawName.trim() ||
    rawName.includes('글로벌 그린텍스') ||
    rawName.includes('GreenTex');

  const nextName = shouldMigrateName ? DEFAULT_ORG_NAME : rawName;
  const nextPin = snapshot.organization?.security_pin?.trim() || DEFAULT_SECURITY_PIN;
  const nextStaffPin = snapshot.organization?.staff_pin?.trim() || DEFAULT_STAFF_PIN;
  const nextSellerEnName =
    snapshot.organization?.seller_en_name?.trim() || DEFAULT_SELLER_EN_NAME;
  const nextSellerEnAddress =
    snapshot.organization?.seller_en_address?.trim() || DEFAULT_SELLER_EN_ADDRESS;

  const needsDeviceMigration = snapshot.devices.some((d) => !d.worker_name?.trim());
  const needsAuditMigration = !Array.isArray(snapshot.auditLogs);
  const needsEmployeesMigration = !Array.isArray(snapshot.employees);
  const needsAttendanceMigration = !Array.isArray(snapshot.attendanceRecords);
  const needsLeaveMigration = !Array.isArray(snapshot.leaveRecords);
  const needsCalendarMigration = !Array.isArray(snapshot.calendarMemos);
  const needsFinanceMigration = !Array.isArray(snapshot.financeEntries);
  const needsOtzzangMigration = !Array.isArray(snapshot.otzzangSnapshots);

  if (
    nextName === snapshot.organization.name &&
    nextPin === snapshot.organization.security_pin &&
    nextStaffPin === snapshot.organization.staff_pin &&
    nextSellerEnName === snapshot.organization.seller_en_name &&
    nextSellerEnAddress === snapshot.organization.seller_en_address &&
    !needsDeviceMigration &&
    !needsAuditMigration &&
    !needsEmployeesMigration &&
    !needsAttendanceMigration &&
    !needsLeaveMigration &&
    !needsCalendarMigration &&
    !needsFinanceMigration &&
    !needsOtzzangMigration
  ) {
    return snapshot;
  }

  return {
    ...snapshot,
    organization: {
      ...snapshot.organization,
      name: nextName,
      security_pin: nextPin,
      staff_pin: nextStaffPin,
      seller_en_name: nextSellerEnName,
      seller_en_address: nextSellerEnAddress,
    },
    devices: needsDeviceMigration
      ? snapshot.devices.map((d) =>
          d.worker_name?.trim()
            ? d
            : { ...d, worker_name: `${d.device_name.split('(')[0].trim()} 담당자` }
        )
      : snapshot.devices,
    auditLogs: Array.isArray(snapshot.auditLogs) ? snapshot.auditLogs : [],
    employees: needsEmployeesMigration
      ? createInitialSeedEmployees()
      : snapshot.employees,
    attendanceRecords: needsAttendanceMigration
      ? createInitialSeedAttendance()
      : snapshot.attendanceRecords,
    leaveRecords: needsLeaveMigration
      ? createInitialSeedLeaves()
      : snapshot.leaveRecords,
    calendarMemos: needsCalendarMigration
      ? createInitialSeedCalendarMemos()
      : snapshot.calendarMemos,
    financeEntries: needsFinanceMigration
      ? createInitialSeedFinanceEntries()
      : snapshot.financeEntries,
    otzzangSnapshots: needsOtzzangMigration
      ? createInitialSeedOtzzangSnapshots()
      : snapshot.otzzangSnapshots,
  };
}

function readSnapshotFromDisk(): BaleSyncStateSnapshot {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      const raw = fs.readFileSync(DATA_FILE_PATH, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (isValidSnapshot(parsed)) {
        const normalized = normalizeSnapshot(parsed);
        if (normalized !== parsed) {
          writeSnapshotToDisk(normalized);
        }
        return normalized;
      }
    }
  } catch {
    // 손상되거나 읽기 불가 시 초기 데모 시드로 안전 복구
  }

  const initial = createInitialDemoState();
  writeSnapshotToDisk(initial);
  return initial;
}

function writeSnapshotToDisk(snapshot: BaleSyncStateSnapshot): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DATA_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot), 'utf8');
    fs.renameSync(tmpPath, DATA_FILE_PATH);
  } catch {
    // 읽기 전용 배포 환경(예: Serverless)에서는 메모리 허브만 유지
  }
}

function getHub(): GlobalLanHub {
  if (!globalThis.__balesyncLanHub) {
    globalThis.__balesyncLanHub = {
      snapshot: readSnapshotFromDisk(),
      listeners: new Set<SseListener>(),
    };
  }
  return globalThis.__balesyncLanHub;
}

/** 현재 서버에 보관된 최신 통합 스냅샷을 반환합니다. */
export function getServerSnapshot(): BaleSyncStateSnapshot {
  return getHub().snapshot;
}

/**
 * 클라이언트(PC 또는 스마트폰)에서 커밋된 스냅샷을 서버에 저장하고
 * SSE로 연결된 모든 기기에 실시간 전파합니다.
 */
export function commitServerSnapshot(params: {
  snapshot: BaleSyncStateSnapshot;
  senderTabId: string;
  highlightedIds?: string[];
  forceReset?: boolean;
}): BaleSyncStateSnapshot {
  const hub = getHub();
  const { snapshot, senderTabId, highlightedIds = [], forceReset = false } = params;

  if (!isValidSnapshot(snapshot)) {
    return hub.snapshot;
  }

  // 구버전 클라이언트가 우연히 최신 서버 상태를 덮어쓰지 않도록 버전 보호
  if (!forceReset && snapshot.version < hub.snapshot.version) {
    return hub.snapshot;
  }

  const nextVersion = forceReset
    ? Math.max(hub.snapshot.version + 1, snapshot.version)
    : Math.max(hub.snapshot.version + 1, snapshot.version);

  const normalizedInput = normalizeSnapshot(snapshot);
  const persisted: BaleSyncStateSnapshot = {
    ...normalizedInput,
    version: nextVersion,
  };

  hub.snapshot = persisted;
  writeSnapshotToDisk(persisted);

  const payload: LanBroadcastPayload = {
    senderTabId,
    snapshot: persisted,
    highlightedIds,
    timestamp: Date.now(),
  };

  hub.listeners.forEach((listener) => {
    try {
      listener(payload);
    } catch {
      // 끊어진 스트림 콜백 오류 무시
    }
  });

  return persisted;
}

/** SSE 구독자를 등록하고 해제 함수를 반환합니다. */
export function subscribeLanEvents(listener: SseListener): () => void {
  const hub = getHub();
  hub.listeners.add(listener);
  return () => {
    hub.listeners.delete(listener);
  };
}
