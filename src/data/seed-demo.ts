import type {
  AttendanceRecord,
  BaleItem,
  BaleSyncStateSnapshot,
  CalendarStickyMemo,
  CategoryKo,
  DailyCategoryMetric,
  DailyClosing,
  Employee,
  FinanceEntry,
  LeaveRecord,
  Organization,
  OtzzangPurchaseSnapshot,
  PairedDevice,
  RealtimeFeedEvent,
  Shipment,
  ShipmentLineItem,
  StockLedgerEntry,
} from '@/types/balesync';
import { DEFAULT_ORG_ID, SEED_ITEMS, SEED_ITEM_BY_CODE } from './seed-items';

export { DEFAULT_ORG_ID } from './seed-items';

/**
 * 시연 및 초기 진입 시 기본 선택되는 당일 작업 일자
 */
export const DEFAULT_WORK_DATE = '2026-12-02';

const PREV_WORK_DATE = '2026-12-01';
const BASE_STOCK_DATE = '2026-11-20';

/** 결정론적 시드 엔티티 UUID 상수 */
const DEVICE_ID_MAIN_PRESS = '20000000-0000-4000-8000-000000000001';
const DEVICE_ID_PANTS_TEAM = '20000000-0000-4000-8000-000000000002';
const DEVICE_ID_JACKET_TEAM = '20000000-0000-4000-8000-000000000003';

const CLOSING_ID_PREV = '30000000-0000-4000-8000-000000000001';
const CLOSING_ID_TODAY = '30000000-0000-4000-8000-000000000002';

const SHIPMENT_ID_MANILA = '50000000-0000-4000-8000-000000000001';
const SHIPMENT_ID_JAKARTA = '50000000-0000-4000-8000-000000000002';
const SHIPMENT_ID_PHNOM_PENH = '50000000-0000-4000-8000-000000000003';

/**
 * 시드 코드 오타로 인한 런타임 정합성 깨짐을 즉시 감지하기 위한 안전 조회 헬퍼
 */
function requireSeedItem(code: string): BaleItem {
  const found = SEED_ITEM_BY_CODE[code];
  if (!found) {
    throw new Error(`[BaleSync Seed Error] 존재하지 않는 품목 코드입니다: ${code}`);
  }
  return found;
}

/**
 * 순번 기반 결정론적 원장 UUID 생성기
 */
function buildLedgerId(seq: number): string {
  return `80000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
}

/**
 * 순번 기반 결정론적 카테고리 메트릭 UUID 생성기
 */
function buildMetricId(seq: number): string {
  return `40000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
}

/**
 * 상차 예정 품목 튜플([품목코드, 수량])을 ShipmentLineItem 배열로 변환합니다.
 * 거래 시점의 품목 기준 단가를 applied_unit_price로 스냅샷 보존합니다.
 */
function buildShipmentLines(specs: ReadonlyArray<readonly [code: string, qty: number]>): ShipmentLineItem[] {
  return specs.map(([code, qty]) => {
    const item = requireSeedItem(code);
    return {
      item_id: item.id,
      qty,
      applied_unit_price: item.unit_price,
    };
  });
}

/**
 * 쓰레기 다회차 계근 배열로부터 합계(trash_total_kg)를 자동 합산하여 메트릭 엔티티를 생성합니다.
 */
function buildCategoryMetric(
  seq: number,
  closingId: string,
  workDate: string,
  categoryKo: CategoryKo,
  trashWeights: number[],
  shopOutQty: number
): DailyCategoryMetric {
  const totalKg = Number(trashWeights.reduce((sum, w) => sum + w, 0).toFixed(2));
  return {
    id: buildMetricId(seq),
    closing_id: closingId,
    work_date: workDate,
    category_ko: categoryKo,
    trash_weights_json: [...trashWeights],
    trash_total_kg: totalKg,
    shop_out_qty: shopOutQty,
  };
}

/**
 * 실제 가동 중인 헌옷 베일 수출 창고의 초기 데모 상태 스냅샷을 생성합니다.
 * - 호출 시마다 독립적인 배열·객체 사본을 반환하여 메모리 참조 오염(Mutation)을 방지합니다.
 * - 원장(stock_ledger) 단일 진실 공급원 원칙에 따라:
 *   1) SHIPPED(컨테이너 #1) 및 OUTBOUND(컨테이너 #2)만 음수 SHIPMENT 원장으로 차감되며,
 *   2) PREPARING(컨테이너 #3)은 상차 명세만 보존하고 창고 현재고는 차감하지 않습니다.
 *   3) 금일('2026-12-02') 전산 생산 합계는 정확히 47 Bales, 압축기 카운트(press_total_bales)는 50으로
 *      설정되어 첫 화면 진입 즉시 '오차 -3 Bales (Mismatch)' 검증 UX를 체험할 수 있습니다.
 */
