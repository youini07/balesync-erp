'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  CATEGORIES,
  CATEGORY_MAP,
  SHIPMENT_STATUS_META,
  getCategoryLabel,
} from '@/constants/categories';
import {
  createInitialDemoState,
  createInitialSeedAttendance,
  createInitialSeedCalendarMemos,
  createInitialSeedEmployees,
  createInitialSeedFinanceEntries,
  createInitialSeedLeaves,
  createInitialSeedOtzzangSnapshots,
  DEFAULT_ORG_ID,
  DEFAULT_WORK_DATE,
} from '@/data/seed-demo';
import { computeWorkHours, LEAVE_TYPE_META } from '@/lib/utils/hr-calc';
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import type {
  AdminRole,
  AssignedCategory,
  AttendanceRecord,
  AuditLogEntry,
  BaleItem,
  BaleSyncStateSnapshot,
  CalendarMemoColorKey,
  CalendarMemoStickerKey,
  CalendarStickyMemo,
  CategoryKo,
  ClosingStatus,
  ComputedItemStock,
  CurrencyCode,
  DailyCategoryMetric,
  DailyClosing,
  Employee,
  FinanceEntry,
  LeaveRecord,
  LeaveType,
  OtzzangPurchaseSnapshot,
  PackingListMeta,
  PairedDevice,
  RealtimeFeedEvent,
  Shipment,
  ShipmentFinanceCost,
  ShipmentLineItem,
  ShipmentStatus,
  StockLedgerEntry,
} from '@/types/balesync';

/**
 * BaleSync ERP — Dual-Mode 실시간 동기화 & 통합 수불 원장(Stock Ledger) 스토어
 *
 * [핵심 아키텍처 의도]
 * 1. 단일 진실 공급원(Single Source of Truth):
 *    모든 품목의 현재고(currentStockQty)와 금일 생산량(todayProdQty)은 임의 숫자 카운터가 아닌
 *    오직 `stock_ledger` 배열의 트랜잭션(PRODUCTION / SHIPMENT / ADJUSTMENT) 전수 합산으로만 도출합니다.
 * 2. 선적 상태별 원장 차감 멱등성(Idempotency):
 *    - PREPARING: 상차 예정 품목(lines)만 보존하고 창고 재고는 차감하지 않습니다(기존 차감분 존재 시 즉시 회수).
 *    - OUTBOUND / SHIPPED: 해당 shipment_id에 연결된 SHIPMENT 음수(-qty) 원장이 정확히 1회만 존재하도록
 *      원자적으로 교체·동기화하여 OUTBOUND ↔ SHIPPED 상태 전환 시 중복 차감을 원천 차단합니다.
 * 3. 무설정 멀티 창 실시간 연동(Dual-Mode Bridge):
 *    액션 실행 시 항상 LocalStorage의 최신 스냅샷을 먼저 읽은 뒤 변이를 커밋하여 멀티 탭 Race Condition을 방지하고,
 *    BroadcastChannel('balesync-realtime-v1') + storage 이벤트 + (설정 시) Supabase Realtime('balesync-live')으로
 *    PC 관제(/admin)와 현장 모바일(/field) 창 간 즉각적인 실시간 동기화 및 2.5초 행 하이라이트를 수행합니다.
 */

export const STORAGE_KEY = 'balesync-erp-state-v1';
export const ADMIN_AUTH_STORAGE_KEY = 'balesync-admin-session-v1';
export const STAFF_AUTH_STORAGE_KEY = 'balesync-staff-session-v1';
export const BROADCAST_CHANNEL_NAME = 'balesync-realtime-v1';
export const SUPABASE_REALTIME_CHANNEL = 'balesync-live';
const HIGHLIGHT_DURATION_MS = 2600;
const MAX_RECENT_EVENTS = 50;
const MAX_AUDIT_LOGS = 5000;

export type SyncMode = 'SUPABASE' | 'LOCAL_REALTIME';

interface RealtimeBroadcastMessage {
  senderTabId: string;
  snapshot: BaleSyncStateSnapshot;
  highlightedIds: string[];
  timestamp: number;
}

export interface RecordProductionDeltaParams {
  itemId: string;
  delta: number;
  workDate?: string;
  deviceId?: string | null;
  isUndo?: boolean;
  /** Wi-Fi 전자저울(CI-200A) 연동 시 실측 계근 중량 (kg, 선택) */
  measuredWeightKg?: number;
}

export interface RecordProductionDeltaResult {
  ok: boolean;
  newTodayQty: number;
  ledgerEntryId?: string;
  error?: string;
}

export interface SetTodayProductionExactParams {
  itemId: string;
  targetQty: number;
  workDate?: string;
}

export interface SetTodayProductionExactResult {
  ok: boolean;
  newTodayQty: number;
  delta: number;
  error?: string;
}

export interface QuickAdjustStockParams {
  itemId: string;
  actualQty: number;
  note?: string;
  txDate?: string;
}

export interface QuickAdjustStockResult {
  ok: boolean;
  diff: number;
  newStockQty: number;
  ledgerEntryId?: string;
  error?: string;
}

export interface CreateShipmentParams {
  shipDate: string;
  title: string;
  containerNo?: string;
  buyerName?: string;
  status: ShipmentStatus;
  memo?: string;
  lines: { item_id: string; qty: number; applied_unit_price?: number }[];
}

export interface ExchangeRateMeta {
  updatedAt: string | null;
  source: 'live' | 'cache' | 'fallback';
  provider: string;
  isRefreshing: boolean;
}

export interface UpdateOrganizationSettingsParams {
  name?: string;
  sellerEnName?: string;
  sellerEnAddress?: string;
  currentPin?: string;
  newPin?: string;
  newStaffPin?: string;
}

export interface ResetAllStocksParams {
  securityPin: string;
  workDate?: string;
  note?: string;
}

export interface ResetAllStocksResult {
  ok: boolean;
  resetItemCount: number;
  resetTotalBales: number;
  error?: string;
}

export interface BaleSyncContextValue {
  state: BaleSyncStateSnapshot;
  isHydrated: boolean;
  /** 사내 LAN 서버(/api/state) 초기 동기화 완료 여부 (신규 스마트폰 QR 페어링 검증용) */
  isServerSynced: boolean;
  syncMode: SyncMode;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  exchangeRateKrw: number;
  setExchangeRateKrw: (rate: number) => void;
  exchangeRateMeta: ExchangeRateMeta;
  refreshExchangeRate: (force?: boolean) => Promise<void>;
  verifySecurityPin: (pin: string) => boolean;
  adminRole: AdminRole | null;
  isAdminAuthLoaded: boolean;
  loginAdmin: (role: AdminRole, pin: string) => { ok: boolean; error?: string };
  logoutAdmin: () => void;
  updateOrganizationSettings: (
    params: UpdateOrganizationSettingsParams
  ) => { ok: boolean; error?: string };
  resetAllStocksToZero: (params: ResetAllStocksParams) => ResetAllStocksResult;
  updateShipmentPackingMeta: (
    shipmentId: string,
    packingMeta: PackingListMeta
  ) => Shipment | null;
  /** 선택 기준일(selectedDate)의 사전 계산된 재고 캐시 (중복 O(N) 순회 방지) */
  selectedComputedStocks: ComputedItemStock[];
  highlightedItemIds: Record<string, number>;

  // 계산 셀렉터 / 헬퍼
  getComputedStocks: (workDate?: string) => ComputedItemStock[];
  getDailyClosing: (workDate: string) => DailyClosing;
  getCategoryMetrics: (workDate: string) => DailyCategoryMetric[];

  // 일일 생산 & 현장 카운터 액션
  recordProductionDelta: (
    params: RecordProductionDeltaParams
  ) => RecordProductionDeltaResult;
  setTodayProductionExact: (
    params: SetTodayProductionExactParams
  ) => SetTodayProductionExactResult;
  updatePressTotalBales: (workDate: string, pressTotalBales: number) => void;
  toggleClosingStatus: (
    workDate: string,
    status: ClosingStatus,
    memo?: string
  ) => void;
  updateClosingMemo: (workDate: string, memo: string) => void;
  addTrashWeight: (
    workDate: string,
    categoryKo: CategoryKo,
    weightKg: number,
    deviceId?: string | null
  ) => void;
  removeTrashWeight: (
    workDate: string,
    categoryKo: CategoryKo,
    index: number
  ) => void;
  updateShopOutQty: (
    workDate: string,
    categoryKo: CategoryKo,
    shopOutQty: number
  ) => void;

  // 현재고 실사 빠른 보정 액션
  quickAdjustStock: (params: QuickAdjustStockParams) => QuickAdjustStockResult;

  // 컨테이너 출고 / 선적 액션
  createShipment: (params: CreateShipmentParams) => Shipment;
  updateShipment: (
    shipmentId: string,
    patch: Partial<Omit<Shipment, 'id' | 'org_id' | 'created_at'>>
  ) => Shipment | null;
  updateShipmentStatus: (
    shipmentId: string,
    nextStatus: ShipmentStatus
  ) => Shipment | null;
  deleteShipment: (shipmentId: string) => void;

  // 품목 및 단가 마스터 액션
  updateItem: (itemId: string, patch: Partial<BaleItem>) => BaleItem | null;
  addItem: (
    newItem: Omit<BaleItem, 'id' | 'org_id' | 'sort_order'>
  ) => { ok: boolean; error?: string; item?: BaleItem };

  // 현장 기기 페어링 액션
  createDevicePairing: (params: {
    deviceName: string;
    workerName?: string;
    assignedCategory: AssignedCategory;
  }) => PairedDevice;
  updateDeviceWorker: (
    deviceId: string,
    patch: { workerName?: string; deviceName?: string }
  ) => PairedDevice | null;
  regenerateDevicePin: (deviceId: string) => PairedDevice | null;
  pairDeviceByPin: (pin: string) => {
    ok: boolean;
    device?: PairedDevice;
    error?: string;
  };
  getDeviceByToken: (token: string) => PairedDevice | null;
  heartbeatDevice: (token: string) => void;
  revokeDevice: (deviceId: string) => void;

  // 데모 초기화
  resetDemoData: () => void;

  // 직원 셀프 포털(/staff) 인증 및 본인 정보 관리
  staffEmployeeId: string | null;
  isStaffAuthLoaded: boolean;
  registerStaffAccount: (params: {
    loginId: string;
    password: string;
    nameKo: string;
    nameEn?: string;
    nationality?: string;
    isForeigner?: boolean;
    phone?: string;
    department?: string;
  }) => { ok: boolean; employee?: Employee; error?: string };
  loginStaff: (
    loginId: string,
    password: string
  ) => { ok: boolean; employee?: Employee; error?: string };
  logoutStaff: () => void;
  updateOwnStaffProfile: (
    employeeId: string,
    patch: Partial<
      Pick<
        Employee,
        | 'name_ko'
        | 'name_en'
        | 'photo_data_url'
        | 'nationality'
        | 'is_foreigner'
        | 'phone'
        | 'emergency_contact'
        | 'address'
        | 'visa_type'
        | 'arc_number'
        | 'passport_number'
        | 'visa_expiry_date'
        | 'passport_expiry_date'
        | 'contract_expiry_date'
        | 'visa_note'
        | 'bank_name'
        | 'bank_account'
        | 'bank_holder'
        | 'password'
      >
    >
  ) => { ok: boolean; error?: string };

  // 데스크 직원 · 비자 · 근태 · 연차 결재 액션
  upsertEmployee: (
    employee: Omit<Employee, 'id' | 'org_id' | 'created_at' | 'updated_at'> & {
      id?: string;
    }
  ) => { ok: boolean; employee?: Employee; error?: string };
  deleteEmployee: (employeeId: string) => void;
  saveAttendanceRecord: (
    params: Omit<AttendanceRecord, 'id' | 'updated_at'>
  ) => AttendanceRecord;
  bulkMarkAttendance: (params: {
    workDate: string;
    checkIn?: string;
    checkOut?: string;
    breakMinutes?: number;
    isHolidayWork?: boolean;
  }) => number;
  requestLeave: (params: {
    employeeId: string;
    leaveDate: string;
    leaveType: LeaveType;
    reason: string;
    requestedBy: 'STAFF_SELF' | 'ADMIN';
  }) => { ok: boolean; leave?: LeaveRecord; error?: string };
  reviewLeaveRequest: (
    leaveId: string,
    decision: 'APPROVED' | 'REJECTED',
    rejectReason?: string
  ) => LeaveRecord | null;
  deleteLeaveRecord: (leaveId: string) => void;

  // '옷장정리' 이식 일정 캘린더 포스트잇 메모 액션
  createCalendarMemo: (payload: {
    dateKey: string;
    color: CalendarMemoColorKey;
    sticker: CalendarMemoStickerKey;
    title: string;
    content: string;
    isPinned: boolean;
    isPrivate?: boolean;
  }) => CalendarStickyMemo;
  updateCalendarMemo: (
    id: string,
    patch: Partial<
      Pick<
        CalendarStickyMemo,
        'color' | 'sticker' | 'title' | 'content' | 'isPinned' | 'isDone' | 'isPrivate'
      >
    >
  ) => CalendarStickyMemo | null;
  deleteCalendarMemo: (id: string) => void;

  // 매출 · 손익 관리(/admin/finance) 및 '옷장정리' 수거매입 연동 액션
  upsertFinanceEntry: (
    entry: Omit<FinanceEntry, 'id' | 'org_id' | 'month_key' | 'created_at' | 'updated_at'> & {
      id?: string;
    }
  ) => FinanceEntry;
  deleteFinanceEntry: (entryId: string) => void;
  copyRecurringExpensesFromPrevMonth: (targetMonth: string) => number;
  updateShipmentFinanceCost: (
    shipmentId: string,
    cost: ShipmentFinanceCost
  ) => Shipment | null;
  saveOtzzangSnapshot: (
    snapshot: Omit<OtzzangPurchaseSnapshot, 'id'>
  ) => OtzzangPurchaseSnapshot;
  deleteOtzzangSnapshot: (snapshotId: string) => void;
}

const BaleSyncContext = createContext<BaleSyncContextValue | null>(null);
const HighlightContext = createContext<Record<string, number>>({});
const EMPTY_HIGHLIGHTS: Record<string, number> = {};

// ---------------------------------------------------------------------------
// 내부 순수 도메인 헬퍼 함수들
// ---------------------------------------------------------------------------

function generateEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isValidSnapshot(candidate: unknown): candidate is BaleSyncStateSnapshot {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<BaleSyncStateSnapshot>;
  return (
    typeof obj.version === 'number' &&
    Boolean(obj.organization) &&
    Array.isArray(obj.items) &&
    Array.isArray(obj.ledger) &&
    Array.isArray(obj.devices) &&
    Array.isArray(obj.closings) &&
    Array.isArray(obj.categoryMetrics) &&
    Array.isArray(obj.shipments)
  );
}

/**
 * 다른 탭(/field 또는 /admin)이 직전에 기록한 변경사항을 덮어쓰지 않도록
 * 액션 직전 항상 LocalStorage의 최신 스냅샷을 우선 읽어옵니다.
 */
