/**
 * BaleSync ERP 도메인 모델 및 수불 원장(Stock Ledger) 공통 타입 정의
 * - 모든 재고 수량은 단일 진실 공급원(stock_ledger)에서 파생 계산됩니다.
 * - 모든 카테고리와 주요 상태는 한글(English) 이중언어 병기를 지원합니다.
 */

export type CategoryKo =
  | '바지'
  | '아동'
  | '상의'
  | '스웨터'
  | '자켓'
  | '소품'
  | '보루';

export type AssignedCategory = 'ALL' | CategoryKo;

export type CurrencyCode = 'USD' | 'KRW';

export type ClosingStatus = 'OPEN' | 'CONFIRMED';

export type ShipmentStatus = 'PREPARING' | 'OUTBOUND' | 'SHIPPED';

export type LedgerTxType = 'PRODUCTION' | 'SHIPMENT' | 'ADJUSTMENT';

export type AdminRole = 'OWNER' | 'STAFF';

export type AuditActionType =
  | 'PRODUCTION_DELTA'
  | 'PRODUCTION_UNDO'
  | 'TRASH_WEIGHED'
  | 'QUICK_ADJUST'
  | 'STOCK_RESET'
  | 'SHIPMENT_CREATE'
  | 'SHIPMENT_UPDATE'
  | 'SHIPMENT_STATUS'
  | 'SHIPMENT_DELETE'
  | 'ITEM_UPDATE'
  | 'DEVICE_PAIRED'
  | 'DEVICE_UPDATED'
  | 'EMPLOYEE_UPDATED'
  | 'ATTENDANCE_SAVED'
  | 'LEAVE_REQUESTED'
  | 'LEAVE_REVIEWED'
  | 'CALENDAR_MEMO'
  | 'FINANCE_UPDATED'
  | 'OTZZANG_SYNCED';

export type VisaType =
  | 'NONE'
  | 'E-9'
  | 'H-2'
  | 'F-4'
  | 'F-2'
  | 'F-5'
  | 'F-6'
  | 'D-2'
  | 'D-4'
  | 'OTHER';

export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED';

export type PayType = 'HOURLY' | 'DAILY' | 'MONTHLY';

export type AttendanceStatus =
  | 'PRESENT'
  | 'LATE'
  | 'ABSENT'
  | 'ANNUAL_LEAVE'
  | 'HALF_LEAVE'
  | 'OFF';

export type LeaveType = 'ANNUAL' | 'HALF_AM' | 'HALF_PM' | 'SICK' | 'UNPAID';

export type LeaveApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type CalendarMemoColorKey =
  | 'butter'
  | 'sage'
  | 'coral'
  | 'lavender'
  | 'sky'
  | 'midnight';

export type CalendarMemoStickerKey =
  | 'pin'
  | 'star'
  | 'truck'
  | 'phone'
  | 'alert'
  | 'box'
  | 'wallet'
  | 'wrench'
  | 'megaphone'
  | 'calendar'
  | 'weather'
  | 'coffee'
  | 'gift'
  | 'heart'
  | 'check'
  | 'sparkles';

/** 8. employees (직원 인사·외국인 비자·급여·계좌 — 사무실 PC 통합 관리) */
export interface Employee {
  id: string;
  org_id: string;
  /** @deprecated 레거시 호환용 선택 필드 (직원 개인 로그인 폐지, 사무실 통합 관리) */
  login_id?: string;
  /** @deprecated 레거시 호환용 선택 필드 (직원 개인 로그인 폐지) */
  password?: string;
  name_ko: string;
  /** 여권 영문 성명 */
  name_en: string;
  /** 증명사진 Data URL (클라이언트 Canvas 320x320 JPEG 자동 압축) */
  photo_data_url?: string | null;
  nationality: string;
  is_foreigner: boolean;
  department: string;
  position: string;
  hire_date: string;
  status: EmploymentStatus;
  phone: string;
  emergency_contact?: string;
  address: string;
  /** 외국인 비자 정보 */
  visa_type: VisaType;
  /** 외국인등록번호 (ARC No. - 목록 자동 마스킹) */
  arc_number?: string;
  passport_number?: string;
  visa_expiry_date?: string;
  passport_expiry_date?: string;
  contract_expiry_date?: string;
  visa_note?: string;
  /** 급여 조건 및 급여 계좌 (사장님 OWNER 전용 보호) */
  pay_type: PayType;
  /** 시급 / 일당 / 월급 기준액 (KRW) */
  base_pay_krw: number;
  /** 시급제 직원의 주휴수당 자동 합산 여부 (기본 false, 15시간 이상 근무 시 20% 가산) */
  include_weekly_holiday_pay?: boolean;
  overtime_multiplier: number;
  holiday_multiplier: number;
  monthly_allowance_krw: number;
  monthly_deduction_krw: number;
  bank_name?: string;
  bank_account?: string;
  bank_holder?: string;
  /** 연간 총 부여 연차 일수 */
  annual_leave_total: number;
  created_at: string;
  updated_at: string;
}