export function createInitialDemoState(): BaleSyncStateSnapshot {
  // 1. 업체 마스터 (Organization)
  const organization: Organization = {
    id: DEFAULT_ORG_ID,
    name: '온누리엘디 무역 (Onnuri LD Trading)',
    default_currency: 'USD',
    exchange_rate_krw: 1400,
    exchange_rate_updated_at: null,
    security_pin: '1234',
    staff_pin: '0000',
    seller_en_name: 'Onnuri LD Trading Co., Ltd.',
    seller_en_address: 'Republic of Korea',
    created_at: '2026-01-01T00:00:00Z',
  };

  // 2. 현장 페어링 기기 3대 (Devices)
  // - 2번 기기(742910)는 미연결(is_paired: false)로 두어 /field/pair 화면에서 즉시 연결 시연 가능
  const devices: PairedDevice[] = [
    {
      id: DEVICE_ID_MAIN_PRESS,
      org_id: DEFAULT_ORG_ID,
      device_name: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)',
      worker_name: '김철수 반장',
      assigned_category: 'ALL',
      pairing_pin: '261202',
      pin_expires_at: '2027-12-31T23:59:59Z',
      device_token: 'balesync-tok-press-main-001',
      is_active: true,
      is_paired: true,
      last_seen_at: '2026-12-02T05:24:30Z',
      created_at: '2026-11-01T09:00:00Z',
    },
    {
      id: DEVICE_ID_PANTS_TEAM,
      org_id: DEFAULT_ORG_ID,
      device_name: '바지·청바지팀 태블릿 (Pants & Jeans Tablet)',
      worker_name: 'Somchai (바지팀)',
      assigned_category: '바지',
      pairing_pin: '742910',
      pin_expires_at: '2027-12-31T23:59:59Z',
      device_token: 'balesync-tok-pants-team-002',
      is_active: true,
      is_paired: false,
      last_seen_at: null,
      created_at: '2026-12-02T00:15:00Z',
    },
    {
      id: DEVICE_ID_JACKET_TEAM,
      org_id: DEFAULT_ORG_ID,
      device_name: '자켓·패딩팀 스마트폰 (Jackets & Parkas Phone)',
      worker_name: 'Min (자켓팀)',
      assigned_category: '자켓',
      pairing_pin: '883401',
      pin_expires_at: '2027-12-31T23:59:59Z',
      device_token: 'balesync-tok-jacket-team-003',
      is_active: true,
      is_paired: true,
      last_seen_at: '2026-12-02T05:21:15Z',
      created_at: '2026-11-15T09:00:00Z',
    },
  ];

  // 3. 일일 마감 시트 (Daily Closings)
  // - 12/01: 전산 62 Bales === 압축기 62 Bales (CONFIRMED 마감 완료)
  // - 12/02: 전산 47 Bales vs 압축기 50 Bales -> 오차 -3 Bales (OPEN 실시간 검증 중)
  const closings: DailyClosing[] = [
    {
      id: CLOSING_ID_PREV,
      org_id: DEFAULT_ORG_ID,
      work_date: PREV_WORK_DATE,
      press_total_bales: 62,
      status: 'CONFIRMED',
      memo: '1·2호 압축기 계수기 62베일 전산 일치 마감 완료 (Verified 62 Bales)',
    },
    {
      id: CLOSING_ID_TODAY,
      org_id: DEFAULT_ORG_ID,
      work_date: DEFAULT_WORK_DATE,
      press_total_bales: 50,
      status: 'OPEN',
      memo: '오후 압축기 계수기(50) 대비 전산 체크(47) -3베일 마대 표기 확인 중 (Checking -3 Bale Gap)',
    },
  ];

  // 4. 파트별 쓰레기 다회차 계근 및 매장 반출 (Daily Category Metrics)
  const categoryMetrics: DailyCategoryMetric[] = [
    // 전일('2026-12-01') 마감 확정 메트릭
    buildCategoryMetric(1, CLOSING_ID_PREV, PREV_WORK_DATE, '바지', [92, 85, 74, 68, 81], 5),
    buildCategoryMetric(2, CLOSING_ID_PREV, PREV_WORK_DATE, '아동', [44, 51, 39], 2),
    buildCategoryMetric(3, CLOSING_ID_PREV, PREV_WORK_DATE, '상의', [78, 69, 83, 62], 7),
    buildCategoryMetric(4, CLOSING_ID_PREV, PREV_WORK_DATE, '스웨터', [61, 54, 48], 2),
    buildCategoryMetric(5, CLOSING_ID_PREV, PREV_WORK_DATE, '자켓', [89, 96, 72, 65], 4),
    buildCategoryMetric(6, CLOSING_ID_PREV, PREV_WORK_DATE, '소품', [47, 53, 41], 3),
    buildCategoryMetric(7, CLOSING_ID_PREV, PREV_WORK_DATE, '보루', [36, 31], 0),

    // 금일('2026-12-02') 실시간 다회차 계근 메트릭 (7대 카테고리 전수 포함)
    buildCategoryMetric(8, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '바지', [88, 94, 43, 61, 39, 90], 4),
    buildCategoryMetric(9, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '아동', [46, 52, 38], 2),
    buildCategoryMetric(10, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '상의', [72, 65, 81], 6),
    buildCategoryMetric(11, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '스웨터', [58, 63, 49], 1),
    buildCategoryMetric(12, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '자켓', [95, 84, 76, 68], 5),
    buildCategoryMetric(13, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '소품', [41, 55, 37], 3),
    buildCategoryMetric(14, CLOSING_ID_TODAY, DEFAULT_WORK_DATE, '보루', [34, 29], 0),
  ];

  // 5. 컨테이너 출고 및 선적 내역 3건 (Shipments)
  const manilaSpecs: ReadonlyArray<readonly [string, number]> = [
    ['005-ASP', 25],
    ['LBJ', 24],
    ['MBJ', 22],
    ['CSW', 26],
    ['09-R', 28],
    ['RTS', 35],
    ['07M', 18],
    ['LCD', 16],
    ['18', 18],
    ['BAG-A', 15],
    ['#180', 18],
    ['WIP-A', 20],
  ];

  const jakartaSpecs: ReadonlyArray<readonly [string, number]> = [
    ['124SM', 32],
    ['LBJ', 22],
    ['MBJ', 20],
    ['03L', 20],
    ['03M', 20],
    ['117', 22],
    ['MTM', 20],
    ['32', 18],
    ['CDN', 18],
    ['PZJ', 18],
    ['12', 16],
    ['WIP-C', 16],
  ];

  const phnomPenhSpecs: ReadonlyArray<readonly [string, number]> = [
    ['005-ASP', 18],
    ['005-N', 22],
    ['LBJ', 20],
    ['MBJ', 18],
    ['CSW', 20],
    ['09-R', 20],
    ['RTS', 28],
    ['NAMMI-ST', 16],
    ['17', 16],
    ['WIP-A', 18],
  ];

  const shipments: Shipment[] = [
    {
      id: SHIPMENT_ID_MANILA,
      org_id: DEFAULT_ORG_ID,
      ship_date: '2026-11-28',
      title: '26.11.28 컨테이너 #1 (마닐라 / Philippines)',
      container_no: 'MSCU-8492014 (40HC)',
      buyer_name: 'Manila Ukay Trading Co.',
      status: 'SHIPPED',
      shipped_at: '2026-11-29',
      memo: '부산신항 출항 완료 · B/L 발행 확정 (Vessel Departed)',
      lines: buildShipmentLines(manilaSpecs),
      created_at: '2026-11-27T09:30:00Z',
    },
    {
      id: SHIPMENT_ID_JAKARTA,
      org_id: DEFAULT_ORG_ID,
      ship_date: '2026-12-01',
      title: '26.12.01 컨테이너 #2 (자카르타 / Indonesia)',
      container_no: 'CMAU-5120987 (40HC)',
      buyer_name: 'PT Nusantara Garment Jaya',
      status: 'OUTBOUND',
      shipped_at: null,
      memo: '창고 상차·반출 완료 (재고 차감됨) · 12/04 선박 출항 대기 (CY Gate-In)',
      lines: buildShipmentLines(jakartaSpecs),
      created_at: '2026-12-01T08:00:00Z',
    },
    {
      id: SHIPMENT_ID_PHNOM_PENH,
      org_id: DEFAULT_ORG_ID,
      ship_date: '2026-12-02',
      title: '26.12.02 컨테이너 #3 (캄보디아 프놈펜 상차대기)',
      container_no: 'SITG-3094412 (40HC)',
      buyer_name: 'Phnom Penh Mekong Apparel',
      status: 'PREPARING',
      shipped_at: null,
      memo: '오후 4시 컨테이너 배차 예정 · 출고준비 중으로 창고 현재고 차감 보류 (Stock Held)',
      lines: buildShipmentLines(phnomPenhSpecs),
      created_at: '2026-12-02T01:20:00Z',
    },
  ];

  // 6. 통합 재고 수불 원장 (Stock Ledger — 단일 진실 공급원)
  const ledger: StockLedgerEntry[] = [];
  let ledgerSeq = 0;

  const pushLedger = (entry: Omit<StockLedgerEntry, 'id' | 'org_id'>) => {
    ledgerSeq += 1;
    ledger.push({
      id: buildLedgerId(ledgerSeq),
      org_id: DEFAULT_ORG_ID,
      ...entry,
    });
  };

  // 6-A. 창고 기초 생산 입고 ('2026-11-20', 7대 카테고리 66개 주요 품목)
  const openingStockSpecs: ReadonlyArray<readonly [code: string, qty: number]> = [
    // 바지 (20종)
    ['005-ASP', 55],
    ['005ASP-0', 24],
    ['ASP-B0', 18],
    ['005-N', 48],
    ['005-CT', 26],
    ['03L', 46],
    ['03M', 44],
    ['11', 22],
    ['13L', 30],
    ['13S', 25],
    ['16J', 28],
    ['58-0', 32],
    ['67', 24],
    ['JS', 22],
    ['LBJ', 68],
    ['LBJ-0', 26],
    ['LEG', 42],
    ['MBJ', 64],
    ['MJP', 24],
    ['MTP', 28],
    // 아동 (7종)
    ['006B', 24],
    ['006-S', 38],
    ['41', 20],
    ['CSW', 56],
    ['CSW-P', 22],
    ['CTW', 36],
    ['CD', 24],
    // 상의 (11종)
    ['032', 18],
    ['07-L', 26],
    ['07M', 34],
    ['08', 28],
    ['09-R', 54],
    ['117', 45],
    ['LCD', 30],
    ['MTM', 42],
    ['MUT', 26],
    ['RTS', 72],
    ['NAMMI-ST', 36],
    // 스웨터 (8종)
    ['CDN', 38],
    ['02', 24],
    ['31', 28],
    ['32', 36],
    ['43', 24],
    ['124F', 28],
    ['124', 30],
    ['124SM', 52],
    // 자켓 (9종)
    ['12', 28],
    ['17', 36],
    ['26', 12],
    ['69', 24],
    ['104B', 40],
    ['106', 24],
    ['APK104-A', 34],
    ['PZJ', 36],
    ['TRC', 20],
    // 소품 (8종)
    ['18', 36],
    ['20', 30],
    ['21', 20],
    ['BAG', 28],
    ['BAG-A', 32],
    ['BAG-S', 24],
    ['MB', 26],
    ['#180', 40],
    // 보루 (3종)
    ['WIP-A', 45],
    ['WIP-C', 38],
    ['WIP-TW', 26],
  ];

  for (const [code, qty] of openingStockSpecs) {
    const item = requireSeedItem(code);
    pushLedger({
      tx_date: BASE_STOCK_DATE,
      tx_type: 'PRODUCTION',
      item_id: item.id,
      qty_change: qty,
      applied_unit_price: item.unit_price,
      closing_id: null,
      shipment_id: null,
      device_id: DEVICE_ID_MAIN_PRESS,
      note: '11월 누적 창고 기초 압축재고 (Opening Stock)',
      created_at: '2026-11-20T09:00:00Z',
    });
  }

  // 6-B. 컨테이너 #1 출고 차감 ('2026-11-28', SHIPPED 상태 -> 음수 SHIPMENT 원장 반영)
  for (const [code, qty] of manilaSpecs) {
    const item = requireSeedItem(code);
    pushLedger({
      tx_date: '2026-11-28',
      tx_type: 'SHIPMENT',
      item_id: item.id,
      qty_change: -qty,
      applied_unit_price: item.unit_price,
      closing_id: null,
      shipment_id: SHIPMENT_ID_MANILA,
      device_id: null,
      note: '26.11.28 컨테이너 #1 (마닐라 / Philippines) 선적 차감',
      created_at: '2026-11-28T16:30:00Z',
    });
  }

  // 6-C. 전일 일일 생산 입고 ('2026-12-01', 16개 품목 합계 = 62 Bales === press_total_bales 62)
  const prevDayProductionSpecs: ReadonlyArray<
    readonly [code: string, qty: number, deviceId: string]
  > = [
    ['LBJ', 6, DEVICE_ID_MAIN_PRESS],
    ['MBJ', 5, DEVICE_ID_MAIN_PRESS],
    ['005-N', 4, DEVICE_ID_MAIN_PRESS],
    ['03M', 4, DEVICE_ID_MAIN_PRESS],
    ['LEG', 3, DEVICE_ID_MAIN_PRESS],
    ['006-S', 4, DEVICE_ID_MAIN_PRESS],
    ['CSW', 4, DEVICE_ID_MAIN_PRESS],
    ['RTS', 6, DEVICE_ID_MAIN_PRESS],
    ['117', 4, DEVICE_ID_MAIN_PRESS],
    ['MTM', 4, DEVICE_ID_MAIN_PRESS],
    ['CDN', 3, DEVICE_ID_MAIN_PRESS],
    ['124SM', 4, DEVICE_ID_MAIN_PRESS],
    ['104B', 3, DEVICE_ID_JACKET_TEAM],
    ['APK104-A', 2, DEVICE_ID_JACKET_TEAM],
    ['BAG', 3, DEVICE_ID_MAIN_PRESS],
    ['WIP-C', 3, DEVICE_ID_MAIN_PRESS],
  ];

  for (const [code, qty, deviceId] of prevDayProductionSpecs) {
    const item = requireSeedItem(code);
    pushLedger({
      tx_date: PREV_WORK_DATE,
      tx_type: 'PRODUCTION',
      item_id: item.id,
      qty_change: qty,
      applied_unit_price: item.unit_price,
      closing_id: CLOSING_ID_PREV,
      shipment_id: null,
      device_id: deviceId,
      note: '12/01 일일 생산 마감 입고 (Confirmed Production)',
      created_at: '2026-12-01T15:00:00Z',
    });
  }

  // 6-D. 컨테이너 #2 출고 차감 ('2026-12-01', OUTBOUND 상태 -> 음수 SHIPMENT 원장 반영)
  for (const [code, qty] of jakartaSpecs) {
    const item = requireSeedItem(code);
    pushLedger({
      tx_date: '2026-12-01',
      tx_type: 'SHIPMENT',
      item_id: item.id,
      qty_change: -qty,
      applied_unit_price: item.unit_price,
      closing_id: null,
      shipment_id: SHIPMENT_ID_JAKARTA,
      device_id: null,
      note: '26.12.01 컨테이너 #2 (자카르타 / Indonesia) 당일 출고 차감',
      created_at: '2026-12-01T17:45:00Z',
    });
  }

  // [주의] 컨테이너 #3 ('2026-12-02', PREPARING 상태)는 상차대기 중이므로
  // orchestration.md 헌법에 따라 stock_ledger에 차감 원장을 생성하지 않습니다.

  // 6-E. 금일 실시간 생산 입고 ('2026-12-02', 18개 품목 총합 = 정확히 47 Bales)
  // - 정품 45 Bales + 보루 2 Bales = 47 Bales (압축기 50 Bales 대비 -3 Bales 오차 표시!)
  // - 최근 타건된 주요 항목(LBJ, 104B, WIP-A)은 현장 원탭 Undo 시연을 위해 마지막 +1 트랜잭션을 분리 기록
  const todayProductionSpecs: ReadonlyArray<
    readonly [code: string, qty: number, deviceId: string, createdAt: string]
  > = [
    ['MBJ', 4, DEVICE_ID_MAIN_PRESS, '2026-12-02T01:10:00Z'],
    ['005-ASP', 3, DEVICE_ID_MAIN_PRESS, '2026-12-02T01:25:00Z'],
    ['03L', 2, DEVICE_ID_MAIN_PRESS, '2026-12-02T01:40:00Z'],
    ['LEG', 3, DEVICE_ID_MAIN_PRESS, '2026-12-02T01:55:00Z'],
    ['CSW', 3, DEVICE_ID_MAIN_PRESS, '2026-12-02T02:10:00Z'],
    ['CTW', 2, DEVICE_ID_MAIN_PRESS, '2026-12-02T02:25:00Z'],
    ['RTS', 4, DEVICE_ID_MAIN_PRESS, '2026-12-02T02:40:00Z'],
    ['09-R', 3, DEVICE_ID_MAIN_PRESS, '2026-12-02T02:55:00Z'],
    ['117', 2, DEVICE_ID_MAIN_PRESS, '2026-12-02T03:10:00Z'],
    ['NAMMI-ST', 2, DEVICE_ID_MAIN_PRESS, '2026-12-02T03:25:00Z'],
    ['CDN', 2, DEVICE_ID_MAIN_PRESS, '2026-12-02T03:40:00Z'],
    ['124SM', 3, DEVICE_ID_MAIN_PRESS, '2026-12-02T03:55:00Z'],
    ['17', 2, DEVICE_ID_JACKET_TEAM, '2026-12-02T04:10:00Z'],
    ['BAG-A', 2, DEVICE_ID_MAIN_PRESS, '2026-12-02T04:25:00Z'],
    ['#180', 1, DEVICE_ID_MAIN_PRESS, '2026-12-02T04:40:00Z'],
    ['LBJ', 4, DEVICE_ID_MAIN_PRESS, '2026-12-02T04:55:00Z'],
    ['104B', 1, DEVICE_ID_JACKET_TEAM, '2026-12-02T05:05:00Z'],
    ['WIP-A', 1, DEVICE_ID_MAIN_PRESS, '2026-12-02T05:10:00Z'],
    ['WIP-A', 1, DEVICE_ID_MAIN_PRESS, '2026-12-02T05:16:00Z'],
    ['104B', 1, DEVICE_ID_JACKET_TEAM, '2026-12-02T05:21:15Z'],
    ['LBJ', 1, DEVICE_ID_MAIN_PRESS, '2026-12-02T05:24:30Z'],
  ];

  for (const [code, qty, deviceId, createdAt] of todayProductionSpecs) {
    const item = requireSeedItem(code);
    pushLedger({
      tx_date: DEFAULT_WORK_DATE,
      tx_type: 'PRODUCTION',
      item_id: item.id,
      qty_change: qty,
      applied_unit_price: item.unit_price,
      closing_id: CLOSING_ID_TODAY,
      shipment_id: null,
      device_id: deviceId,
      note: '현장 키오스크 실시간 생산 타건 (Live Press Check)',
      created_at: createdAt,
    });
  }

  // 7. 실시간 관제 초기 피드 5건 (Recent Events — 최신순 정렬)
  const lbjItem = requireSeedItem('LBJ');
  const jacket104B = requireSeedItem('104B');
  const wipAItem = requireSeedItem('WIP-A');

  const recentEvents: RealtimeFeedEvent[] = [
    {
      id: '90000000-0000-4000-8000-000000000005',
      timestamp: '2026-12-02T05:24:30Z',
      type: 'PRODUCTION_DELTA',
      item_id: lbjItem.id,
      item_code: lbjItem.code,
      category_ko: '바지',
      delta: 1,
      today_qty: 5,
      device_id: DEVICE_ID_MAIN_PRESS,
      device_name: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)',
      summary: '[바지 (Pants)] LBJ 여자청바지 +1 Bale (금일 5 Bales) · 1번 압축기 메인 태블릿',
    },
    {
      id: '90000000-0000-4000-8000-000000000004',
      timestamp: '2026-12-02T05:22:50Z',
      type: 'TRASH_WEIGHED',
      category_ko: '바지',
      trash_kg: 90,
      device_id: DEVICE_ID_MAIN_PRESS,
      device_name: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)',
      summary: '[바지 (Pants)] 쓰레기 6차 계근 +90kg 등록 (금일 누적 415kg)',
    },
    {
      id: '90000000-0000-4000-8000-000000000003',
      timestamp: '2026-12-02T05:21:15Z',
      type: 'PRODUCTION_DELTA',
      item_id: jacket104B.id,
      item_code: jacket104B.code,
      category_ko: '자켓',
      delta: 1,
      today_qty: 2,
      device_id: DEVICE_ID_JACKET_TEAM,
      device_name: '자켓·패딩팀 스마트폰 (Jackets & Parkas Phone)',
      summary: '[자켓 (Jackets/Coats)] 104B 오리털패딩 +1 Bale (금일 2 Bales) · 자켓·패딩팀 스마트폰',
    },
    {
      id: '90000000-0000-4000-8000-000000000002',
      timestamp: '2026-12-02T05:16:00Z',
      type: 'PRODUCTION_DELTA',
      item_id: wipAItem.id,
      item_code: wipAItem.code,
      category_ko: '보루',
      delta: 1,
      today_qty: 2,
      device_id: DEVICE_ID_MAIN_PRESS,
      device_name: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)',
      summary: '[보루 (Wiping Rags)] WIP-A A보루 +1 Bale (금일 2 Bales) · 1번 압축기 메인 태블릿',
    },
    {
      id: '90000000-0000-4000-8000-000000000001',
      timestamp: '2026-12-01T17:45:00Z',
      type: 'SHIPMENT_STATUS',
      summary: '[출고완료 (Outbound)] 26.12.01 컨테이너 #2 (자카르타 / Indonesia) 242 Bales 재고 차감 확정',
    },
  ];

  return {
    version: 1,
    organization,
    devices,
    items: SEED_ITEMS.map((item) => ({ ...item })),
    closings,
    categoryMetrics,
    shipments,
    ledger,
    recentEvents,
    auditLogs: [
      {
        id: 'audit-seed-004',
        timestamp: '2026-12-02T05:22:50Z',
        work_date: DEFAULT_WORK_DATE,
        actor_type: 'FIELD',
        actor_name: '김철수 반장',
        device_id: DEVICE_ID_MAIN_PRESS,
        device_name: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)',
        action: 'TRASH_WEIGHED',
        category_ko: '바지',
        weight_kg: 90,
        summary: '[바지 (Pants)] 쓰레기 6차 계근 +90kg 등록 (금일 누적 415kg)',
      },
      {
        id: 'audit-seed-003',
        timestamp: '2026-12-02T05:21:15Z',
        work_date: DEFAULT_WORK_DATE,
        actor_type: 'FIELD',
        actor_name: 'Min (자켓팀)',
        device_id: DEVICE_ID_JACKET_TEAM,
        device_name: '자켓·패딩팀 스마트폰 (Jackets & Parkas Phone)',
        action: 'PRODUCTION_DELTA',
        item_id: jacket104B.id,
        item_code: jacket104B.code,
        item_name: jacket104B.name_ko,
        category_ko: '자켓',
        qty_delta: 1,
        summary: '[자켓] 104B 오리털패딩 +1 Bale 입력',
      },
      {
        id: 'audit-seed-002',
        timestamp: '2026-12-02T05:16:00Z',
        work_date: DEFAULT_WORK_DATE,
        actor_type: 'FIELD',
        actor_name: '김철수 반장',
        device_id: DEVICE_ID_MAIN_PRESS,
        device_name: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)',
        action: 'PRODUCTION_DELTA',
        item_id: wipAItem.id,
        item_code: wipAItem.code,
        item_name: wipAItem.name_ko,
        category_ko: '보루',
        qty_delta: 1,
        summary: '[보루] WIP-A A보루 +1 Bale 입력',
      },
      {
        id: 'audit-seed-001',
        timestamp: '2026-12-01T17:45:00Z',
        work_date: PREV_WORK_DATE,
        actor_type: 'OWNER',
        actor_name: '사장님 (Owner)',
        action: 'SHIPMENT_STATUS',
        qty_delta: -242,
        summary: '[출고완료 (Outbound)] 26.12.01 컨테이너 #2 (자카르타) 242 Bales 재고 차감 확정',
      },
    ],
    employees: createInitialSeedEmployees(),
    attendanceRecords: createInitialSeedAttendance(),
    leaveRecords: createInitialSeedLeaves(),
    calendarMemos: createInitialSeedCalendarMemos(),
    financeEntries: createInitialSeedFinanceEntries(),
    otzzangSnapshots: createInitialSeedOtzzangSnapshots(),
  };
}