function readLatestSnapshotFromStorage(
  fallback: BaleSyncStateSnapshot
): BaleSyncStateSnapshot {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (isValidSnapshot(parsed)) {
      return parsed.version >= fallback.version ? parsed : fallback;
    }
  } catch {
    // 스토리지 접근 불가(시크릿 모드 쿼터 초과 등) 시 메모리 최신 상태 유지
  }
  return fallback;
}

function writeSnapshotToStorage(snapshot: BaleSyncStateSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // 쿼터 초과 등 예외 무시 (메모리 및 BroadcastChannel은 계속 동작)
  }
}

/**
 * 특정 작업일의 DailyClosing 레코드가 없으면 기본 OPEN 레코드를 생성해 반환합니다.
 */
function ensureClosingRecord(
  closings: DailyClosing[],
  orgId: string,
  workDate: string
): { closings: DailyClosing[]; closing: DailyClosing } {
  const existing = closings.find((c) => c.work_date === workDate);
  if (existing) {
    return { closings, closing: existing };
  }

  const created: DailyClosing = {
    id: generateEntityId('closing'),
    org_id: orgId || DEFAULT_ORG_ID,
    work_date: workDate,
    press_total_bales: 0,
    status: 'OPEN',
    memo: '',
  };

  return {
    closings: [...closings, created],
    closing: created,
  };
}

/**
 * 상차 품목 리스트에서 0 이하 수량을 제거하고, 동일 품목이 중복 입력된 경우 수량을 합산 정규화합니다.
 */
function normalizeShipmentLines(
  rawLines: { item_id: string; qty: number; applied_unit_price?: number }[],
  itemsMap: Map<string, BaleItem>
): ShipmentLineItem[] {
  const merged = new Map<string, ShipmentLineItem>();

  for (const line of rawLines) {
    const cleanQty = Math.floor(Number(line.qty) || 0);
    if (!line.item_id || cleanQty <= 0) continue;

    const item = itemsMap.get(line.item_id);
    const snapshotPrice =
      typeof line.applied_unit_price === 'number' &&
      Number.isFinite(line.applied_unit_price)
        ? line.applied_unit_price
        : (item?.unit_price ?? 0);

    const prev = merged.get(line.item_id);
    if (prev) {
      merged.set(line.item_id, {
        item_id: line.item_id,
        qty: prev.qty + cleanQty,
        applied_unit_price: prev.applied_unit_price,
      });
    } else {
      merged.set(line.item_id, {
        item_id: line.item_id,
        qty: cleanQty,
        applied_unit_price: snapshotPrice,
      });
    }
  }

  return Array.from(merged.values());
}

/**
 * [원장 무결성 핵심 함수] 컨테이너 선적 상태에 따라 SHIPMENT 원장을 원자적으로 재동기화합니다.
 * - PREPARING: 해당 shipment.id의 모든 SHIPMENT 원장을 제거하여 창고 현재고 유지/복원
 * - OUTBOUND / SHIPPED: 기존 해당 shipment.id의 원장을 모두 걷어낸 뒤 각 품목별 -qty 원장을 정확히 1회 생성
 *   (따라서 OUTBOUND <-> SHIPPED 간 전환이나 수량 편집 시에도 절대 중복 차감되지 않습니다.)
 */
function syncShipmentLedgerEntries(
  ledger: StockLedgerEntry[],
  shipment: Shipment,
  nowIso: string
): StockLedgerEntry[] {
  // 기존에 동일 선적건으로 기록된 원장 레코드 수집 (단가/생성시각 보존 참조용)
  const prevByItem = new Map<string, StockLedgerEntry>();
  for (const entry of ledger) {
    if (entry.shipment_id === shipment.id && entry.tx_type === 'SHIPMENT') {
      prevByItem.set(entry.item_id, entry);
    }
  }

  // 1단계: 기존 선적 원장 전량 제거
  const strippedLedger = ledger.filter(
    (entry) => entry.shipment_id !== shipment.id
  );

  // 2단계: PREPARING(출고준비)이면 재고 차감 없이 즉시 반환
  if (shipment.status === 'PREPARING') {
    return strippedLedger;
  }

  // 3단계: OUTBOUND 또는 SHIPPED이면 상차 명세 기준 정확히 1회 음수(-qty) 원장 생성
  const outboundEntries: StockLedgerEntry[] = shipment.lines
    .filter((line) => line.qty > 0)
    .map((line) => {
      const prevEntry = prevByItem.get(line.item_id);
      return {
        id: prevEntry?.id ?? generateEntityId('led-ship'),
        org_id: shipment.org_id,
        tx_date: shipment.ship_date,
        tx_type: 'SHIPMENT',
        item_id: line.item_id,
        qty_change: -Math.abs(line.qty),
        applied_unit_price: line.applied_unit_price,
        closing_id: null,
        shipment_id: shipment.id,
        device_id: null,
        note: `${shipment.title}${shipment.container_no ? ` (${shipment.container_no})` : ''} 출고 차감`,
        created_at: prevEntry?.created_at ?? nowIso,
      };
    });

  return [...strippedLedger, ...outboundEntries];
}

/**
 * 활성 기기들과 겹치지 않는 고유 6자리 숫자 PIN을 발급합니다.
 */
function generateUniquePin(devices: PairedDevice[]): string {
  const usedPins = new Set(devices.map((d) => d.pairing_pin));
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = String(Math.floor(100000 + Math.random() * 900000));
    if (!usedPins.has(candidate)) {
      return candidate;
    }
  }
  return String(Date.now()).slice(-6).padStart(6, '1');
}

function createPinExpiresAtIso(hours = 24): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

const DEFAULT_ORG_NAME = '온누리엘디 무역 (Onnuri LD Trading)';
const DEFAULT_SELLER_EN_NAME = 'Onnuri LD Trading Co., Ltd.';
const DEFAULT_SELLER_EN_ADDRESS = 'Republic of Korea';
const DEFAULT_SECURITY_PIN = '1234';
const DEFAULT_STAFF_PIN = '0000';