/** 9. attendance_records (일별 출퇴근·근무시간·연장근무 체크) */
export interface AttendanceRecord {
  id: string;
  employee_id: string;
  work_date: string;
  status: AttendanceStatus;
  check_in: string; // 'HH:mm'
  check_out: string; // 'HH:mm'
  break_minutes: number;
  regular_hours: number;
  overtime_hours: number;
  is_holiday_work: boolean;
  note?: string;
  updated_at: string;
}

/** 10. leave_records (연차·반차·병가 신청 및 데스크 승인/거부 이력) */
export interface LeaveRecord {
  id: string;
  employee_id: string;
  leave_date: string;
  leave_type: LeaveType;
  /** 연차 차감 일수 (ANNUAL=1, HALF_AM/PM=0.5, SICK/UNPAID=0) */
  days: number;
  reason: string;
  status: LeaveApprovalStatus;
  requested_by: 'STAFF_SELF' | 'ADMIN';
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  reject_reason?: string | null;
  created_at: string;
}

/** 11. calendar_memos ('옷장정리' 이식 Lucian 포스트잇 캘린더 메모) */
export interface CalendarStickyMemo {
  id: string;
  dateKey: string;
  color: CalendarMemoColorKey;
  sticker: CalendarMemoStickerKey;
  title: string;
  content: string;
  isPinned: boolean;
  isDone: boolean;
  /** 대표(Owner) 전용 나만보기 (true 시 대표 계정에서만 열람 가능) */
  isPrivate?: boolean;
  authorName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** KITA 표준 영문 PACKING LIST (18개 공식 항목) 확장 메타 정보 */
export interface PackingListMeta {
  invoice_no: string;
  invoice_date: string;
  consignee_name: string;
  consignee_address: string;
  notify_party: string;
  buyer_address: string;
  departure_date: string;
  vessel_flight: string;
  port_of_loading: string;
  final_destination: string;
  other_references: string;
  shipping_marks: string;
  tare_per_bale_kg: number;
  measurement_cbm: string;
  signed_by: string;
}

/** 초단위 작업자/기기별 감사 로그 (Audit Log) */
export interface AuditLogEntry {
  id: string;
  /** ISO 8601 타임스탬프 (표시 시 YYYY-MM-DD HH:mm:ss 초단위 포맷) */
  timestamp: string;
  work_date: string;
  actor_type: 'FIELD' | 'OWNER' | 'STAFF';
  actor_name: string;
  device_id?: string | null;
  device_name?: string | null;
  action: AuditActionType;
  item_id?: string | null;
  item_code?: string | null;
  item_name?: string | null;
  category_ko?: CategoryKo | null;
  qty_delta?: number | null;
  weight_kg?: number | null;
  summary: string;
  note?: string;
}

/** 1. organizations (업체 마스터) */
export interface Organization {
  id: string;
  name: string;
  default_currency: CurrencyCode;
  /** USD ↔ KRW 환산 표시용 기준 환율 (실시간 환율 자동 동기화, 폴백 1,400 KRW/USD) */
  exchange_rate_krw: number;
  /** 마지막 실시간 환율 동기화 시각 (ISO 문자열, 선택) */
  exchange_rate_updated_at?: string | null;
  /** 관리자(사장님) 보안 비밀번호 (로그인·재고 0 리셋·설정 보호용, 기본값 '1234') */
  security_pin?: string;
  /** 사무직원 로그인 비밀번호 (기본값 '0000') */
  staff_pin?: string;
  /** KITA 영문 PACKING LIST ① Seller 영문 업체명 */
  seller_en_name?: string;
  /** KITA 영문 PACKING LIST ① Seller 영문 주소·연락처 */
  seller_en_address?: string;
  created_at: string;
}

/** 2. paired_devices (PC ↔ 현장 태블릿/스마트폰 페어링 관리) */
export interface PairedDevice {
  id: string;
  org_id: string;
  device_name: string;
  /** 이 기기를 사용하는 현장 담당 작업자 이름 (예: 김철수 반장, Somchai) */
  worker_name?: string;
  /** 담당 카테고리 ('ALL' 또는 특정 파트 한글 코드) */
  assigned_category: AssignedCategory;
  /** 6자리 숫자 페어링 PIN 코드 */
  pairing_pin: string;
  /** PIN 만료 시각 (ISO 문자열) */
  pin_expires_at: string;
  /** 페어링 완료 시 현장 기기 로컬스토리지에 발급·저장되는 인증 토큰 */
  device_token: string;
  /** 관리자에 의해 활성화된 기기 여부 (연결 해제 Revoke 시 false) */
  is_active: boolean;
  /** 현장 기기가 실제로 PIN/QR로 연결 완료되었는지 여부 */
  is_paired: boolean;
  last_seen_at: string | null;
  created_at: string;
}

/** 3. items (품목 및 단가 마스터) */
export interface BaleItem {
  id: string;
  org_id: string;
  category_ko: CategoryKo;
  category_en: string;
  /** 마대 유성매직 표기 약자 (예: 'LBJ', 'LBJ-0', '104B') */
  code: string;
  name_ko: string;
  name_en: string;
  /** 베일당 기준 중량 kg (예: 100, 90, 80, 70, 50, 45) */
  weight_kg: number;
  /** 베일당 기본 단가 (USD 기준 저장, 화면에서 USD/KRW 전환 지원) */
  unit_price: number;
  /** 주요제품 요약판 노출 여부 */
  is_major: boolean;
  /** 비고 (예: '인도네시아 전용') */
  note: string;
  sort_order: number;
  is_active: boolean;
}

/** 4. daily_closings (일일 생산 마감 및 압축기 총수량 검증) */
export interface DailyClosing {
  id: string;
  org_id: string;
  /** 작업 일자 YYYY-MM-DD */
  work_date: string;
  /** 압축기 계수기 기준 당일 실제 총 생산 베일 수 */
  press_total_bales: number;
  status: ClosingStatus;
  memo: string;
}

/** 5. daily_category_metrics (일일 파트별 쓰레기 kg 다회차 계근 및 매장 반출) */
export interface DailyCategoryMetric {
  id: string;
  closing_id: string;
  work_date: string;
  category_ko: CategoryKo;
  /** 하루 여러 번 계근하는 쓰레기 무게 배열 (예: [88, 94, 43, 61, 39, 90]) */
  trash_weights_json: number[];
  /** 배열 합계 자동 계산 kg */
  trash_total_kg: number;
  /** 내수/매장 반출 수량 */
  shop_out_qty: number;
}

/** 컨테이너 상차 품목 명세 (PREPARING 상태에서도 출고 예정 내역 보존용) */
export interface ShipmentLineItem {
  item_id: string;
  qty: number;
  applied_unit_price: number;
}

export type ShipmentPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

/** 컨테이너별 수출 부대비용 및 입금 환율/정산 상태 */
export interface ShipmentFinanceCost {
  /** 적용 입금 환율 (KRW/USD, 미입력 시 실시간 기준 환율 사용) */
  applied_fx_krw?: number | null;
  /** 해상운임 (Ocean Freight · KRW) */
  ocean_freight_krw: number;
  /** 통관 · 포워딩 수수료 (Customs & Forwarding · KRW) */
  customs_fee_krw: number;
  /** 내륙운송 · 쇼링 · 상차비 (Trucking & Loading · KRW) */
  trucking_krw: number;
  /** 마대 · 밴드 · 서류 · 기타 수출비 (Packing & Misc · KRW) */
  other_cost_krw: number;
  /** 바이어 입금 상태 */
  payment_status: ShipmentPaymentStatus;
  /** 실제 입금액 (USD 기준, 선택) */
  paid_amount_usd?: number | null;
  note?: string;
  updated_at?: string;
}

export type FinanceEntryKind = 'INCOME' | 'EXPENSE';

export type FinanceCategoryKey =
  | 'DOMESTIC_SALES'
  | 'BYPRODUCT_SALES'
  | 'OTHER_INCOME'
  | 'EXTERNAL_PURCHASE'
  | 'EXPORT_LOGISTICS'
  | 'EXTRA_PAYROLL'
  | 'FACTORY_RENT'
  | 'UTILITIES'
  | 'WASTE_DISPOSAL'
  | 'VEHICLE_FUEL'
  | 'DORM_MEAL'
  | 'MARKETING_TAX'
  | 'OTHER_EXPENSE';

/** 12. finance_entries (수동 수지전표: 내수매출 · 부산물 매각 · 고정비 · 운영비) */
export interface FinanceEntry {
  id: string;
  org_id: string;
  /** 거래일 YYYY-MM-DD */
  entry_date: string;
  /** 귀속 월 YYYY-MM */
  month_key: string;
  kind: FinanceEntryKind;
  category: FinanceCategoryKey;
  title: string;
  /** 금액 (KRW 기준 정수) */
  amount_krw: number;
  /** 매월 반복되는 고정비 여부 (전월 복사 대상) */
  is_recurring?: boolean;
  counterparty?: string;
  memo?: string;
  created_at: string;
  updated_at: string;
}

export interface OtzzangCategoryTotal {
  category: string;
  category_label: string;
  unit_type: 'KG' | 'UNIT';
  quantity: number;
  subtotal_krw: number;
}

export interface OtzzangDailyTotal {
  date: string;
  tx_count: number;
  weight_kg: number;
  payout_krw: number;
}

export interface OtzzangDriverTotal {
  driver_id: string;
  driver_name: string;
  tx_count: number;
  weight_kg: number;
  payout_krw: number;
}

/** @deprecated 레거시 호환용 외부 수거·매입 스냅샷 타입 (현재 온누리 단독 손익 집계로 미사용) */
export interface OtzzangPurchaseSnapshot {
  id: string;
  /** 동기화 대상 월 YYYY-MM */
  month_key: string;
  source: 'LIVE_API_LEDGER' | 'LIVE_API_DAILY' | 'EXCEL_IMPORT';
  partner_id: string;
  partner_name: string;
  start_date: string;
  end_date: string;
  total_tx_count: number;
  total_weight_kg: number;
  total_unit_count: number;
  total_payout_krw: number;
  evidence_photo_count: number;
  category_totals: OtzzangCategoryTotal[];
  daily_totals: OtzzangDailyTotal[];
  driver_totals?: OtzzangDriverTotal[];
  synced_at: string;
  note?: string;
}

/** 6. shipments (컨테이너 출고 및 선적 상태 관리) */
export interface Shipment {
  id: string;
  org_id: string;
  ship_date: string;
  title: string;
  container_no: string;
  buyer_name: string;
  /** PREPARING(재고유지) -> OUTBOUND(창고재고 차감) -> SHIPPED(배 출발 확정) */
  status: ShipmentStatus;
  shipped_at: string | null;
  memo: string;
  lines: ShipmentLineItem[];
  /** KITA 영문 PACKING LIST 출력용 무역 서류 메타 정보 (선택) */
  packing_meta?: PackingListMeta;
  /** 컨테이너별 수출 부대비용 및 입금 환율/정산 메타 (선택) */
  finance_cost?: ShipmentFinanceCost;
  created_at: string;
}

/** 7. stock_ledger (통합 재고 수불 원장 - 단일 진실 공급원) */
export interface StockLedgerEntry {
  id: string;
  org_id: string;
  tx_date: string;
  tx_type: LedgerTxType;
  item_id: string;
  /** 입고 양수(+) / 출고 음수(-) / 실사보정(±) */
  qty_change: number;
  /** 거래 시점 단가 스냅샷 (USD 기준) */
  applied_unit_price: number;
  /** Wi-Fi 전자저울(CI-200A) 연동 시 실측 계근 중량 (kg, 선택) */
  measured_weight_kg?: number;
  closing_id: string | null;
  shipment_id: string | null;
  device_id: string | null;
  note?: string;
  created_at: string;
}

/** 실시간 관제 피드 및 행 하이라이트 이벤트 */
export interface RealtimeFeedEvent {
  id: string;
  timestamp: string;
  type:
    | 'PRODUCTION_DELTA'
    | 'PRODUCTION_UNDO'
    | 'TRASH_WEIGHED'
    | 'DEVICE_PAIRED'
    | 'QUICK_ADJUST'
    | 'SHIPMENT_STATUS';
  item_id?: string;
  item_code?: string;
  category_ko?: CategoryKo;
  delta?: number;
  today_qty?: number;
  trash_kg?: number;
  device_id?: string;
  device_name?: string;
  summary: string;
}

/** 로컬/하이브리드 전체 상태 스냅샷 */
export interface BaleSyncStateSnapshot {
  version: number;
  organization: Organization;
  devices: PairedDevice[];
  items: BaleItem[];
  closings: DailyClosing[];
  categoryMetrics: DailyCategoryMetric[];
  shipments: Shipment[];
  ledger: StockLedgerEntry[];
  recentEvents: RealtimeFeedEvent[];
  /** 초단위 작업자/기기별 영구 감사 로그 (최대 5,000건 슬라이딩 보관) */
  auditLogs?: AuditLogEntry[];
  /** 직원 인사·외국인 비자·급여 마스터 */
  employees?: Employee[];
  /** 일별 출퇴근·근무시간 체크 기록 */
  attendanceRecords?: AttendanceRecord[];
  /** 연차·반차·휴가 신청 및 승인/거부 기록 */
  leaveRecords?: LeaveRecord[];
  /** 일정 캘린더 포스트잇 메모 ('옷장정리' Lucian 캘린더 이식) */
  calendarMemos?: CalendarStickyMemo[];
  /** 매출·손익 수동 수지전표 (내수매출 · 고정비 · 운영비) */
  financeEntries?: FinanceEntry[];
  /** @deprecated 레거시 스냅샷 호환용 선택 필드 (외부 연동 제거, 손익 계산에서 제외) */
  otzzangSnapshots?: OtzzangPurchaseSnapshot[];
}

/** 품목별 실시간 계산 뷰 모델 */
export interface ComputedItemStock {
  item: BaleItem;
  /** 선택된 날짜의 금일 생산 수량 */
  todayProdQty: number;
  /** 원장 합산 현재고 수량 (PREPARING 출고는 차감 안 됨, OUTBOUND/SHIPPED는 차감됨) */
  currentStockQty: number;
  /** 현재고 * 기준중량 (kg) */
  totalWeightKg: number;
  /** 현재고 * 기준단가 (USD 기준 평가금액) */
  estValueUsd: number;
}

/** Wi-Fi 전자저울(CAS CI-200A × USR-W610) 선택형 연동 설정 */
export interface WifiScaleConfig {
  /** 옵션 활성화 여부 (기본 false: 미사용 시 기존 수동 입력 모드 그대로 동작) */
  enabled: boolean;
  /** USR-W610 컨버터 IP (예: '172.30.1.201') */
  host: string;
  /** USR-W610 TCP Server 포트 (기본 8899) */
  port: number;
  /** 다라이 공무게 차감값 kg (저울에서 TARE 안 쓸 경우 사용, 기본 0) */
  tareKg: number;
  /** 자동 계근 팝업이 뜨는 최소 순중량 kg (기본 30kg) */
  minTriggerKg: number;
  /** 한 번 완료 후 영점 복귀로 인정할 기준 중량 kg (기본 5kg) */
  zeroResetKg: number;
  /** 안정 상태 유지 시간 ms (기본 1200ms) */
  stableHoldMs: number;
  /** 현장 화면 자동 품목 선택 팝업 활성화 여부 */
  autoPopup: boolean;
}

export type WifiScalePhase =
  | 'DISABLED'
  | 'IDLE'
  | 'WEIGHING'
  | 'READY_TO_CLASSIFY'
  | 'LOCKED_WAIT_ZERO';

export interface WifiScaleTelemetry {
  config: WifiScaleConfig;
  /** TCP 소켓 연결 상태 */
  connectionStatus: 'OFF' | 'CONNECTING' | 'CONNECTED' | 'SIMULATED' | 'ERROR';
  lastError: string | null;
  /** 저울에서 수신된 원시 중량 (kg) */
  rawWeightKg: number;
  /** 다라이 공무게(tareKg)를 차감한 순중량 (kg) */
  netWeightKg: number;
  /** 저울 안정 여부 (ST=true, US=false) */
  stable: boolean;
  /** 중량 모드 (NT=순중량, GS=총중량) */
  weightMode: 'NT' | 'GS';
  /** 현재 계근 워크플로 단계 */
  phase: WifiScalePhase;
  /** 현재 계근 사이클 고유 ID (동일 사이클 중복 팝업 방지용) */
  weighCycleId: string | null;
  /** 마지막 수신 패킷 원문 */
  lastRawLine: string;
  updatedAt: string;
}