/** 온누리엘디 무역 초기 샘플 직원·외국인 비자 데이터 (비자 D-Day 경고·연차 승인·급여 정산 시연용) */
export function createInitialSeedEmployees(): Employee[] {
  return [
    {
      id: 'emp-001',
      org_id: DEFAULT_ORG_ID,
      login_id: 'kim',
      password: '1234',
      name_ko: '김철수 반장',
      name_en: 'KIM CHULSOO',
      photo_data_url: null,
      nationality: '대한민국 (Korea)',
      is_foreigner: false,
      department: '압축기·총괄 (Press Main)',
      position: '생산 반장',
      hire_date: '2022-03-02',
      status: 'ACTIVE',
      phone: '010-4821-1904',
      emergency_contact: '010-9120-4411 (배우자)',
      address: '경기도 시흥시 공단대로 124, 302호',
      visa_type: 'NONE',
      pay_type: 'MONTHLY',
      base_pay_krw: 3600000,
      overtime_multiplier: 1.5,
      holiday_multiplier: 1.5,
      monthly_allowance_krw: 200000,
      monthly_deduction_krw: 340000,
      bank_name: 'KB국민은행',
      bank_account: '110-482-991024',
      bank_holder: '김철수',
      annual_leave_total: 16,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-12-02T00:00:00Z',
    },
    {
      id: 'emp-002',
      org_id: DEFAULT_ORG_ID,
      login_id: 'somchai',
      password: '1234',
      name_ko: '솜차이',
      name_en: 'SOMCHAI SUKSAWAT',
      photo_data_url: null,
      nationality: '태국 (Thailand)',
      is_foreigner: true,
      department: '바지팀 (Pants)',
      position: '선별·압축 작업자',
      hire_date: '2024-05-15',
      status: 'ACTIVE',
      phone: '010-7712-3048',
      emergency_contact: '+66-81-234-5678',
      address: '경기도 시흥시 정왕동 기숙사 201호',
      visa_type: 'E-9',
      arc_number: '940512-5123456',
      passport_number: 'AA8472910',
      visa_expiry_date: '2026-12-25',
      passport_expiry_date: '2028-04-10',
      contract_expiry_date: '2026-12-25',
      visa_note: '출입국사무소 체류기간 연장 서류 준비 필요 (D-20 임박)',
      pay_type: 'HOURLY',
      base_pay_krw: 10500,
      overtime_multiplier: 1.5,
      holiday_multiplier: 1.5,
      monthly_allowance_krw: 150000,
      monthly_deduction_krw: 250000,
      bank_name: '하나은행',
      bank_account: '356-9102-8841-21',
      bank_holder: 'SOMCHAI SUKSAWAT',
      annual_leave_total: 15,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-12-02T00:00:00Z',
    },
    {
      id: 'emp-003',
      org_id: DEFAULT_ORG_ID,
      login_id: 'min',
      password: '1234',
      name_ko: '민투',
      name_en: 'MIN THU AUNG',
      photo_data_url: null,
      nationality: '미얀마 (Myanmar)',
      is_foreigner: true,
      department: '자켓팀 (Jackets)',
      position: '선별 작업자',
      hire_date: '2025-02-10',
      status: 'ACTIVE',
      phone: '010-3109-8842',
      emergency_contact: '010-5592-1002',
      address: '경기도 시흥시 정왕동 기숙사 202호',
      visa_type: 'E-9',
      arc_number: '970821-5654321',
      passport_number: 'MD4910283',
      visa_expiry_date: '2027-01-22',
      passport_expiry_date: '2029-08-20',
      contract_expiry_date: '2027-02-09',
      visa_note: '2027년 1월 중순 갱신 접수 예정 (60일 주의)',
      pay_type: 'HOURLY',
      base_pay_krw: 10200,
      overtime_multiplier: 1.5,
      holiday_multiplier: 1.5,
      monthly_allowance_krw: 100000,
      monthly_deduction_krw: 250000,
      bank_name: '신한은행',
      bank_account: '110-332-774810',
      bank_holder: 'MIN THU AUNG',
      annual_leave_total: 15,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-12-02T00:00:00Z',
    },
    {
      id: 'emp-004',
      org_id: DEFAULT_ORG_ID,
      login_id: 'nguyen',
      password: '1234',
      name_ko: '응우옌 안',
      name_en: 'NGUYEN VAN AN',
      photo_data_url: null,
      nationality: '베트남 (Vietnam)',
      is_foreigner: true,
      department: '상의·소품 (Tops)',
      position: '지게차·상차 담당',
      hire_date: '2024-09-01',
      status: 'ACTIVE',
      phone: '010-8941-2257',
      emergency_contact: '010-4412-9091',
      address: '경기도 안산시 단원구 원곡로 45, 401호',
      visa_type: 'H-2',
      arc_number: '921103-5998877',
      passport_number: 'C9201845',
      visa_expiry_date: '2027-09-15',
      passport_expiry_date: '2030-11-01',
      contract_expiry_date: '2027-08-31',
      visa_note: '체류기간 여유 있음',
      pay_type: 'DAILY',
      base_pay_krw: 120000,
      overtime_multiplier: 1.5,
      holiday_multiplier: 1.5,
      monthly_allowance_krw: 100000,
      monthly_deduction_krw: 180000,
      bank_name: '우리은행',
      bank_account: '1002-841-992015',
      bank_holder: 'NGUYEN VAN AN',
      annual_leave_total: 15,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-12-02T00:00:00Z',
    },
  ];
}