function normalizeClientSnapshot(
  snapshot: BaleSyncStateSnapshot
): BaleSyncStateSnapshot {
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

function prependAuditLog(
  logs: AuditLogEntry[] | undefined,
  entry: AuditLogEntry
): AuditLogEntry[] {
  return [entry, ...(logs ?? [])].slice(0, MAX_AUDIT_LOGS);
}

function prependFeedEvent(
  events: RealtimeFeedEvent[],
  newEvent: RealtimeFeedEvent
): RealtimeFeedEvent[] {
  return [newEvent, ...events].slice(0, MAX_RECENT_EVENTS);
}

// ---------------------------------------------------------------------------
// Provider 구현
// ---------------------------------------------------------------------------

export function BaleSyncProvider({ children }: { children: React.ReactNode }) {
  // SSR 첫 렌더와 클라이언트 초기 렌더 간 일관성을 위해 결정론적 시드로 시작 후 마운트 즉시 Hydration 수행
  const [state, setState] = useState<BaleSyncStateSnapshot>(() =>
    createInitialDemoState()
  );
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [isServerSynced, setIsServerSynced] = useState<boolean>(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [isAdminAuthLoaded, setIsAdminAuthLoaded] = useState<boolean>(false);
  const adminRoleRef = useRef<AdminRole | null>(null);
  adminRoleRef.current = adminRole;
  const [staffEmployeeId, setStaffEmployeeId] = useState<string | null>(null);
  const [isStaffAuthLoaded, setIsStaffAuthLoaded] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(DEFAULT_WORK_DATE);
  const [currency, setCurrencyState] = useState<CurrencyCode>('USD');
  const [exchangeRateMeta, setExchangeRateMeta] = useState<ExchangeRateMeta>({
    updatedAt: null,
    source: 'fallback',
    provider: 'default',
    isRefreshing: false,
  });
  const [highlightedItemIds, setHighlightedItemIds] = useState<
    Record<string, number>
  >({});

  const syncMode: SyncMode = isSupabaseConfigured()
    ? 'SUPABASE'
    : 'LOCAL_REALTIME';

  const stateRef = useRef<BaleSyncStateSnapshot>(state);
  stateRef.current = state;

  const tabIdRef = useRef<string>('');
  if (!tabIdRef.current) {
    tabIdRef.current = generateEntityId('tab');
  }

  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const supabaseChannelRef = useRef<RealtimeChannel | null>(null);
  const highlightTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  /**
   * 실시간 변경된 품목 ID에 타임스탬프를 기록하고 2.6초 후 자동으로 해제하여
   * /admin/production 등에서 부드러운 행 플래시 하이라이트 효과를 구동합니다.
   */
  const registerHighlights = useCallback((itemIds: string[]) => {
    const uniqueIds = Array.from(new Set(itemIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const now = Date.now();
    setHighlightedItemIds((prev) => {
      const next = { ...prev };
      for (const id of uniqueIds) {
        next[id] = now;
      }
      return next;
    });

    for (const id of uniqueIds) {
      const existingTimer = highlightTimersRef.current.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }
      const timer = setTimeout(() => {
        setHighlightedItemIds((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        highlightTimersRef.current.delete(id);
      }, HIGHLIGHT_DURATION_MS);

      highlightTimersRef.current.set(id, timer);
    }
  }, []);

  /**
   * 외부 탭(BroadcastChannel / storage 이벤트 / Supabase Realtime)으로부터 수신한 스냅샷 반영
   */
  const applyIncomingSnapshot = useCallback(
    (
      incoming: BaleSyncStateSnapshot,
      explicitHighlightIds?: string[],
      persistToLocalStorage = false
    ) => {
      if (!isValidSnapshot(incoming)) return;
      if (incoming.version <= stateRef.current.version) return;

      const normalized = normalizeClientSnapshot(incoming);
      const prevTopEventId = stateRef.current.recentEvents[0]?.id;
      stateRef.current = normalized;
      setState(normalized);
      setCurrencyState(normalized.organization.default_currency);

      if (persistToLocalStorage) {
        writeSnapshotToStorage(normalized);
      }

      if (explicitHighlightIds && explicitHighlightIds.length > 0) {
        registerHighlights(explicitHighlightIds);
      } else {
        // storage 이벤트로만 전파된 경우 새로 추가된 최신 이벤트에서 변경 품목 추출
        const newestEvent = incoming.recentEvents[0];
        if (
          newestEvent &&
          newestEvent.id !== prevTopEventId &&
          newestEvent.item_id
        ) {
          registerHighlights([newestEvent.item_id]);
        }
      }
    },
    [registerHighlights]
  );

  /**
   * 초기 서버(/api/state) + LocalStorage Hydration + SSE(/api/events) + BroadcastChannel + Supabase Realtime 구독 설정
   * - 실제 스마트폰이 QR을 찍고 처음 접속할 때 PC가 방금 발급한 6자리 PIN을 즉시 인식할 수 있도록
   *   /api/state에서 최신 서버 스냅샷을 먼저 동기화한 뒤 isHydrated를 true로 전환합니다.
   */
  useEffect(() => {
    let cancelled = false;
    let hasLocalStoredSnapshot = false;

    // 1) LocalStorage 캐시 선로드
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidSnapshot(parsed)) {
          const normalizedLocal = normalizeClientSnapshot(parsed);
          hasLocalStoredSnapshot = true;
          stateRef.current = normalizedLocal;
          setState(normalizedLocal);
          setCurrencyState(normalizedLocal.organization.default_currency);
          if (normalizedLocal !== parsed) {
            writeSnapshotToStorage(normalizedLocal);
          }
          // 캐시가 존재하는 PC는 스켈레톤 대기 없이 0ms 즉시 렌더링(Stale-While-Revalidate)
          setIsHydrated(true);
        } else {
          writeSnapshotToStorage(stateRef.current);
        }
      } else {
        writeSnapshotToStorage(stateRef.current);
      }
    } catch {
      // 스토리지 비활성 환경 폴백
    }

    // 1-B) 사내 LAN 중앙 허브(/api/state)에서 최신 상태 동기화 후 Hydration 완료
    const abortCtrl = new AbortController();
    const fetchTimeout = window.setTimeout(() => abortCtrl.abort(), 2500);

    void (async () => {
      try {
        const res = await fetch('/api/state', {
          cache: 'no-store',
          signal: abortCtrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { snapshot?: BaleSyncStateSnapshot };
          if (!cancelled && data?.snapshot && isValidSnapshot(data.snapshot)) {
            const serverSnap = normalizeClientSnapshot(data.snapshot);
            const localSnap = stateRef.current;

            if (!hasLocalStoredSnapshot || serverSnap.version >= localSnap.version) {
              stateRef.current = serverSnap;
              setState(serverSnap);
              setCurrencyState(serverSnap.organization.default_currency);
              writeSnapshotToStorage(serverSnap);
            } else if (localSnap.version > serverSnap.version) {
              // PC 로컬 상태가 서버보다 최신이면 서버 허브로 1회 동기화
              void fetch('/api/state', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  snapshot: localSnap,
                  senderTabId: tabIdRef.current,
                  highlightedIds: [],
                }),
              }).catch(() => {});
            }
          }
        }
      } catch {
        // 오프라인/정적 환경에서는 로컬 스냅샷으로 자동 폴백
      } finally {
        window.clearTimeout(fetchTimeout);
        if (!cancelled) {
          setIsServerSynced(true);
          setIsHydrated(true);
        }
      }
    })();

    // 1-C) 사내 LAN 멀티 기기(PC ↔ 실제 스마트폰) 실시간 푸시 수신용 SSE 스트림
    let eventSource: EventSource | null = null;
    if (typeof window !== 'undefined' && 'EventSource' in window) {
      try {
        eventSource = new EventSource('/api/events');
        eventSource.addEventListener('state', (evt) => {
          try {
            const msg = JSON.parse((evt as MessageEvent<string>).data) as RealtimeBroadcastMessage;
            if (!msg || msg.senderTabId === tabIdRef.current) return;
            applyIncomingSnapshot(msg.snapshot, msg.highlightedIds, true);
          } catch {
            // 이벤트 파싱 오류 무시
          }
        });
      } catch {
        // SSE 미지원 시 폴백
      }
    }

    // 2) 동일 브라우저 멀티 창(/admin <-> /field) 초저지연 동기화용 BroadcastChannel
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = (event: MessageEvent<RealtimeBroadcastMessage>) => {
        const msg = event.data;
        if (!msg || msg.senderTabId === tabIdRef.current) return;
        applyIncomingSnapshot(msg.snapshot, msg.highlightedIds, false);
      };
      broadcastChannelRef.current = bc;
    }

    // 3) BroadcastChannel 미지원 환경 및 탭 간 스토리지 변경 백업 이벤트 리스너
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (isValidSnapshot(parsed)) {
          applyIncomingSnapshot(parsed);
        }
      } catch {
        // JSON 파싱 실패 무시
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // 4) Supabase 환경변수 설정 시 원격 기기 간 실시간 브로드캐스트 채널 연결
    const supabase = getSupabaseClient();
    let sbChannel: RealtimeChannel | null = null;
    if (supabase) {
      sbChannel = supabase
        .channel(SUPABASE_REALTIME_CHANNEL, {
          config: { broadcast: { self: false } },
        })
        .on('broadcast', { event: 'balesync-state-sync' }, ({ payload }) => {
          const msg = payload as RealtimeBroadcastMessage | undefined;
          if (!msg || msg.senderTabId === tabIdRef.current) return;
          applyIncomingSnapshot(msg.snapshot, msg.highlightedIds, true);
        })
        .subscribe();

      supabaseChannelRef.current = sbChannel;
    }

    const timersMap = highlightTimersRef.current;

    return () => {
      cancelled = true;
      window.clearTimeout(fetchTimeout);
      abortCtrl.abort();
      window.removeEventListener('storage', handleStorageEvent);
      if (eventSource) {
        eventSource.close();
      }
      if (bc) {
        bc.close();
        broadcastChannelRef.current = null;
      }
      if (supabase && sbChannel) {
        void supabase.removeChannel(sbChannel);
        supabaseChannelRef.current = null;
      }
      timersMap.forEach((timer) => clearTimeout(timer));
      timersMap.clear();
    };
  }, [applyIncomingSnapshot]);

  /**
   * [원자적 커밋 엔진]
   * 최신 LocalStorage 스냅샷 읽기 -> 도메인 변이 실행 -> 버전 증가 -> 영속화 -> LAN 서버 허브(/api/state) 및 실시간 채널 전파
   */
  const commitMutation = useCallback(
    <TResult,>(
      recipe: (base: BaleSyncStateSnapshot) => {
        nextState?: BaleSyncStateSnapshot;
        highlightedIds?: string[];
        forceReset?: boolean;
        result: TResult;
      }
    ): TResult => {
      const latestBase = readLatestSnapshotFromStorage(stateRef.current);
      const {
        nextState,
        highlightedIds = [],
        forceReset = false,
        result,
      } = recipe(latestBase);

      if (!nextState) {
        return result;
      }

      const committedSnapshot: BaleSyncStateSnapshot = {
        ...nextState,
        version: Math.max(latestBase.version, stateRef.current.version) + 1,
      };

      stateRef.current = committedSnapshot;
      setState(committedSnapshot);
      writeSnapshotToStorage(committedSnapshot);

      if (highlightedIds.length > 0) {
        registerHighlights(highlightedIds);
      }

      const message: RealtimeBroadcastMessage = {
        senderTabId: tabIdRef.current,
        snapshot: committedSnapshot,
        highlightedIds,
        timestamp: Date.now(),
      };

      // 사내 LAN 서버 허브(/api/state)로 커밋하여 물리적으로 다른 스마트폰/PC에 SSE 브로드캐스트
      if (typeof window !== 'undefined') {
        void fetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            snapshot: committedSnapshot,
            senderTabId: tabIdRef.current,
            highlightedIds,
            forceReset,
          }),
        }).catch(() => {
          // 오프라인 상태에서는 로컬 스토리지 폴백 유지
        });
      }

      if (broadcastChannelRef.current) {
        try {
          broadcastChannelRef.current.postMessage(message);
        } catch {
          // 닫힌 채널 예외 무시
        }
      }

      if (supabaseChannelRef.current) {
        void supabaseChannelRef.current.send({
          type: 'broadcast',
          event: 'balesync-state-sync',
          payload: message,
        });
      }

      return result;
    },
    [registerHighlights]
  );

  // -------------------------------------------------------------------------
  // 통화 및 환율 설정 액션
  // -------------------------------------------------------------------------

  const setCurrency = useCallback(
    (nextCurrency: CurrencyCode) => {
      setCurrencyState(nextCurrency);
      commitMutation((base) => {
        if (base.organization.default_currency === nextCurrency) {
          return { result: undefined };
        }
        return {
          nextState: {
            ...base,
            organization: {
              ...base.organization,
              default_currency: nextCurrency,
            },
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const setExchangeRateKrw = useCallback(
    (rate: number) => {
      const safeRate = Math.max(100, Number((Number(rate) || 1400).toFixed(2)));
      commitMutation((base) => ({
        nextState: {
          ...base,
          organization: {
            ...base.organization,
            exchange_rate_krw: safeRate,
            exchange_rate_updated_at: new Date().toISOString(),
          },
        },
        result: undefined,
      }));
    },
    [commitMutation]
  );

  /**
   * 실시간 USD → KRW 환율을 /api/exchange-rate에서 동기화합니다.
   */
  const refreshExchangeRate = useCallback(async (force = false) => {
    setExchangeRateMeta((prev) => ({ ...prev, isRefreshing: true }));
    try {
      const res = await fetch(
        force ? '/api/exchange-rate?force=1' : '/api/exchange-rate',
        { cache: 'no-store' }
      );
      if (!res.ok) throw new Error('Exchange rate fetch failed');
      const data = (await res.json()) as {
        rate?: number;
        updatedAt?: string;
        source?: 'live' | 'cache' | 'fallback';
        provider?: string;
      };

      const nextRate = Number(data.rate);
      if (Number.isFinite(nextRate) && nextRate > 500 && nextRate < 5000) {
        const rounded = Number(nextRate.toFixed(2));
        const updatedAt = data.updatedAt ?? new Date().toISOString();
        setExchangeRateMeta({
          updatedAt,
          source: data.source ?? 'live',
          provider: data.provider ?? 'live',
          isRefreshing: false,
        });

        // 현재 저장된 환율과 차이가 있거나 강제 갱신인 경우 스토어에 동기화
        if (
          force ||
          Math.abs(stateRef.current.organization.exchange_rate_krw - rounded) >= 0.01
        ) {
          setState((prev) => {
            const updated: BaleSyncStateSnapshot = {
              ...prev,
              organization: {
                ...prev.organization,
                exchange_rate_krw: rounded,
                exchange_rate_updated_at: updatedAt,
              },
            };
            stateRef.current = updated;
            writeSnapshotToStorage(updated);
            return updated;
          });
        }
        return;
      }
      setExchangeRateMeta((prev) => ({ ...prev, isRefreshing: false }));
    } catch {
      setExchangeRateMeta((prev) => ({ ...prev, isRefreshing: false }));
    }
  }, []);

  // 앱 최초 마운트 시 관리자 로그인 세션 복원 + 실시간 환율 자동 동기화 + 15분 주기 백그라운드 갱신
  useEffect(() => {
    try {
      const savedRole = window.localStorage.getItem(ADMIN_AUTH_STORAGE_KEY);
      if (savedRole === 'OWNER' || savedRole === 'STAFF') {
        setAdminRole(savedRole);
        adminRoleRef.current = savedRole;
      }
      const savedStaffId = window.localStorage.getItem(STAFF_AUTH_STORAGE_KEY);
      if (savedStaffId) {
        setStaffEmployeeId(savedStaffId);
      }
    } catch {
      // 스토리지 비활성 환경 폴백
    } finally {
      setIsAdminAuthLoaded(true);
      setIsStaffAuthLoaded(true);
    }

    void refreshExchangeRate(false);
    const intervalId = window.setInterval(() => {
      void refreshExchangeRate(false);
    }, 15 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [refreshExchangeRate]);

  const getAdminActor = useCallback((): {
    actor_type: 'OWNER' | 'STAFF';
    actor_name: string;
  } => {
    if (adminRoleRef.current === 'STAFF') {
      return { actor_type: 'STAFF', actor_name: '사무직원 (Staff)' };
    }
    return { actor_type: 'OWNER', actor_name: '사장님 (Owner)' };
  }, []);

  const loginAdmin = useCallback(
    (role: AdminRole, pin: string): { ok: boolean; error?: string } => {
      const org = stateRef.current.organization;
      const expectedPin =
        role === 'OWNER'
          ? org.security_pin?.trim() || DEFAULT_SECURITY_PIN
          : org.staff_pin?.trim() || DEFAULT_STAFF_PIN;

      if (pin.trim() !== expectedPin) {
        return {
          ok: false,
          error:
            role === 'OWNER'
              ? '사장님 비밀번호가 올바르지 않습니다. (초기값: 1234)'
              : '사무직원 비밀번호가 올바르지 않습니다. (초기값: 0000)',
        };
      }

      setAdminRole(role);
      adminRoleRef.current = role;
      try {
        window.localStorage.setItem(ADMIN_AUTH_STORAGE_KEY, role);
      } catch {
        // 스토리지 비활성 무시
      }
      return { ok: true };
    },
    []
  );

  const logoutAdmin = useCallback(() => {
    setAdminRole(null);
    adminRoleRef.current = null;
    try {
      window.localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    } catch {
      // 무시
    }
  }, []);

  const verifySecurityPin = useCallback((pin: string): boolean => {
    const activePin =
      stateRef.current.organization.security_pin?.trim() || DEFAULT_SECURITY_PIN;
    return pin.trim() === activePin;
  }, []);

  const updateOrganizationSettings = useCallback(
    (params: UpdateOrganizationSettingsParams): { ok: boolean; error?: string } => {
      return commitMutation<{ ok: boolean; error?: string }>((base) => {
        const activePin =
          base.organization.security_pin?.trim() || DEFAULT_SECURITY_PIN;
        const activeStaffPin =
          base.organization.staff_pin?.trim() || DEFAULT_STAFF_PIN;

        const wantsOwnerPinChange =
          params.newPin !== undefined && params.newPin.trim().length > 0;
        const wantsStaffPinChange =
          params.newStaffPin !== undefined && params.newStaffPin.trim().length > 0;

        if (wantsOwnerPinChange || wantsStaffPinChange) {
          if ((params.currentPin ?? '').trim() !== activePin) {
            return {
              result: {
                ok: false,
                error:
                  '현재 사장님 비밀번호가 일치하지 않습니다. (Invalid owner PIN)',
              },
            };
          }
          if (wantsOwnerPinChange) {
            const cleanNew = params.newPin!.trim();
            if (cleanNew.length < 4 || cleanNew.length > 12) {
              return {
                result: {
                  ok: false,
                  error:
                    '새 사장님 비밀번호는 4~12자리로 입력해 주세요. (4-12 characters)',
                },
              };
            }
          }
          if (wantsStaffPinChange) {
            const cleanStaff = params.newStaffPin!.trim();
            if (cleanStaff.length < 4 || cleanStaff.length > 12) {
              return {
                result: {
                  ok: false,
                  error:
                    '새 사무직원 비밀번호는 4~12자리로 입력해 주세요. (4-12 characters)',
                },
              };
            }
          }
        }

        const nextName =
          params.name !== undefined && params.name.trim()
            ? params.name.trim()
            : base.organization.name;
        const nextSellerEnName =
          params.sellerEnName !== undefined && params.sellerEnName.trim()
            ? params.sellerEnName.trim()
            : base.organization.seller_en_name || DEFAULT_SELLER_EN_NAME;
        const nextSellerEnAddress =
          params.sellerEnAddress !== undefined
            ? params.sellerEnAddress.trim() || DEFAULT_SELLER_EN_ADDRESS
            : base.organization.seller_en_address || DEFAULT_SELLER_EN_ADDRESS;
        const nextPin = wantsOwnerPinChange ? params.newPin!.trim() : activePin;
        const nextStaffPin = wantsStaffPinChange
          ? params.newStaffPin!.trim()
          : activeStaffPin;

        return {
          nextState: {
            ...base,
            organization: {
              ...base.organization,
              name: nextName,
              seller_en_name: nextSellerEnName,
              seller_en_address: nextSellerEnAddress,
              security_pin: nextPin,
              staff_pin: nextStaffPin,
            },
          },
          result: { ok: true },
        };
      });
    },
    [commitMutation]
  );

  /**
   * 전체 재고 수량 0 리셋 (보안 비밀번호 보호 + stock_ledger ADJUSTMENT 원장 일괄 상계)
   * - 원장 무결성 원칙을 준수하여 숫자를 덮어쓰지 않고, 현재고가 0이 아닌 모든 품목에
   *   `-currentStockQty` 만큼 ADJUSTMENT 상계 트랜잭션을 원자적으로 추가합니다.
   */
  const resetAllStocksToZero = useCallback(
    (params: ResetAllStocksParams): ResetAllStocksResult => {
      return commitMutation<ResetAllStocksResult>((base) => {
        const activePin =
          base.organization.security_pin?.trim() || DEFAULT_SECURITY_PIN;
        if (params.securityPin.trim() !== activePin) {
          return {
            result: {
              ok: false,
              resetItemCount: 0,
              resetTotalBales: 0,
              error: '보안 비밀번호가 올바르지 않습니다. (Invalid security password)',
            },
          };
        }

        const stockByItem = new Map<string, number>();
        for (const entry of base.ledger) {
          stockByItem.set(
            entry.item_id,
            (stockByItem.get(entry.item_id) ?? 0) + entry.qty_change
          );
        }

        const txDate = params.workDate ?? selectedDate;
        const nowIso = new Date().toISOString();
        const reasonNote =
          params.note?.trim() ||
          '관리자 전체 재고 0 리셋 (Full Stock Reset to Zero)';

        const newEntries: StockLedgerEntry[] = [];
        const touchedIds: string[] = [];
        let resetTotalBales = 0;

        for (const item of base.items) {
          const currentQty = stockByItem.get(item.id) ?? 0;
          if (currentQty === 0) continue;

          newEntries.push({
            id: generateEntityId('led'),
            org_id: base.organization.id,
            tx_date: txDate,
            tx_type: 'ADJUSTMENT',
            item_id: item.id,
            qty_change: -currentQty,
            applied_unit_price: item.unit_price,
            closing_id: null,
            shipment_id: null,
            device_id: null,
            note: reasonNote,
            created_at: nowIso,
          });
          touchedIds.push(item.id);
          resetTotalBales += Math.abs(currentQty);
        }

        if (newEntries.length === 0) {
          return {
            result: {
              ok: true,
              resetItemCount: 0,
              resetTotalBales: 0,
            },
          };
        }

        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'QUICK_ADJUST',
          summary: `전체 재고 0 리셋 완료 (${newEntries.length}개 품목 · 총 ${resetTotalBales.toLocaleString('en-US')} Bales 상계)`,
        };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: txDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'STOCK_RESET',
          qty_delta: -resetTotalBales,
          summary: `전체 재고 0 리셋 (${newEntries.length}개 품목 · 총 ${resetTotalBales.toLocaleString('en-US')} Bales 상계)`,
          note: reasonNote,
        };

        return {
          nextState: {
            ...base,
            ledger: [...base.ledger, ...newEntries],
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          highlightedIds: touchedIds,
          result: {
            ok: true,
            resetItemCount: newEntries.length,
            resetTotalBales,
          },
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  // -------------------------------------------------------------------------
  // 계산 셀렉터 / 헬퍼 (stock_ledger 단일 진실 공급원 합산)
  // -------------------------------------------------------------------------

  const categoryOrderMap = useMemo(() => {
    const map = new Map<CategoryKo, number>();
    CATEGORIES.forEach((c) => map.set(c.ko, c.order));
    return map;
  }, []);

  const getComputedStocks = useCallback(
    (workDate?: string): ComputedItemStock[] => {
      const targetDate = workDate ?? selectedDate;
      const currentStockByItem = new Map<string, number>();
      const todayProdByItem = new Map<string, number>();

      // 원장 1회 순회(O(N))로 전체 현재고와 선택 일자 금일 생산량을 동시 계산
      for (const entry of state.ledger) {
        currentStockByItem.set(
          entry.item_id,
          (currentStockByItem.get(entry.item_id) ?? 0) + entry.qty_change
        );

        if (entry.tx_type === 'PRODUCTION' && entry.tx_date === targetDate) {
          todayProdByItem.set(
            entry.item_id,
            (todayProdByItem.get(entry.item_id) ?? 0) + entry.qty_change
          );
        }
      }

      const sortedItems = [...state.items].sort((a, b) => {
        const catDiff =
          (categoryOrderMap.get(a.category_ko) ?? 99) -
          (categoryOrderMap.get(b.category_ko) ?? 99);
        if (catDiff !== 0) return catDiff;
        return a.sort_order - b.sort_order;
      });

      const computed: ComputedItemStock[] = [];
      for (const item of sortedItems) {
        const todayProdQty = todayProdByItem.get(item.id) ?? 0;
        const currentStockQty = currentStockByItem.get(item.id) ?? 0;

        // 비활성 품목이라도 재고나 당일 생산 이력이 남아 있으면 자산 누락 방지를 위해 포함
        if (!item.is_active && currentStockQty === 0 && todayProdQty === 0) {
          continue;
        }

        computed.push({
          item,
          todayProdQty,
          currentStockQty,
          totalWeightKg: currentStockQty * item.weight_kg,
          estValueUsd: Number((currentStockQty * item.unit_price).toFixed(2)),
        });
      }

      return computed;
    },
    [categoryOrderMap, selectedDate, state.items, state.ledger]
  );

  const getDailyClosing = useCallback(
    (workDate: string): DailyClosing => {
      const found = state.closings.find((c) => c.work_date === workDate);
      if (found) return found;

      return {
        id: `closing-virtual-${workDate}`,
        org_id: state.organization.id || DEFAULT_ORG_ID,
        work_date: workDate,
        press_total_bales: 0,
        status: 'OPEN',
        memo: '',
      };
    },
    [state.closings, state.organization.id]
  );

  const getCategoryMetrics = useCallback(
    (workDate: string): DailyCategoryMetric[] => {
      const closing = getDailyClosing(workDate);

      return CATEGORIES.map((cat) => {
        const existing = state.categoryMetrics.find(
          (m) => m.work_date === workDate && m.category_ko === cat.ko
        );

        if (existing) {
          const recalculatedTotal = Number(
            existing.trash_weights_json
              .reduce((sum, w) => sum + w, 0)
              .toFixed(1)
          );
          return {
            ...existing,
            trash_total_kg: recalculatedTotal,
          };
        }

        return {
          id: `metric-virtual-${workDate}-${cat.ko}`,
          closing_id: closing.id,
          work_date: workDate,
          category_ko: cat.ko,
          trash_weights_json: [],
          trash_total_kg: 0,
          shop_out_qty: 0,
        };
      });
    },
    [getDailyClosing, state.categoryMetrics]
  );

  // -------------------------------------------------------------------------
  // 일일 생산 & 현장 카운터 액션
  // -------------------------------------------------------------------------

  const recordProductionDelta = useCallback(
    ({
      itemId,
      delta,
      workDate,
      deviceId = null,
      isUndo = false,
      measuredWeightKg,
    }: RecordProductionDeltaParams): RecordProductionDeltaResult => {
      const targetDate = workDate ?? selectedDate;
      const cleanDelta = Math.trunc(Number(delta) || 0);

      return commitMutation<RecordProductionDeltaResult>((base) => {
        const item = base.items.find((i) => i.id === itemId);
        if (!item) {
          return {
            result: {
              ok: false,
              newTodayQty: 0,
              error: '존재하지 않는 품목입니다. (Item not found)',
            },
          };
        }

        const currentTodayQty = base.ledger.reduce((sum, entry) => {
          if (
            entry.item_id === itemId &&
            entry.tx_type === 'PRODUCTION' &&
            entry.tx_date === targetDate
          ) {
            return sum + entry.qty_change;
          }
          return sum;
        }, 0);

        if (cleanDelta === 0) {
          return {
            result: {
              ok: false,
              newTodayQty: currentTodayQty,
              error: '변경 수량이 0입니다. (Zero delta)',
            },
          };
        }

        const newTodayQty = currentTodayQty + cleanDelta;
        if (newTodayQty < 0) {
          return {
            result: {
              ok: false,
              newTodayQty: currentTodayQty,
              error:
                '금일 생산 수량은 0 미만으로 차감할 수 없습니다. (Cannot reduce below 0)',
            },
          };
        }

        const nowIso = new Date().toISOString();
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          targetDate
        );

        const newEntry: StockLedgerEntry = {
          id: generateEntityId('led-prod'),
          org_id: base.organization.id,
          tx_date: targetDate,
          tx_type: 'PRODUCTION',
          item_id: item.id,
          qty_change: cleanDelta,
          applied_unit_price: item.unit_price,
          measured_weight_kg:
            typeof measuredWeightKg === 'number' && measuredWeightKg > 0
              ? Number(measuredWeightKg.toFixed(1))
              : undefined,
          closing_id: closing.id,
          shipment_id: null,
          device_id: deviceId ?? null,
          note: isUndo
            ? '현장 카운터 실행취소 (Field Undo)'
            : typeof measuredWeightKg === 'number' && measuredWeightKg > 0
              ? `Wi-Fi 저울 자동 계근 (${measuredWeightKg.toFixed(1)}kg)`
              : cleanDelta > 0
                ? '일일 생산 입고 (Production +)'
                : '일일 생산 수량 차감 (Production -)',
          created_at: nowIso,
        };

        let matchedDeviceName = 'PC 관제실 (Admin Desk)';
        let matchedWorkerName = '';
        const nextDevices = base.devices.map((dev) => {
          if (deviceId && dev.id === deviceId) {
            matchedDeviceName = dev.device_name;
            matchedWorkerName = dev.worker_name?.trim() || dev.device_name;
            return { ...dev, last_seen_at: nowIso };
          }
          return dev;
        });

        const adminActor = getAdminActor();
        const actorType = deviceId ? 'FIELD' : adminActor.actor_type;
        const actorName = deviceId
          ? matchedWorkerName || matchedDeviceName
          : adminActor.actor_name;

        const signedText = cleanDelta > 0 ? `+${cleanDelta}` : `${cleanDelta}`;
        const catCompact = getCategoryLabel(item.category_ko, true);
        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: isUndo ? 'PRODUCTION_UNDO' : 'PRODUCTION_DELTA',
          item_id: item.id,
          item_code: item.code,
          category_ko: item.category_ko,
          delta: cleanDelta,
          today_qty: newTodayQty,
          device_id: deviceId ?? undefined,
          device_name: matchedDeviceName,
          summary: `[${catCompact}] ${item.code} ${item.name_ko} ${signedText} Bale${
            typeof measuredWeightKg === 'number' && measuredWeightKg > 0
              ? ` · 실측 ${measuredWeightKg.toFixed(1)}kg`
              : ''
          }${isUndo ? ' (취소 Undo)' : ''} (금일 ${newTodayQty} Bales) · ${actorName}`,
        };

        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: targetDate,
          actor_type: actorType,
          actor_name: actorName,
          device_id: deviceId ?? null,
          device_name: deviceId ? matchedDeviceName : null,
          action: isUndo ? 'PRODUCTION_UNDO' : 'PRODUCTION_DELTA',
          item_id: item.id,
          item_code: item.code,
          item_name: item.name_ko,
          category_ko: item.category_ko,
          qty_delta: cleanDelta,
          weight_kg:
            typeof measuredWeightKg === 'number' && measuredWeightKg > 0
              ? Number(measuredWeightKg.toFixed(1))
              : item.weight_kg * Math.abs(cleanDelta),
          summary: `[${catCompact}] ${item.code} ${item.name_ko} ${signedText} Bale (금일 ${newTodayQty} Bales)`,
          note: newEntry.note,
        };

        return {
          nextState: {
            ...base,
            closings,
            devices: nextDevices,
            ledger: [...base.ledger, newEntry],
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          highlightedIds: [item.id],
          result: {
            ok: true,
            newTodayQty,
            ledgerEntryId: newEntry.id,
          },
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const setTodayProductionExact = useCallback(
    ({
      itemId,
      targetQty,
      workDate,
    }: SetTodayProductionExactParams): SetTodayProductionExactResult => {
      const targetDate = workDate ?? selectedDate;
      const sanitizedTarget = Math.max(0, Math.floor(Number(targetQty) || 0));

      return commitMutation<SetTodayProductionExactResult>((base) => {
        const item = base.items.find((i) => i.id === itemId);
        if (!item) {
          return {
            result: {
              ok: false,
              newTodayQty: 0,
              delta: 0,
              error: '존재하지 않는 품목입니다. (Item not found)',
            },
          };
        }

        const currentTodayQty = base.ledger.reduce((sum, entry) => {
          if (
            entry.item_id === itemId &&
            entry.tx_type === 'PRODUCTION' &&
            entry.tx_date === targetDate
          ) {
            return sum + entry.qty_change;
          }
          return sum;
        }, 0);

        const delta = sanitizedTarget - currentTodayQty;
        if (delta === 0) {
          return {
            result: {
              ok: true,
              newTodayQty: currentTodayQty,
              delta: 0,
            },
          };
        }

        const nowIso = new Date().toISOString();
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          targetDate
        );

        const newEntry: StockLedgerEntry = {
          id: generateEntityId('led-prod'),
          org_id: base.organization.id,
          tx_date: targetDate,
          tx_type: 'PRODUCTION',
          item_id: item.id,
          qty_change: delta,
          applied_unit_price: item.unit_price,
          closing_id: closing.id,
          shipment_id: null,
          device_id: null,
          note: `PC 그리드 직접 입력 (${currentTodayQty} → ${sanitizedTarget} Bales)`,
          created_at: nowIso,
        };

        const signedText = delta > 0 ? `+${delta}` : `${delta}`;
        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'PRODUCTION_DELTA',
          item_id: item.id,
          item_code: item.code,
          category_ko: item.category_ko,
          delta,
          today_qty: sanitizedTarget,
          device_name: 'PC 관제실 (Admin Grid)',
          summary: `[${getCategoryLabel(item.category_ko, true)}] ${item.code} ${item.name_ko} ${signedText} Bale (금일 ${sanitizedTarget} Bales) · PC 그리드 수정`,
        };

        return {
          nextState: {
            ...base,
            closings,
            ledger: [...base.ledger, newEntry],
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
          },
          highlightedIds: [item.id],
          result: {
            ok: true,
            newTodayQty: sanitizedTarget,
            delta,
          },
        };
      });
    },
    [commitMutation, selectedDate]
  );

  const updatePressTotalBales = useCallback(
    (workDate: string, pressTotalBales: number) => {
      const safeCount = Math.max(0, Math.floor(Number(pressTotalBales) || 0));
      commitMutation((base) => {
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          workDate
        );

        const nextClosings = closings.map((c) =>
          c.id === closing.id ? { ...c, press_total_bales: safeCount } : c
        );

        return {
          nextState: {
            ...base,
            closings: nextClosings,
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const toggleClosingStatus = useCallback(
    (workDate: string, status: ClosingStatus, memo?: string) => {
      commitMutation((base) => {
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          workDate
        );

        const nextClosings = closings.map((c) =>
          c.id === closing.id
            ? {
                ...c,
                status,
                memo: memo !== undefined ? memo : c.memo,
              }
            : c
        );

        return {
          nextState: {
            ...base,
            closings: nextClosings,
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const updateClosingMemo = useCallback(
    (workDate: string, memo: string) => {
      commitMutation((base) => {
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          workDate
        );

        const nextClosings = closings.map((c) =>
          c.id === closing.id ? { ...c, memo } : c
        );

        return {
          nextState: {
            ...base,
            closings: nextClosings,
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const addTrashWeight = useCallback(
    (
      workDate: string,
      categoryKo: CategoryKo,
      weightKg: number,
      deviceId: string | null = null
    ) => {
      const roundedKg = Number(Math.max(0, Number(weightKg) || 0).toFixed(1));
      if (roundedKg <= 0) return;

      commitMutation((base) => {
        const nowIso = new Date().toISOString();
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          workDate
        );

        const existingIndex = base.categoryMetrics.findIndex(
          (m) => m.work_date === workDate && m.category_ko === categoryKo
        );

        let nextMetrics: DailyCategoryMetric[];
        let updatedWeighings: number[];
        let updatedTotalKg: number;

        if (existingIndex >= 0) {
          const target = base.categoryMetrics[existingIndex];
          updatedWeighings = [...target.trash_weights_json, roundedKg];
          updatedTotalKg = Number(
            updatedWeighings.reduce((s, w) => s + w, 0).toFixed(1)
          );
          nextMetrics = base.categoryMetrics.map((m, idx) =>
            idx === existingIndex
              ? {
                  ...m,
                  trash_weights_json: updatedWeighings,
                  trash_total_kg: updatedTotalKg,
                }
              : m
          );
        } else {
          updatedWeighings = [roundedKg];
          updatedTotalKg = roundedKg;
          nextMetrics = [
            ...base.categoryMetrics,
            {
              id: generateEntityId('metric'),
              closing_id: closing.id,
              work_date: workDate,
              category_ko: categoryKo,
              trash_weights_json: updatedWeighings,
              trash_total_kg: updatedTotalKg,
              shop_out_qty: 0,
            },
          ];
        }

        let matchedDeviceName: string | undefined;
        let matchedWorkerName: string | undefined;
        const nextDevices = base.devices.map((dev) => {
          if (deviceId && dev.id === deviceId) {
            matchedDeviceName = dev.device_name;
            matchedWorkerName = dev.worker_name?.trim() || dev.device_name;
            return { ...dev, last_seen_at: nowIso };
          }
          return dev;
        });

        const adminActor = getAdminActor();
        const actorType = deviceId ? 'FIELD' : adminActor.actor_type;
        const actorName = deviceId
          ? matchedWorkerName || matchedDeviceName || '현장 기기'
          : adminActor.actor_name;

        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'TRASH_WEIGHED',
          category_ko: categoryKo,
          trash_kg: roundedKg,
          device_id: deviceId ?? undefined,
          device_name: matchedDeviceName,
          summary: `[${getCategoryLabel(categoryKo, true)}] 쓰레기 ${updatedWeighings.length}차 계근 +${roundedKg}kg 등록 (금일 누적 ${updatedTotalKg}kg) · ${actorName}`,
        };

        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: workDate,
          actor_type: actorType,
          actor_name: actorName,
          device_id: deviceId ?? null,
          device_name: matchedDeviceName ?? null,
          action: 'TRASH_WEIGHED',
          category_ko: categoryKo,
          weight_kg: roundedKg,
          summary: `[${getCategoryLabel(categoryKo, true)}] 쓰레기 ${updatedWeighings.length}차 계근 +${roundedKg}kg (누적 ${updatedTotalKg}kg)`,
        };

        return {
          nextState: {
            ...base,
            closings,
            devices: nextDevices,
            categoryMetrics: nextMetrics,
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: undefined,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const removeTrashWeight = useCallback(
    (workDate: string, categoryKo: CategoryKo, index: number) => {
      commitMutation((base) => {
        const existingIndex = base.categoryMetrics.findIndex(
          (m) => m.work_date === workDate && m.category_ko === categoryKo
        );
        if (existingIndex < 0) {
          return { result: undefined };
        }

        const target = base.categoryMetrics[existingIndex];
        if (index < 0 || index >= target.trash_weights_json.length) {
          return { result: undefined };
        }

        const updatedWeighings = target.trash_weights_json.filter(
          (_, idx) => idx !== index
        );
        const updatedTotalKg = Number(
          updatedWeighings.reduce((s, w) => s + w, 0).toFixed(1)
        );

        const nextMetrics = base.categoryMetrics.map((m, idx) =>
          idx === existingIndex
            ? {
                ...m,
                trash_weights_json: updatedWeighings,
                trash_total_kg: updatedTotalKg,
              }
            : m
        );

        return {
          nextState: {
            ...base,
            categoryMetrics: nextMetrics,
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const updateShopOutQty = useCallback(
    (workDate: string, categoryKo: CategoryKo, shopOutQty: number) => {
      const safeQty = Math.max(0, Math.floor(Number(shopOutQty) || 0));

      commitMutation((base) => {
        const { closings, closing } = ensureClosingRecord(
          base.closings,
          base.organization.id,
          workDate
        );

        const existingIndex = base.categoryMetrics.findIndex(
          (m) => m.work_date === workDate && m.category_ko === categoryKo
        );

        const nextMetrics =
          existingIndex >= 0
            ? base.categoryMetrics.map((m, idx) =>
                idx === existingIndex ? { ...m, shop_out_qty: safeQty } : m
              )
            : [
                ...base.categoryMetrics,
                {
                  id: generateEntityId('metric'),
                  closing_id: closing.id,
                  work_date: workDate,
                  category_ko: categoryKo,
                  trash_weights_json: [],
                  trash_total_kg: 0,
                  shop_out_qty: safeQty,
                },
              ];

        return {
          nextState: {
            ...base,
            closings,
            categoryMetrics: nextMetrics,
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  // -------------------------------------------------------------------------
  // 현재고 실사 빠른 보정 (ADJUSTMENT 원장 기록)
  // -------------------------------------------------------------------------

  const quickAdjustStock = useCallback(
    ({
      itemId,
      actualQty,
      note,
      txDate,
    }: QuickAdjustStockParams): QuickAdjustStockResult => {
      const targetActual = Math.max(0, Math.floor(Number(actualQty) || 0));
      const targetTxDate = txDate ?? selectedDate;

      return commitMutation<QuickAdjustStockResult>((base) => {
        const item = base.items.find((i) => i.id === itemId);
        if (!item) {
          return {
            result: {
              ok: false,
              diff: 0,
              newStockQty: 0,
              error: '존재하지 않는 품목입니다. (Item not found)',
            },
          };
        }

        const currentStockQty = base.ledger.reduce(
          (sum, entry) =>
            entry.item_id === itemId ? sum + entry.qty_change : sum,
          0
        );

        const diff = targetActual - currentStockQty;
        if (diff === 0) {
          return {
            result: {
              ok: true,
              diff: 0,
              newStockQty: currentStockQty,
            },
          };
        }

        const nowIso = new Date().toISOString();
        const trimmedNote = note?.trim();
        const signedDiff = diff > 0 ? `+${diff}` : `${diff}`;

        const adjEntry: StockLedgerEntry = {
          id: generateEntityId('led-adj'),
          org_id: base.organization.id,
          tx_date: targetTxDate,
          tx_type: 'ADJUSTMENT',
          item_id: item.id,
          qty_change: diff,
          applied_unit_price: item.unit_price,
          closing_id: null,
          shipment_id: null,
          device_id: null,
          note:
            trimmedNote ||
            `창고 실사 빠른 보정 (${currentStockQty} → ${targetActual} Bales, ${signedDiff})`,
          created_at: nowIso,
        };

        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'QUICK_ADJUST',
          item_id: item.id,
          item_code: item.code,
          category_ko: item.category_ko,
          delta: diff,
          summary: `[실사보정 (Audit)] ${item.code} ${item.name_ko} ${currentStockQty} → ${targetActual} Bales (${signedDiff})${trimmedNote ? ` · ${trimmedNote}` : ''}`,
        };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: targetTxDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'QUICK_ADJUST',
          item_id: item.id,
          item_code: item.code,
          item_name: item.name_ko,
          category_ko: item.category_ko,
          qty_delta: diff,
          summary: `[실사보정] ${item.code} ${item.name_ko} ${currentStockQty} → ${targetActual} Bales (${signedDiff})`,
          note: trimmedNote || undefined,
        };

        return {
          nextState: {
            ...base,
            ledger: [...base.ledger, adjEntry],
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          highlightedIds: [item.id],
          result: {
            ok: true,
            diff,
            newStockQty: targetActual,
            ledgerEntryId: adjEntry.id,
          },
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  // -------------------------------------------------------------------------
  // 컨테이너 출고 / 선적 관리 액션 (원장 멱등성 철저 준수)
  // -------------------------------------------------------------------------

  const createShipment = useCallback(
    (params: CreateShipmentParams): Shipment => {
      return commitMutation<Shipment>((base) => {
        const nowIso = new Date().toISOString();
        const itemsMap = new Map(base.items.map((i) => [i.id, i]));
        const normalizedLines = normalizeShipmentLines(params.lines, itemsMap);

        const newShipment: Shipment = {
          id: generateEntityId('ship'),
          org_id: base.organization.id,
          ship_date: params.shipDate,
          title: params.title.trim() || `${params.shipDate} 신규 컨테이너`,
          container_no: params.containerNo?.trim() ?? '',
          buyer_name: params.buyerName?.trim() ?? '',
          status: params.status,
          shipped_at: params.status === 'SHIPPED' ? nowIso : null,
          memo: params.memo?.trim() ?? '',
          lines: normalizedLines,
          created_at: nowIso,
        };

        const nextLedger = syncShipmentLedgerEntries(
          base.ledger,
          newShipment,
          nowIso
        );

        const totalBales = normalizedLines.reduce((s, l) => s + l.qty, 0);
        const statusLabel = SHIPMENT_STATUS_META[newShipment.status].shortLabel;

        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'SHIPMENT_STATUS',
          summary: `[${statusLabel}] ${newShipment.title} (${totalBales} Bales) 등록 완료`,
        };

        const affectedItemIds =
          newShipment.status === 'PREPARING'
            ? []
            : normalizedLines.map((l) => l.item_id);

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: newShipment.ship_date,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'SHIPMENT_CREATE',
          qty_delta: newShipment.status === 'PREPARING' ? totalBales : -totalBales,
          summary: `[${statusLabel}] ${newShipment.title} (${totalBales} Bales) 신규 등록`,
          note: newShipment.buyer_name || undefined,
        };

        return {
          nextState: {
            ...base,
            shipments: [newShipment, ...base.shipments],
            ledger: nextLedger,
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          highlightedIds: affectedItemIds,
          result: newShipment,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const updateShipment = useCallback(
    (
      shipmentId: string,
      patch: Partial<Omit<Shipment, 'id' | 'org_id' | 'created_at'>>
    ): Shipment | null => {
      return commitMutation<Shipment | null>((base) => {
        const existing = base.shipments.find((s) => s.id === shipmentId);
        if (!existing) {
          return { result: null };
        }

        const nowIso = new Date().toISOString();
        const itemsMap = new Map(base.items.map((i) => [i.id, i]));

        const nextStatus = patch.status ?? existing.status;
        const nextLines = patch.lines
          ? normalizeShipmentLines(patch.lines, itemsMap)
          : existing.lines;

        let nextShippedAt =
          patch.shipped_at !== undefined ? patch.shipped_at : existing.shipped_at;
        if (nextStatus === 'PREPARING') {
          nextShippedAt = null;
        } else if (nextStatus === 'SHIPPED' && !nextShippedAt) {
          nextShippedAt = nowIso;
        }

        const updatedShipment: Shipment = {
          ...existing,
          ...patch,
          status: nextStatus,
          shipped_at: nextShippedAt,
          lines: nextLines,
        };

        const nextShipments = base.shipments.map((s) =>
          s.id === shipmentId ? updatedShipment : s
        );

        const nextLedger = syncShipmentLedgerEntries(
          base.ledger,
          updatedShipment,
          nowIso
        );

        const affectedItemIds = Array.from(
          new Set([
            ...existing.lines.map((l) => l.item_id),
            ...updatedShipment.lines.map((l) => l.item_id),
          ])
        );

        return {
          nextState: {
            ...base,
            shipments: nextShipments,
            ledger: nextLedger,
          },
          highlightedIds: affectedItemIds,
          result: updatedShipment,
        };
      });
    },
    [commitMutation]
  );

  const updateShipmentStatus = useCallback(
    (shipmentId: string, nextStatus: ShipmentStatus): Shipment | null => {
      return commitMutation<Shipment | null>((base) => {
        const existing = base.shipments.find((s) => s.id === shipmentId);
        if (!existing) {
          return { result: null };
        }

        const nowIso = new Date().toISOString();
        const nextShippedAt =
          nextStatus === 'PREPARING'
            ? null
            : nextStatus === 'SHIPPED'
              ? (existing.shipped_at ?? nowIso)
              : existing.shipped_at;

        const updatedShipment: Shipment = {
          ...existing,
          status: nextStatus,
          shipped_at: nextShippedAt,
        };

        const nextShipments = base.shipments.map((s) =>
          s.id === shipmentId ? updatedShipment : s
        );

        // PREPARING 복귀 시 원장 회수, OUTBOUND/SHIPPED 전환 시 단 1회만 차감 보장
        const nextLedger = syncShipmentLedgerEntries(
          base.ledger,
          updatedShipment,
          nowIso
        );

        const totalBales = updatedShipment.lines.reduce(
          (sum, l) => sum + l.qty,
          0
        );
        const statusLabel = SHIPMENT_STATUS_META[nextStatus].shortLabel;
        const actionDesc =
          nextStatus === 'PREPARING'
            ? '창고 재고 복원/유지'
            : nextStatus === 'OUTBOUND'
              ? '창고 재고 차감 확정'
              : '선박 출항 및 수출 확정';

        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'SHIPMENT_STATUS',
          summary: `[${statusLabel}] ${updatedShipment.title} (${totalBales} Bales) — ${actionDesc}`,
        };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: updatedShipment.ship_date,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'SHIPMENT_STATUS',
          qty_delta: nextStatus === 'PREPARING' ? totalBales : -totalBales,
          summary: `[${statusLabel}] ${updatedShipment.title} (${totalBales} Bales) — ${actionDesc}`,
        };

        return {
          nextState: {
            ...base,
            shipments: nextShipments,
            ledger: nextLedger,
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          highlightedIds: updatedShipment.lines.map((l) => l.item_id),
          result: updatedShipment,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const updateShipmentPackingMeta = useCallback(
    (shipmentId: string, packingMeta: PackingListMeta): Shipment | null => {
      return commitMutation<Shipment | null>((base) => {
        const existing = base.shipments.find((s) => s.id === shipmentId);
        if (!existing) return { result: null };
        const updated: Shipment = {
          ...existing,
          packing_meta: packingMeta,
        };
        return {
          nextState: {
            ...base,
            shipments: base.shipments.map((s) =>
              s.id === shipmentId ? updated : s
            ),
          },
          result: updated,
        };
      });
    },
    [commitMutation]
  );

  const deleteShipment = useCallback(
    (shipmentId: string) => {
      commitMutation((base) => {
        const existing = base.shipments.find((s) => s.id === shipmentId);
        if (!existing) {
          return { result: undefined };
        }

        return {
          nextState: {
            ...base,
            shipments: base.shipments.filter((s) => s.id !== shipmentId),
            // 연결된 SHIPMENT 원장도 함께 회수하여 유령 차감이 남지 않도록 보장
            ledger: base.ledger.filter(
              (entry) => entry.shipment_id !== shipmentId
            ),
          },
          highlightedIds: existing.lines.map((l) => l.item_id),
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  // -------------------------------------------------------------------------
  // 품목 및 단가 마스터 액션
  // -------------------------------------------------------------------------

  const updateItem = useCallback(
    (itemId: string, patch: Partial<BaleItem>): BaleItem | null => {
      return commitMutation<BaleItem | null>((base) => {
        const existing = base.items.find((i) => i.id === itemId);
        if (!existing) {
          return { result: null };
        }

        const nextCategoryKo = patch.category_ko ?? existing.category_ko;
        const nextCategoryEn =
          patch.category_en ??
          (patch.category_ko
            ? CATEGORY_MAP[patch.category_ko]?.en
            : existing.category_en) ??
          existing.category_en;

        const updatedItem: BaleItem = {
          ...existing,
          ...patch,
          id: existing.id,
          org_id: existing.org_id,
          category_ko: nextCategoryKo,
          category_en: nextCategoryEn,
        };

        const adminActor = getAdminActor();
        const nowIso = new Date().toISOString();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'ITEM_UPDATE',
          item_id: updatedItem.id,
          item_code: updatedItem.code,
          item_name: updatedItem.name_ko,
          category_ko: updatedItem.category_ko,
          summary: `[품목 수정] ${updatedItem.code} ${updatedItem.name_ko} (단가 $${updatedItem.unit_price} / ${updatedItem.weight_kg}kg)`,
        };

        // orchestration.md 2.2 원칙: 품목 마스터 단가가 변경되어도 과거 stock_ledger의 applied_unit_price는 수정하지 않음
        return {
          nextState: {
            ...base,
            items: base.items.map((i) => (i.id === itemId ? updatedItem : i)),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          highlightedIds: [itemId],
          result: updatedItem,
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const addItem = useCallback(
    (
      newItem: Omit<BaleItem, 'id' | 'org_id' | 'sort_order'>
    ): { ok: boolean; error?: string; item?: BaleItem } => {
      const cleanedCode = newItem.code.trim().toUpperCase();
      if (!cleanedCode) {
        return {
          ok: false,
          error: '마대 약호(품목 코드)를 입력해 주세요. (Item code is required)',
        };
      }
      if (!newItem.name_ko.trim()) {
        return {
          ok: false,
          error: '한글 품목명을 입력해 주세요. (Korean name is required)',
        };
      }

      return commitMutation<{ ok: boolean; error?: string; item?: BaleItem }>(
        (base) => {
          const isDuplicate = base.items.some(
            (item) => item.code.trim().toUpperCase() === cleanedCode
          );
          if (isDuplicate) {
            return {
              result: {
                ok: false,
                error: `이미 등록된 품목 코드입니다: ${cleanedCode} (Duplicate Code)`,
              },
            };
          }

          const maxSortOrder = base.items.reduce(
            (max, item) => Math.max(max, item.sort_order),
            0
          );

          const createdItem: BaleItem = {
            ...newItem,
            id: generateEntityId('item'),
            org_id: base.organization.id,
            code: cleanedCode,
            name_ko: newItem.name_ko.trim(),
            name_en: newItem.name_en.trim() || newItem.name_ko.trim(),
            category_en:
              newItem.category_en?.trim() ||
              CATEGORY_MAP[newItem.category_ko]?.en ||
              'General',
            weight_kg: Math.max(1, Number(newItem.weight_kg) || 100),
            unit_price: Math.max(0, Number(newItem.unit_price) || 0),
            note: newItem.note?.trim() ?? '',
            sort_order: maxSortOrder + 1,
          };

          return {
            nextState: {
              ...base,
              items: [...base.items, createdItem],
            },
            highlightedIds: [createdItem.id],
            result: {
              ok: true,
              item: createdItem,
            },
          };
        }
      );
    },
    [commitMutation]
  );

  // -------------------------------------------------------------------------
  // 현장 기기 페어링(PIN / QR / 토큰) 액션
  // -------------------------------------------------------------------------

  const createDevicePairing = useCallback(
    ({
      deviceName,
      workerName,
      assignedCategory,
    }: {
      deviceName: string;
      workerName?: string;
      assignedCategory: AssignedCategory;
    }): PairedDevice => {
      return commitMutation<PairedDevice>((base) => {
        const nowIso = new Date().toISOString();
        const pin = generateUniquePin(base.devices);
        const cleanDeviceName =
          deviceName.trim() ||
          `${getCategoryLabel(assignedCategory, true)} 현장 기기`;
        const cleanWorkerName =
          workerName?.trim() || `${cleanDeviceName.split('(')[0].trim()} 담당자`;

        const createdDevice: PairedDevice = {
          id: generateEntityId('dev'),
          org_id: base.organization.id,
          device_name: cleanDeviceName,
          worker_name: cleanWorkerName,
          assigned_category: assignedCategory,
          pairing_pin: pin,
          pin_expires_at: createPinExpiresAtIso(24),
          device_token: generateEntityId('balesync-tok'),
          is_active: true,
          is_paired: false,
          last_seen_at: null,
          created_at: nowIso,
        };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          device_id: createdDevice.id,
          device_name: createdDevice.device_name,
          action: 'DEVICE_UPDATED',
          summary: `[신규 기기 발급] ${createdDevice.device_name} · 작업자: ${cleanWorkerName} (PIN ${pin})`,
        };

        return {
          nextState: {
            ...base,
            devices: [createdDevice, ...base.devices],
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: createdDevice,
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const updateDeviceWorker = useCallback(
    (
      deviceId: string,
      patch: { workerName?: string; deviceName?: string }
    ): PairedDevice | null => {
      return commitMutation<PairedDevice | null>((base) => {
        const existing = base.devices.find((d) => d.id === deviceId);
        if (!existing) return { result: null };

        const nowIso = new Date().toISOString();
        const nextWorker =
          patch.workerName !== undefined
            ? patch.workerName.trim() || existing.worker_name || existing.device_name
            : existing.worker_name;
        const nextDeviceName =
          patch.deviceName !== undefined && patch.deviceName.trim()
            ? patch.deviceName.trim()
            : existing.device_name;

        const updated: PairedDevice = {
          ...existing,
          worker_name: nextWorker,
          device_name: nextDeviceName,
        };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          device_id: updated.id,
          device_name: updated.device_name,
          action: 'DEVICE_UPDATED',
          summary: `[기기 담당자 수정] ${updated.device_name} → 작업자: ${nextWorker}`,
        };

        return {
          nextState: {
            ...base,
            devices: base.devices.map((d) => (d.id === deviceId ? updated : d)),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: updated,
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const regenerateDevicePin = useCallback(
    (deviceId: string): PairedDevice | null => {
      return commitMutation<PairedDevice | null>((base) => {
        const existing = base.devices.find((d) => d.id === deviceId);
        if (!existing) {
          return { result: null };
        }

        const otherDevices = base.devices.filter((d) => d.id !== deviceId);
        const newPin = generateUniquePin(otherDevices);

        const updated: PairedDevice = {
          ...existing,
          pairing_pin: newPin,
          pin_expires_at: createPinExpiresAtIso(24),
          is_active: true,
        };

        return {
          nextState: {
            ...base,
            devices: base.devices.map((d) => (d.id === deviceId ? updated : d)),
          },
          result: updated,
        };
      });
    },
    [commitMutation]
  );

  const pairDeviceByPin = useCallback(
    (
      pin: string
    ): { ok: boolean; device?: PairedDevice; error?: string } => {
      const cleanedPin = pin.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanedPin)) {
        return {
          ok: false,
          error: '6자리 숫자 PIN 코드를 정확히 입력해 주세요. (Enter 6-digit PIN)',
        };
      }

      return commitMutation<{
        ok: boolean;
        device?: PairedDevice;
        error?: string;
      }>((base) => {
        const matched = base.devices.find((d) => d.pairing_pin === cleanedPin);
        if (!matched) {
          return {
            result: {
              ok: false,
              error:
                '일치하는 PIN 번호가 없습니다. PC 기기 관리 화면의 PIN을 확인해 주세요. (Invalid PIN)',
            },
          };
        }

        if (!matched.is_active) {
          return {
            result: {
              ok: false,
              error:
                '관리자에 의해 연결 해제된 기기입니다. 새 기기 또는 PIN 재발급을 요청하세요. (Revoked Device)',
            },
          };
        }

        const expiresMs = new Date(matched.pin_expires_at).getTime();
        if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
          return {
            result: {
              ok: false,
              error:
                '유효시간(24시간)이 만료된 PIN입니다. PC 화면에서 PIN을 재발급해 주세요. (Expired PIN)',
            },
          };
        }

        const nowIso = new Date().toISOString();
        const pairedDevice: PairedDevice = {
          ...matched,
          is_paired: true,
          last_seen_at: nowIso,
        };

        const workerLabel =
          pairedDevice.worker_name?.trim() || pairedDevice.device_name;
        const feedEvent: RealtimeFeedEvent = {
          id: generateEntityId('evt'),
          timestamp: nowIso,
          type: 'DEVICE_PAIRED',
          device_id: pairedDevice.id,
          device_name: pairedDevice.device_name,
          summary: `[기기 연결됨 (Online)] ${workerLabel} · ${pairedDevice.device_name} (${getCategoryLabel(pairedDevice.assigned_category, true)}) 페어링 완료`,
        };

        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: 'FIELD',
          actor_name: workerLabel,
          device_id: pairedDevice.id,
          device_name: pairedDevice.device_name,
          action: 'DEVICE_PAIRED',
          summary: `[현장 기기 페어링 완료] ${workerLabel} (${pairedDevice.device_name})`,
        };

        return {
          nextState: {
            ...base,
            devices: base.devices.map((d) =>
              d.id === pairedDevice.id ? pairedDevice : d
            ),
            recentEvents: prependFeedEvent(base.recentEvents, feedEvent),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: {
            ok: true,
            device: pairedDevice,
          },
        };
      });
    },
    [commitMutation]
  );

  const getDeviceByToken = useCallback(
    (token: string): PairedDevice | null => {
      const cleaned = token?.trim();
      if (!cleaned) return null;

      const found = state.devices.find(
        (d) => d.device_token === cleaned && d.is_active && d.is_paired
      );
      return found ?? null;
    },
    [state.devices]
  );

  const heartbeatDevice = useCallback(
    (token: string) => {
      const cleaned = token?.trim();
      if (!cleaned) return;

      commitMutation((base) => {
        const target = base.devices.find(
          (d) => d.device_token === cleaned && d.is_active && d.is_paired
        );
        if (!target) {
          return { result: undefined };
        }

        // 불필요한 스토리지 쓰기 폭주를 막기 위해 마지막 수신으로부터 10초 이상 경과했을 때만 갱신
        const lastMs = target.last_seen_at
          ? new Date(target.last_seen_at).getTime()
          : 0;
        if (Date.now() - lastMs < 10_000) {
          return { result: undefined };
        }

        const nowIso = new Date().toISOString();
        return {
          nextState: {
            ...base,
            devices: base.devices.map((d) =>
              d.id === target.id ? { ...d, last_seen_at: nowIso } : d
            ),
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const revokeDevice = useCallback(
    (deviceId: string) => {
      commitMutation((base) => {
        const existing = base.devices.find((d) => d.id === deviceId);
        if (!existing) {
          return { result: undefined };
        }

        return {
          nextState: {
            ...base,
            devices: base.devices.map((d) =>
              d.id === deviceId
                ? { ...d, is_active: false, is_paired: false }
                : d
            ),
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  // -------------------------------------------------------------------------
  // 데모 시드 상태 즉시 복원 유틸리티
  // -------------------------------------------------------------------------

  const resetDemoData = useCallback(() => {
    setSelectedDate(DEFAULT_WORK_DATE);
    setHighlightedItemIds({});

    commitMutation((base) => {
      const freshSeed = createInitialDemoState();
      setCurrencyState(freshSeed.organization.default_currency);
      return {
        // 기존 version보다 높은 번호로 커밋되도록 commitMutation에 전달하여 열린 모든 탭이 즉시 리셋 수신
        nextState: {
          ...freshSeed,
          version: base.version + 1,
        },
        forceReset: true,
        result: undefined,
      };
    });
  }, [commitMutation]);

  // -------------------------------------------------------------------------
  // 직원 셀프 포털(/staff) 인증 · 인사 · 비자 · 근태 · 연차 승인 · 캘린더 메모
  // -------------------------------------------------------------------------

  const registerStaffAccount = useCallback(
    (params: {
      loginId: string;
      password: string;
      nameKo: string;
      nameEn?: string;
      nationality?: string;
      isForeigner?: boolean;
      phone?: string;
      department?: string;
    }): { ok: boolean; employee?: Employee; error?: string } => {
      const cleanId = params.loginId.trim().toLowerCase();
      const cleanPw = params.password.trim();
      const cleanName = params.nameKo.trim();

      if (!/^[a-z0-9._-]{3,24}$/.test(cleanId)) {
        return {
          ok: false,
          error:
            '아이디는 영문 소문자·숫자 3~24자로 입력해 주세요. (3-24 lowercase letters/numbers)',
        };
      }
      if (cleanPw.length < 4) {
        return {
          ok: false,
          error: '비밀번호는 4자 이상 입력해 주세요. (Password min 4 chars)',
        };
      }
      if (!cleanName) {
        return {
          ok: false,
          error: '이름을 입력해 주세요. (Name is required)',
        };
      }

      return commitMutation<{
        ok: boolean;
        employee?: Employee;
        error?: string;
      }>((base) => {
        const list = base.employees ?? [];
        const dup = list.some(
          (e) => (e.login_id ?? '').trim().toLowerCase() === cleanId
        );
        if (dup) {
          return {
            result: {
              ok: false,
              error: '이미 사용 중인 아이디입니다. (ID already exists)',
            },
          };
        }

        const nowIso = new Date().toISOString();
        const today = new Date().toISOString().slice(0, 10);
        const isForeign = params.isForeigner ?? true;

        const created: Employee = {
          id: generateEntityId('emp'),
          org_id: base.organization.id,
          login_id: cleanId,
          password: cleanPw,
          name_ko: cleanName,
          name_en: (params.nameEn ?? '').trim() || cleanName.toUpperCase(),
          photo_data_url: null,
          nationality:
            (params.nationality ?? '').trim() ||
            (isForeign ? '외국인 (Foreign)' : '대한민국 (Korea)'),
          is_foreigner: isForeign,
          department: (params.department ?? '').trim() || '현장 작업팀 (Field)',
          position: '작업자',
          hire_date: today,
          status: 'ACTIVE',
          phone: (params.phone ?? '').trim(),
          address: '',
          visa_type: isForeign ? 'E-9' : 'NONE',
          pay_type: 'HOURLY',
          base_pay_krw: 10030,
          overtime_multiplier: 1.5,
          holiday_multiplier: 1.5,
          monthly_allowance_krw: 0,
          monthly_deduction_krw: 0,
          annual_leave_total: 11,
          created_at: nowIso,
          updated_at: nowIso,
        };

        setStaffEmployeeId(created.id);
        try {
          window.localStorage.setItem(STAFF_AUTH_STORAGE_KEY, created.id);
        } catch {
          // 무시
        }

        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: 'FIELD',
          actor_name: created.name_ko,
          action: 'EMPLOYEE_UPDATED',
          summary: `[직원 셀프 가입] ${created.name_ko} (ID: ${cleanId}) 신규 등록`,
        };

        return {
          nextState: {
            ...base,
            employees: [created, ...list],
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: { ok: true, employee: created },
        };
      });
    },
    [commitMutation, selectedDate]
  );

  const loginStaff = useCallback(
    (
      loginId: string,
      password: string
    ): { ok: boolean; employee?: Employee; error?: string } => {
      const cleanId = loginId.trim().toLowerCase();
      const cleanPw = password.trim();
      const list = stateRef.current.employees ?? [];
      const matched = list.find(
        (e) => (e.login_id ?? '').trim().toLowerCase() === cleanId
      );
      if (!matched) {
        return {
          ok: false,
          error:
            '등록되지 않은 직원 아이디입니다. 회원가입을 먼저 진행하세요. (Account not found)',
        };
      }
      if (matched.status === 'RESIGNED') {
        return {
          ok: false,
          error: '퇴사 처리된 계정입니다. 사무실에 문의하세요. (Resigned account)',
        };
      }
      const expectedPw = (matched.password ?? '1234').trim();
      if (cleanPw !== expectedPw) {
        return {
          ok: false,
          error: '비밀번호가 일치하지 않습니다. (Incorrect password)',
        };
      }

      setStaffEmployeeId(matched.id);
      try {
        window.localStorage.setItem(STAFF_AUTH_STORAGE_KEY, matched.id);
      } catch {
        // 무시
      }
      return { ok: true, employee: matched };
    },
    []
  );

  const logoutStaff = useCallback(() => {
    setStaffEmployeeId(null);
    try {
      window.localStorage.removeItem(STAFF_AUTH_STORAGE_KEY);
    } catch {
      // 무시
    }
  }, []);

  const updateOwnStaffProfile = useCallback(
    (
      employeeId: string,
      patch: Partial<
        Pick<
          Employee,
          | 'name_ko'
          | 'name_en'
          | 'photo_data_url'
          | 'nationality'
          | 'is_foreigner'
          | 'phone'
          | 'emergency_contact'
          | 'address'
          | 'visa_type'
          | 'arc_number'
          | 'passport_number'
          | 'visa_expiry_date'
          | 'passport_expiry_date'
          | 'contract_expiry_date'
          | 'visa_note'
          | 'bank_name'
          | 'bank_account'
          | 'bank_holder'
          | 'password'
        >
      >
    ): { ok: boolean; error?: string } => {
      return commitMutation<{ ok: boolean; error?: string }>((base) => {
        const list = base.employees ?? [];
        const existing = list.find((e) => e.id === employeeId);
        if (!existing) {
          return { result: { ok: false, error: '직원 정보를 찾을 수 없습니다.' } };
        }

        const nowIso = new Date().toISOString();
        const updated: Employee = {
          ...existing,
          ...patch,
          // 직원은 급여 단가·총 연차·재직 상태를 임의로 변경할 수 없도록 보호
          pay_type: existing.pay_type,
          base_pay_krw: existing.base_pay_krw,
          annual_leave_total: existing.annual_leave_total,
          status: existing.status,
          updated_at: nowIso,
        };

        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: 'FIELD',
          actor_name: updated.name_ko,
          action: 'EMPLOYEE_UPDATED',
          summary: `[직원 본인 정보 수정] ${updated.name_ko} 프로필/비자/계좌 업데이트`,
        };

        return {
          nextState: {
            ...base,
            employees: list.map((e) => (e.id === employeeId ? updated : e)),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: { ok: true },
        };
      });
    },
    [commitMutation, selectedDate]
  );

  const upsertEmployee = useCallback(
    (
      payload: Omit<Employee, 'id' | 'org_id' | 'created_at' | 'updated_at'> & {
        id?: string;
      }
    ): { ok: boolean; employee?: Employee; error?: string } => {
      const cleanName = payload.name_ko.trim();
      if (!cleanName) {
        return { ok: false, error: '직원 이름(한글명)을 입력해 주세요.' };
      }

      const cleanLoginId = payload.login_id?.trim().toLowerCase() || undefined;

      return commitMutation<{ ok: boolean; employee?: Employee; error?: string }>(
        (base) => {
          const list = base.employees ?? [];
          if (cleanLoginId) {
            const dup = list.some(
              (e) =>
                e.id !== payload.id &&
                (e.login_id ?? '').trim().toLowerCase() === cleanLoginId
            );
            if (dup) {
              return {
                result: {
                  ok: false,
                  error: `이미 다른 직원이 사용 중인 로그인 아이디입니다: ${cleanLoginId}`,
                },
              };
            }
          }

          const nowIso = new Date().toISOString();
          const existing = payload.id
            ? list.find((e) => e.id === payload.id)
            : undefined;

          const saved: Employee = existing
            ? {
                ...existing,
                ...payload,
                id: existing.id,
                org_id: existing.org_id,
                login_id: cleanLoginId,
                password: payload.password?.trim() || existing.password || '1234',
                name_ko: cleanName,
                created_at: existing.created_at,
                updated_at: nowIso,
              }
            : {
                ...payload,
                id: generateEntityId('emp'),
                org_id: base.organization.id,
                login_id: cleanLoginId,
                password: payload.password?.trim() || '1234',
                name_ko: cleanName,
                created_at: nowIso,
                updated_at: nowIso,
              };

          const adminActor = getAdminActor();
          const auditEntry: AuditLogEntry = {
            id: generateEntityId('audit'),
            timestamp: nowIso,
            work_date: selectedDate,
            actor_type: adminActor.actor_type,
            actor_name: adminActor.actor_name,
            action: 'EMPLOYEE_UPDATED',
            summary: existing
              ? `[직원 정보 수정] ${saved.name_ko} (${saved.visa_type !== 'NONE' ? saved.visa_type : '내국인'})`
              : `[신규 직원 등록] ${saved.name_ko} (${saved.nationality})`,
          };

          const nextEmployees = existing
            ? list.map((e) => (e.id === existing.id ? saved : e))
            : [saved, ...list];

          return {
            nextState: {
              ...base,
              employees: nextEmployees,
              auditLogs: prependAuditLog(base.auditLogs, auditEntry),
            },
            result: { ok: true, employee: saved },
          };
        }
      );
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const deleteEmployee = useCallback(
    (employeeId: string) => {
      commitMutation((base) => {
        const list = base.employees ?? [];
        const target = list.find((e) => e.id === employeeId);
        if (!target) return { result: undefined };

        const nowIso = new Date().toISOString();
        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'EMPLOYEE_UPDATED',
          summary: `[직원 삭제] ${target.name_ko} 명부에서 삭제`,
        };

        return {
          nextState: {
            ...base,
            employees: list.filter((e) => e.id !== employeeId),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: undefined,
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const saveAttendanceRecord = useCallback(
    (params: Omit<AttendanceRecord, 'id' | 'updated_at'>): AttendanceRecord => {
      return commitMutation<AttendanceRecord>((base) => {
        const list = base.attendanceRecords ?? [];
        const nowIso = new Date().toISOString();
        const existing = list.find(
          (r) =>
            r.employee_id === params.employee_id &&
            r.work_date === params.work_date
        );

        const saved: AttendanceRecord = existing
          ? { ...existing, ...params, id: existing.id, updated_at: nowIso }
          : { ...params, id: generateEntityId('att'), updated_at: nowIso };

        const nextList = existing
          ? list.map((r) => (r.id === existing.id ? saved : r))
          : [saved, ...list];

        const emp = (base.employees ?? []).find((e) => e.id === params.employee_id);
        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: params.work_date,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'ATTENDANCE_SAVED',
          summary: `[근태 저장] ${emp?.name_ko ?? params.employee_id} (${params.work_date}) ${params.status} · 정규 ${params.regular_hours}h / 연장 ${params.overtime_hours}h`,
        };

        return {
          nextState: {
            ...base,
            attendanceRecords: nextList,
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: saved,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const bulkMarkAttendance = useCallback(
    ({
      workDate,
      checkIn = '08:30',
      checkOut = '17:30',
      breakMinutes = 60,
      isHolidayWork = false,
    }: {
      workDate: string;
      checkIn?: string;
      checkOut?: string;
      breakMinutes?: number;
      isHolidayWork?: boolean;
    }): number => {
      return commitMutation<number>((base) => {
        const activeEmps = (base.employees ?? []).filter(
          (e) => e.status === 'ACTIVE'
        );
        const existingList = base.attendanceRecords ?? [];
        const nowIso = new Date().toISOString();
        const hours = computeWorkHours(checkIn, checkOut, breakMinutes);
        const nextList = [...existingList];
        let createdCount = 0;

        for (const emp of activeEmps) {
          const already = nextList.find(
            (r) => r.employee_id === emp.id && r.work_date === workDate
          );
          if (already) continue;

          // 승인된 연차가 해당 날짜에 있으면 연차 상태를 유지
          const approvedLeave = (base.leaveRecords ?? []).find(
            (l) =>
              l.employee_id === emp.id &&
              l.leave_date === workDate &&
              l.status === 'APPROVED'
          );

          if (approvedLeave && approvedLeave.leave_type === 'ANNUAL') {
            nextList.unshift({
              id: generateEntityId('att'),
              employee_id: emp.id,
              work_date: workDate,
              status: 'ANNUAL_LEAVE',
              check_in: '',
              check_out: '',
              break_minutes: 0,
              regular_hours: 0,
              overtime_hours: 0,
              is_holiday_work: false,
              note: approvedLeave.reason,
              updated_at: nowIso,
            });
          } else {
            nextList.unshift({
              id: generateEntityId('att'),
              employee_id: emp.id,
              work_date: workDate,
              status:
                approvedLeave &&
                (approvedLeave.leave_type === 'HALF_AM' ||
                  approvedLeave.leave_type === 'HALF_PM')
                  ? 'HALF_LEAVE'
                  : 'PRESENT',
              check_in: checkIn,
              check_out: checkOut,
              break_minutes: breakMinutes,
              regular_hours:
                approvedLeave &&
                (approvedLeave.leave_type === 'HALF_AM' ||
                  approvedLeave.leave_type === 'HALF_PM')
                  ? 4
                  : hours.regularHours,
              overtime_hours:
                approvedLeave &&
                (approvedLeave.leave_type === 'HALF_AM' ||
                  approvedLeave.leave_type === 'HALF_PM')
                  ? 0
                  : hours.overtimeHours,
              is_holiday_work: isHolidayWork,
              updated_at: nowIso,
            });
          }
          createdCount += 1;
        }

        if (createdCount === 0) return { result: 0 };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: workDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'ATTENDANCE_SAVED',
          summary: `[전원 일괄 출근] ${workDate} 재직 직원 ${createdCount}명 (${checkIn}~${checkOut}) 등록`,
        };

        return {
          nextState: {
            ...base,
            attendanceRecords: nextList,
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: createdCount,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const requestLeave = useCallback(
    (params: {
      employeeId: string;
      leaveDate: string;
      leaveType: LeaveType;
      reason: string;
      requestedBy: 'STAFF_SELF' | 'ADMIN';
    }): { ok: boolean; leave?: LeaveRecord; error?: string } => {
      if (!params.leaveDate) {
        return { ok: false, error: '휴가 날짜를 선택해 주세요.' };
      }

      return commitMutation<{ ok: boolean; leave?: LeaveRecord; error?: string }>(
        (base) => {
          const emp = (base.employees ?? []).find(
            (e) => e.id === params.employeeId
          );
          if (!emp) {
            return {
              result: { ok: false, error: '직원 정보를 찾을 수 없습니다.' },
            };
          }

          const nowIso = new Date().toISOString();
          const days = LEAVE_TYPE_META[params.leaveType]?.days ?? 1;
          const isAdminDirect = params.requestedBy === 'ADMIN';
          const adminActor = getAdminActor();

          const created: LeaveRecord = {
            id: generateEntityId('leave'),
            employee_id: emp.id,
            leave_date: params.leaveDate,
            leave_type: params.leaveType,
            days,
            reason: params.reason.trim() || LEAVE_TYPE_META[params.leaveType].shortLabel,
            status: isAdminDirect ? 'APPROVED' : 'PENDING',
            requested_by: params.requestedBy,
            reviewed_by: isAdminDirect ? adminActor.actor_name : null,
            reviewed_at: isAdminDirect ? nowIso : null,
            created_at: nowIso,
          };

          // 관리자가 직접 등록해 즉시 승인된 경우 해당 날짜 출근부에도 자동 반영
          let nextAttendance = base.attendanceRecords ?? [];
          if (isAdminDirect) {
            const attStatus =
              params.leaveType === 'HALF_AM' || params.leaveType === 'HALF_PM'
                ? 'HALF_LEAVE'
                : params.leaveType === 'ANNUAL'
                  ? 'ANNUAL_LEAVE'
                  : 'OFF';
            const existsIdx = nextAttendance.findIndex(
              (r) =>
                r.employee_id === emp.id && r.work_date === params.leaveDate
            );
            const attRec: AttendanceRecord = {
              id:
                existsIdx >= 0
                  ? nextAttendance[existsIdx].id
                  : generateEntityId('att'),
              employee_id: emp.id,
              work_date: params.leaveDate,
              status: attStatus,
              check_in: attStatus === 'HALF_LEAVE' ? '13:30' : '',
              check_out: attStatus === 'HALF_LEAVE' ? '17:30' : '',
              break_minutes: 0,
              regular_hours: attStatus === 'HALF_LEAVE' ? 4 : 0,
              overtime_hours: 0,
              is_holiday_work: false,
              note: created.reason,
              updated_at: nowIso,
            };
            nextAttendance =
              existsIdx >= 0
                ? nextAttendance.map((r, i) => (i === existsIdx ? attRec : r))
                : [attRec, ...nextAttendance];
          }

          const auditEntry: AuditLogEntry = {
            id: generateEntityId('audit'),
            timestamp: nowIso,
            work_date: params.leaveDate,
            actor_type: isAdminDirect ? adminActor.actor_type : 'FIELD',
            actor_name: isAdminDirect ? adminActor.actor_name : emp.name_ko,
            action: 'LEAVE_REQUESTED',
            summary: `[연차 ${isAdminDirect ? '직접등록/승인' : '모바일 신청'}] ${emp.name_ko} · ${params.leaveDate} ${LEAVE_TYPE_META[params.leaveType].shortLabel}`,
            note: created.reason,
          };

          return {
            nextState: {
              ...base,
              leaveRecords: [created, ...(base.leaveRecords ?? [])],
              attendanceRecords: nextAttendance,
              auditLogs: prependAuditLog(base.auditLogs, auditEntry),
            },
            result: { ok: true, leave: created },
          };
        }
      );
    },
    [commitMutation, getAdminActor]
  );

  const reviewLeaveRequest = useCallback(
    (
      leaveId: string,
      decision: 'APPROVED' | 'REJECTED',
      rejectReason?: string
    ): LeaveRecord | null => {
      return commitMutation<LeaveRecord | null>((base) => {
        const list = base.leaveRecords ?? [];
        const existing = list.find((l) => l.id === leaveId);
        if (!existing) return { result: null };

        const nowIso = new Date().toISOString();
        const adminActor = getAdminActor();
        const emp = (base.employees ?? []).find(
          (e) => e.id === existing.employee_id
        );

        const updated: LeaveRecord = {
          ...existing,
          status: decision,
          reviewed_by: adminActor.actor_name,
          reviewed_at: nowIso,
          reject_reason:
            decision === 'REJECTED' ? rejectReason?.trim() || '사유 미기재' : null,
        };

        // 승인 시 해당 날짜 출근부에 연차/반차 자동 반영
        let nextAttendance = base.attendanceRecords ?? [];
        if (decision === 'APPROVED') {
          const attStatus =
            existing.leave_type === 'HALF_AM' || existing.leave_type === 'HALF_PM'
              ? 'HALF_LEAVE'
              : existing.leave_type === 'ANNUAL'
                ? 'ANNUAL_LEAVE'
                : 'OFF';
          const existsIdx = nextAttendance.findIndex(
            (r) =>
              r.employee_id === existing.employee_id &&
              r.work_date === existing.leave_date
          );
          const attRec: AttendanceRecord = {
            id:
              existsIdx >= 0
                ? nextAttendance[existsIdx].id
                : generateEntityId('att'),
            employee_id: existing.employee_id,
            work_date: existing.leave_date,
            status: attStatus,
            check_in: attStatus === 'HALF_LEAVE' ? '13:30' : '',
            check_out: attStatus === 'HALF_LEAVE' ? '17:30' : '',
            break_minutes: 0,
            regular_hours: attStatus === 'HALF_LEAVE' ? 4 : 0,
            overtime_hours: 0,
            is_holiday_work: false,
            note: `연차 승인: ${existing.reason}`,
            updated_at: nowIso,
          };
          nextAttendance =
            existsIdx >= 0
              ? nextAttendance.map((r, i) => (i === existsIdx ? attRec : r))
              : [attRec, ...nextAttendance];
        }

        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: existing.leave_date,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'LEAVE_REVIEWED',
          summary: `[연차 ${decision === 'APPROVED' ? '승인' : '거부'}] ${emp?.name_ko ?? existing.employee_id} · ${existing.leave_date} ${LEAVE_TYPE_META[existing.leave_type].shortLabel}`,
          note: updated.reject_reason ?? existing.reason,
        };

        return {
          nextState: {
            ...base,
            leaveRecords: list.map((l) => (l.id === leaveId ? updated : l)),
            attendanceRecords: nextAttendance,
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: updated,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const deleteLeaveRecord = useCallback(
    (leaveId: string) => {
      commitMutation((base) => {
        const list = base.leaveRecords ?? [];
        if (!list.some((l) => l.id === leaveId)) return { result: undefined };
        return {
          nextState: {
            ...base,
            leaveRecords: list.filter((l) => l.id !== leaveId),
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const createCalendarMemo = useCallback(
    (payload: {
      dateKey: string;
      color: CalendarMemoColorKey;
      sticker: CalendarMemoStickerKey;
      title: string;
      content: string;
      isPinned: boolean;
      isPrivate?: boolean;
    }): CalendarStickyMemo => {
      return commitMutation<CalendarStickyMemo>((base) => {
        const nowIso = new Date().toISOString();
        const adminActor = getAdminActor();
        const created: CalendarStickyMemo = {
          id: generateEntityId('memo'),
          dateKey: payload.dateKey,
          color: payload.color,
          sticker: payload.sticker,
          title: payload.title.trim(),
          content: payload.content.trim(),
          isPinned: Boolean(payload.isPinned),
          isDone: false,
          isPrivate: Boolean(payload.isPrivate),
          authorName: adminActor.actor_name,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        return {
          nextState: {
            ...base,
            calendarMemos: [created, ...(base.calendarMemos ?? [])],
          },
          result: created,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const updateCalendarMemo = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          CalendarStickyMemo,
          'color' | 'sticker' | 'title' | 'content' | 'isPinned' | 'isDone' | 'isPrivate'
        >
      >
    ): CalendarStickyMemo | null => {
      return commitMutation<CalendarStickyMemo | null>((base) => {
        const list = base.calendarMemos ?? [];
        const existing = list.find((m) => m.id === id);
        if (!existing) return { result: null };
        const updated: CalendarStickyMemo = {
          ...existing,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        return {
          nextState: {
            ...base,
            calendarMemos: list.map((m) => (m.id === id ? updated : m)),
          },
          result: updated,
        };
      });
    },
    [commitMutation]
  );

  const deleteCalendarMemo = useCallback(
    (id: string) => {
      commitMutation((base) => {
        const list = base.calendarMemos ?? [];
        if (!list.some((m) => m.id === id)) return { result: undefined };
        return {
          nextState: {
            ...base,
            calendarMemos: list.filter((m) => m.id !== id),
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  // -------------------------------------------------------------------------
  // 매출 · 손익 관리(/admin/finance) 및 '옷장정리' 수거매입 연동 액션
  // -------------------------------------------------------------------------

  const upsertFinanceEntry = useCallback(
    (
      payload: Omit<
        FinanceEntry,
        'id' | 'org_id' | 'month_key' | 'created_at' | 'updated_at'
      > & { id?: string }
    ): FinanceEntry => {
      return commitMutation<FinanceEntry>((base) => {
        const list = base.financeEntries ?? [];
        const nowIso = new Date().toISOString();
        const entryDate = payload.entry_date || selectedDate;
        const monthKey = entryDate.slice(0, 7);
        const amountKrw = Math.max(0, Math.round(Number(payload.amount_krw) || 0));
        const existing = payload.id
          ? list.find((e) => e.id === payload.id)
          : undefined;

        const saved: FinanceEntry = existing
          ? {
              ...existing,
              ...payload,
              id: existing.id,
              org_id: existing.org_id,
              entry_date: entryDate,
              month_key: monthKey,
              amount_krw: amountKrw,
              title: payload.title.trim() || existing.title,
              created_at: existing.created_at,
              updated_at: nowIso,
            }
          : {
              ...payload,
              id: generateEntityId('fin'),
              org_id: base.organization.id || DEFAULT_ORG_ID,
              entry_date: entryDate,
              month_key: monthKey,
              amount_krw: amountKrw,
              title: payload.title.trim() || '수지 전표',
              created_at: nowIso,
              updated_at: nowIso,
            };

        const nextList = existing
          ? list.map((e) => (e.id === existing.id ? saved : e))
          : [saved, ...list];

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: entryDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'FINANCE_UPDATED',
          summary: `[${saved.kind === 'INCOME' ? '수입' : '지출'} ${
            existing ? '수정' : '등록'
          }] ${saved.title} · ₩${saved.amount_krw.toLocaleString('en-US')}`,
        };

        return {
          nextState: {
            ...base,
            financeEntries: nextList,
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: saved,
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const deleteFinanceEntry = useCallback(
    (entryId: string) => {
      commitMutation((base) => {
        const list = base.financeEntries ?? [];
        const target = list.find((e) => e.id === entryId);
        if (!target) return { result: undefined };
        const nowIso = new Date().toISOString();
        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: target.entry_date,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'FINANCE_UPDATED',
          summary: `[전표 삭제] ${target.title} · ₩${target.amount_krw.toLocaleString('en-US')}`,
        };
        return {
          nextState: {
            ...base,
            financeEntries: list.filter((e) => e.id !== entryId),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: undefined,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const copyRecurringExpensesFromPrevMonth = useCallback(
    (targetMonth: string): number => {
      return commitMutation<number>((base) => {
        const m = /^(\d{4})-(\d{2})$/.exec(targetMonth);
        if (!m) return { result: 0 };
        const prevDate = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 2, 1));
        const prevMonth = `${prevDate.getUTCFullYear()}-${String(
          prevDate.getUTCMonth() + 1
        ).padStart(2, '0')}`;

        const list = base.financeEntries ?? [];
        const prevRecurring = list.filter(
          (e) =>
            (e.month_key || e.entry_date.slice(0, 7)) === prevMonth &&
            e.is_recurring
        );
        if (prevRecurring.length === 0) return { result: 0 };

        const existingKeys = new Set(
          list
            .filter((e) => (e.month_key || e.entry_date.slice(0, 7)) === targetMonth)
            .map((e) => `${e.kind}:${e.category}:${e.title}`)
        );

        const nowIso = new Date().toISOString();
        const created: FinanceEntry[] = [];
        for (const src of prevRecurring) {
          const dupKey = `${src.kind}:${src.category}:${src.title}`;
          if (existingKeys.has(dupKey)) continue;
          const dayPart = src.entry_date.slice(8, 10) || '01';
          const lastDay = new Date(
            Date.UTC(Number(m[1]), Number(m[2]), 0)
          ).getUTCDate();
          const clampedDay = String(
            Math.min(lastDay, Math.max(1, Number(dayPart) || 1))
          ).padStart(2, '0');
          created.push({
            ...src,
            id: generateEntityId('fin'),
            entry_date: `${targetMonth}-${clampedDay}`,
            month_key: targetMonth,
            created_at: nowIso,
            updated_at: nowIso,
          });
        }

        if (created.length === 0) return { result: 0 };

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: `${targetMonth}-01`,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'FINANCE_UPDATED',
          summary: `[고정비 복사] ${prevMonth} → ${targetMonth} 반복 전표 ${created.length}건 이월`,
        };

        return {
          nextState: {
            ...base,
            financeEntries: [...created, ...list],
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: created.length,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const updateShipmentFinanceCost = useCallback(
    (shipmentId: string, cost: ShipmentFinanceCost): Shipment | null => {
      return commitMutation<Shipment | null>((base) => {
        const target = base.shipments.find((s) => s.id === shipmentId);
        if (!target) return { result: null };
        const nowIso = new Date().toISOString();
        const cleanCost: ShipmentFinanceCost = {
          applied_fx_krw:
            cost.applied_fx_krw && cost.applied_fx_krw > 0
              ? Number(cost.applied_fx_krw)
              : null,
          ocean_freight_krw: Math.max(0, Math.round(cost.ocean_freight_krw || 0)),
          customs_fee_krw: Math.max(0, Math.round(cost.customs_fee_krw || 0)),
          trucking_krw: Math.max(0, Math.round(cost.trucking_krw || 0)),
          other_cost_krw: Math.max(0, Math.round(cost.other_cost_krw || 0)),
          payment_status: cost.payment_status || 'UNPAID',
          paid_amount_usd:
            cost.paid_amount_usd != null && cost.paid_amount_usd >= 0
              ? Number(cost.paid_amount_usd)
              : null,
          note: cost.note?.trim() || undefined,
          updated_at: nowIso,
        };
        const updated: Shipment = { ...target, finance_cost: cleanCost };
        const totalCost =
          cleanCost.ocean_freight_krw +
          cleanCost.customs_fee_krw +
          cleanCost.trucking_krw +
          cleanCost.other_cost_krw;

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: target.ship_date,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'FINANCE_UPDATED',
          summary: `[수출비용 저장] ${target.title} · 총비용 ₩${totalCost.toLocaleString(
            'en-US'
          )} (${cleanCost.payment_status})`,
        };

        return {
          nextState: {
            ...base,
            shipments: base.shipments.map((s) =>
              s.id === shipmentId ? updated : s
            ),
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: updated,
        };
      });
    },
    [commitMutation, getAdminActor]
  );

  const saveOtzzangSnapshot = useCallback(
    (payload: Omit<OtzzangPurchaseSnapshot, 'id'>): OtzzangPurchaseSnapshot => {
      return commitMutation<OtzzangPurchaseSnapshot>((base) => {
        const list = base.otzzangSnapshots ?? [];
        const nowIso = new Date().toISOString();
        // 같은 월 + 같은 지점(partner_id)이면 중복 누적 방지 위해 최신 스냅샷으로 덮어씀
        const existing = list.find(
          (s) =>
            s.month_key === payload.month_key &&
            s.partner_id === payload.partner_id
        );
        const saved: OtzzangPurchaseSnapshot = {
          ...payload,
          id: existing?.id ?? generateEntityId('otz'),
          synced_at: payload.synced_at || nowIso,
        };
        const nextList = existing
          ? list.map((s) => (s.id === existing.id ? saved : s))
          : [saved, ...list];

        const adminActor = getAdminActor();
        const auditEntry: AuditLogEntry = {
          id: generateEntityId('audit'),
          timestamp: nowIso,
          work_date: selectedDate,
          actor_type: adminActor.actor_type,
          actor_name: adminActor.actor_name,
          action: 'OTZZANG_SYNCED',
          summary: `[옷장정리 연동] ${saved.month_key} ${saved.partner_name} · ${
            saved.total_tx_count
          }건 / ${saved.total_weight_kg.toLocaleString(
            'en-US'
          )}kg / ₩${saved.total_payout_krw.toLocaleString('en-US')}`,
        };

        return {
          nextState: {
            ...base,
            otzzangSnapshots: nextList,
            auditLogs: prependAuditLog(base.auditLogs, auditEntry),
          },
          result: saved,
        };
      });
    },
    [commitMutation, getAdminActor, selectedDate]
  );

  const deleteOtzzangSnapshot = useCallback(
    (snapshotId: string) => {
      commitMutation((base) => {
        const list = base.otzzangSnapshots ?? [];
        if (!list.some((s) => s.id === snapshotId)) return { result: undefined };
        return {
          nextState: {
            ...base,
            otzzangSnapshots: list.filter((s) => s.id !== snapshotId),
          },
          result: undefined,
        };
      });
    },
    [commitMutation]
  );

  const selectedComputedStocks = useMemo(
    () => getComputedStocks(selectedDate),
    [getComputedStocks, selectedDate]
  );

  const contextValue = useMemo<BaleSyncContextValue>(
    () => ({
      state,
      isHydrated,
      isServerSynced,
      syncMode,
      selectedDate,
      setSelectedDate,
      currency,
      setCurrency,
      exchangeRateKrw: state.organization.exchange_rate_krw,
      setExchangeRateKrw,
      exchangeRateMeta,
      refreshExchangeRate,
      verifySecurityPin,
      adminRole,
      isAdminAuthLoaded,
      loginAdmin,
      logoutAdmin,
      updateOrganizationSettings,
      resetAllStocksToZero,
      updateShipmentPackingMeta,
      selectedComputedStocks,
      highlightedItemIds: EMPTY_HIGHLIGHTS,
      getComputedStocks,
      getDailyClosing,
      getCategoryMetrics,
      recordProductionDelta,
      setTodayProductionExact,
      updatePressTotalBales,
      toggleClosingStatus,
      updateClosingMemo,
      addTrashWeight,
      removeTrashWeight,
      updateShopOutQty,
      quickAdjustStock,
      createShipment,
      updateShipment,
      updateShipmentStatus,
      deleteShipment,
      updateItem,
      addItem,
      createDevicePairing,
      updateDeviceWorker,
      regenerateDevicePin,
      pairDeviceByPin,
      getDeviceByToken,
      heartbeatDevice,
      revokeDevice,
      resetDemoData,
      staffEmployeeId,
      isStaffAuthLoaded,
      registerStaffAccount,
      loginStaff,
      logoutStaff,
      updateOwnStaffProfile,
      upsertEmployee,
      deleteEmployee,
      saveAttendanceRecord,
      bulkMarkAttendance,
      requestLeave,
      reviewLeaveRequest,
      deleteLeaveRecord,
      createCalendarMemo,
      updateCalendarMemo,
      deleteCalendarMemo,
      upsertFinanceEntry,
      deleteFinanceEntry,
      copyRecurringExpensesFromPrevMonth,
      updateShipmentFinanceCost,
      saveOtzzangSnapshot,
      deleteOtzzangSnapshot,
    }),
    [
      state,
      isHydrated,
      isServerSynced,
      syncMode,
      selectedDate,
      currency,
      setCurrency,
      setExchangeRateKrw,
      exchangeRateMeta,
      refreshExchangeRate,
      verifySecurityPin,
      adminRole,
      isAdminAuthLoaded,
      loginAdmin,
      logoutAdmin,
      updateOrganizationSettings,
      resetAllStocksToZero,
      updateShipmentPackingMeta,
      selectedComputedStocks,
      getComputedStocks,
      getDailyClosing,
      getCategoryMetrics,
      recordProductionDelta,
      setTodayProductionExact,
      updatePressTotalBales,
      toggleClosingStatus,
      updateClosingMemo,
      addTrashWeight,
      removeTrashWeight,
      updateShopOutQty,
      quickAdjustStock,
      createShipment,
      updateShipment,
      updateShipmentStatus,
      deleteShipment,
      updateItem,
      addItem,
      createDevicePairing,
      updateDeviceWorker,
      regenerateDevicePin,
      pairDeviceByPin,
      getDeviceByToken,
      heartbeatDevice,
      revokeDevice,
      resetDemoData,
      staffEmployeeId,
      isStaffAuthLoaded,
      registerStaffAccount,
      loginStaff,
      logoutStaff,
      updateOwnStaffProfile,
      upsertEmployee,
      deleteEmployee,
      saveAttendanceRecord,
      bulkMarkAttendance,
      requestLeave,
      reviewLeaveRequest,
      deleteLeaveRecord,
      createCalendarMemo,
      updateCalendarMemo,
      deleteCalendarMemo,
      upsertFinanceEntry,
      deleteFinanceEntry,
      copyRecurringExpensesFromPrevMonth,
      updateShipmentFinanceCost,
      saveOtzzangSnapshot,
      deleteOtzzangSnapshot,
    ]
  );

  return (
    <BaleSyncContext.Provider value={contextValue}>
      <HighlightContext.Provider value={highlightedItemIds}>
        {children}
      </HighlightContext.Provider>
    </BaleSyncContext.Provider>
  );
}

/**
 * 실시간 변경 품목 하이라이트 전용 경량 훅
 * - 2.6초 하이라이트 타이머가 AdminLayout 및 다른 페이지를 불필요하게 리렌더링하지 않도록 컨텍스트 분리
 */
export function useHighlightedItemIds(): Record<string, number> {
  return useContext(HighlightContext);
}

/**
 * BaleSync ERP 전역 스토어 훅
 */
export function useBaleSync(): BaleSyncContextValue {
  const ctx = useContext(BaleSyncContext);
  if (!ctx) {
    throw new Error(
      '[BaleSync] useBaleSync 훅은 반드시 <BaleSyncProvider> 하위에서 호출되어야 합니다.'
    );
  }
  return ctx;
}