export function createInitialSeedAttendance(): AttendanceRecord[] {
  return [
    {
      id: 'att-001',
      employee_id: 'emp-001',
      work_date: PREV_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '18:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 1,
      is_holiday_work: false,
      note: '컨테이너 #2 상차 연장 1h',
      updated_at: '2026-12-01T18:35:00Z',
    },
    {
      id: 'att-002',
      employee_id: 'emp-002',
      work_date: PREV_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '19:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 2,
      is_holiday_work: false,
      note: '바지팀 야근 2h',
      updated_at: '2026-12-01T19:35:00Z',
    },
    {
      id: 'att-003',
      employee_id: 'emp-003',
      work_date: PREV_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '17:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 0,
      is_holiday_work: false,
      updated_at: '2026-12-01T17:35:00Z',
    },
    {
      id: 'att-004',
      employee_id: 'emp-004',
      work_date: PREV_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '18:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 1,
      is_holiday_work: false,
      note: '지게차 상차 지원',
      updated_at: '2026-12-01T18:35:00Z',
    },
    {
      id: 'att-005',
      employee_id: 'emp-001',
      work_date: DEFAULT_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '17:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 0,
      is_holiday_work: false,
      updated_at: '2026-12-02T08:30:00Z',
    },
    {
      id: 'att-006',
      employee_id: 'emp-002',
      work_date: DEFAULT_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '18:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 1,
      is_holiday_work: false,
      updated_at: '2026-12-02T08:30:00Z',
    },
    {
      id: 'att-007',
      employee_id: 'emp-003',
      work_date: DEFAULT_WORK_DATE,
      status: 'PRESENT',
      check_in: '08:30',
      check_out: '17:30',
      break_minutes: 60,
      regular_hours: 8,
      overtime_hours: 0,
      is_holiday_work: false,
      updated_at: '2026-12-02T08:30:00Z',
    },
    {
      id: 'att-008',
      employee_id: 'emp-004',
      work_date: DEFAULT_WORK_DATE,
      status: 'ANNUAL_LEAVE',
      check_in: '',
      check_out: '',
      break_minutes: 0,
      regular_hours: 0,
      overtime_hours: 0,
      is_holiday_work: false,
      note: '승인 연차',
      updated_at: '2026-12-02T08:00:00Z',
    },
  ];
}

export function createInitialSeedLeaves(): LeaveRecord[] {
  return [
    {
      id: 'leave-001',
      employee_id: 'emp-004',
      leave_date: DEFAULT_WORK_DATE,
      leave_type: 'ANNUAL',
      days: 1,
      reason: '개인 사정 (Personal errand)',
      status: 'APPROVED',
      requested_by: 'STAFF_SELF',
      reviewed_by: '사장님 (Owner)',
      reviewed_at: '2026-12-01T14:00:00Z',
      created_at: '2026-12-01T10:15:00Z',
    },
    {
      id: 'leave-002',
      employee_id: 'emp-002',
      leave_date: '2026-12-10',
      leave_type: 'HALF_AM',
      days: 0.5,
      reason: '출입국사무소 비자 연장 방문 (Immigration office visit)',
      status: 'PENDING',
      requested_by: 'STAFF_SELF',
      reviewed_by: null,
      reviewed_at: null,
      created_at: '2026-12-02T04:30:00Z',
    },
  ];
}

export function createInitialSeedCalendarMemos(): CalendarStickyMemo[] {
  return [
    {
      id: 'memo-001',
      dateKey: DEFAULT_WORK_DATE,
      color: 'butter',
      sticker: 'truck',
      title: '컨테이너 #3 프놈펜 상차 준비',
      content: '40ft HQ 씰 번호 확인 및 바지/상의 베일 전량 검수 후 상차 대기',
      isPinned: true,
      isDone: false,
      isPrivate: false,
      authorName: '사장님 (Owner)',
      createdAt: '2026-12-02T00:10:00Z',
      updatedAt: '2026-12-02T00:10:00Z',
    },
    {
      id: 'memo-002',
      dateKey: '2026-12-10',
      color: 'coral',
      sticker: 'alert',
      title: '솜차이 E-9 비자 연장 서류 점검',
      content: '출입국사무소 예약 확인 및 표준근로계약서 사본 준비',
      isPinned: true,
      isDone: false,
      isPrivate: false,
      authorName: '사장님 (Owner)',
      createdAt: '2026-12-02T01:00:00Z',
      updatedAt: '2026-12-02T01:00:00Z',
    },
    {
      id: 'memo-003',
      dateKey: '2026-12-05',
      color: 'midnight',
      sticker: 'wallet',
      title: '월 급여 정산 & 바이어 송금 확인',
      content: '자카르타 바이어 잔금 USD 입금 확인 후 급여 이체 진행 (사장님 전용 메모)',
      isPinned: false,
      isDone: false,
      isPrivate: true,
      authorName: '사장님 (Owner)',
      createdAt: '2026-12-02T02:00:00Z',
      updatedAt: '2026-12-02T02:00:00Z',
    },
  ];
}

/** 온누리엘디 무역 초기 샘플 매출·고정비 수지전표 (실제 운용 시 자유롭게 수정·삭제 가능) */
export function createInitialSeedFinanceEntries(): FinanceEntry[] {
  return [
    {
      id: 'fin-seed-001',
      org_id: DEFAULT_ORG_ID,
      entry_date: '2026-12-01',
      month_key: '2026-12',
      kind: 'EXPENSE',
      category: 'FACTORY_RENT',
      title: '공장 · 창고 월 임대료 (샘플)',
      amount_krw: 4500000,
      is_recurring: true,
      counterparty: '임대인',
      memo: '매월 1일 고정비 (전월 복사 지원)',
      created_at: '2026-12-01T00:10:00Z',
      updated_at: '2026-12-01T00:10:00Z',
    },
    {
      id: 'fin-seed-002',
      org_id: DEFAULT_ORG_ID,
      entry_date: '2026-12-01',
      month_key: '2026-12',
      kind: 'EXPENSE',
      category: 'DORM_MEAL',
      title: '외국인 직원 기숙사 월세 · 관리비 (샘플)',
      amount_krw: 1200000,
      is_recurring: true,
      counterparty: '기숙사 관리',
      created_at: '2026-12-01T00:15:00Z',
      updated_at: '2026-12-01T00:15:00Z',
    },
    {
      id: 'fin-seed-003',
      org_id: DEFAULT_ORG_ID,
      entry_date: '2026-12-02',
      month_key: '2026-12',
      kind: 'EXPENSE',
      category: 'WASTE_DISPOSAL',
      title: '선별 폐기물(쓰레기) 반출 처리비 (샘플)',
      amount_krw: 680000,
      is_recurring: false,
      counterparty: '자원환경 처리업체',
      created_at: '2026-12-02T03:00:00Z',
      updated_at: '2026-12-02T03:00:00Z',
    },
    {
      id: 'fin-seed-004',
      org_id: DEFAULT_ORG_ID,
      entry_date: '2026-12-02',
      month_key: '2026-12',
      kind: 'INCOME',
      category: 'BYPRODUCT_SALES',
      title: '고철 · 냄비 · 헌책 부산물 매각 (샘플)',
      amount_krw: 1450000,
      is_recurring: false,
      counterparty: '고물상 정산',
      memo: '옷장정리 수거 부산물 국내 매각분',
      created_at: '2026-12-02T04:00:00Z',
      updated_at: '2026-12-02T04:00:00Z',
    },
  ];
}

/** 실제 옷장정리 연동 전에는 허위 매입 데이터를 넣지 않고 빈 배열로 초기화합니다. */
export function createInitialSeedOtzzangSnapshots(): OtzzangPurchaseSnapshot[] {
  return [];
}
