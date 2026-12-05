import type { WorkSheet } from 'xlsx';
import {
  CATEGORIES,
  CATEGORY_MAP,
  CLOSING_STATUS_META,
} from '@/constants/categories';
import type {
  AuditLogEntry,
  BaleItem,
  CategoryKo,
  ComputedItemStock,
  CurrencyCode,
  DailyCategoryMetric,
  DailyClosing,
  Employee,
  PackingListMeta,
  Shipment,
} from '@/types/balesync';
import {
  getExpiryStatus,
  maskArcNumber,
  type MonthlyPayrollRow,
} from './hr-calc';
import {
  DEFAULT_EXCHANGE_RATE_KRW,
  formatCurrency,
  formatItemBilingual,
  toDisplayPrice,
} from '@/lib/utils/format';

/**
 * BaleSync ERP — 공장 실무 양식 호환 엑셀 다운로드 엔진 ('일일총계.xlsx' & '현재고현황.xlsx')
 *
 * [설계 의도]
 * - 현장 관리자가 기존 수기 엑셀('일일총계.xlsx')과 동일한 감각으로 출력·보관·세무/무역 공유를 할 수 있도록
 *   압축기 오차 대조표, 7대 파트별 쓰레기 다회차 계근 내역, 매장 반출, 금일 생산 상세 및 현재고 자산표를 생성합니다.
 * - 금액/중량 셀은 문자열이 아닌 숫자 타입 + 엑셀 표시 형식(z 포맷)으로 기록하여,
 *   다운로드 후 Excel에서 즉시 SUM/피벗 등 2차 수식 가공이 가능하도록 배려했습니다.
 */

export interface ExportDailyProductionExcelParams {
  workDate: string;
  closing: DailyClosing;
  categoryMetrics: DailyCategoryMetric[];
  computedStocks: ComputedItemStock[];
  currency?: CurrencyCode;
  exchangeRateKrw?: number;
  orgName?: string;
  /** 금일 생산량이 0인 품목까지 상세 시트에 모두 포함할지 여부 (기본: false, 단 당일 생산이 전무하면 전체 표시) */
  includeZeroProductionItems?: boolean;
}

export interface ExportInventoryExcelParams {
  workDate: string;
  computedStocks: ComputedItemStock[];
  currency?: CurrencyCode;
  exchangeRateKrw?: number;
  orgName?: string;
}

/**
 * 워크시트의 특정 열 인덱스 목록에 통화 또는 천단위 숫자 서식을 일괄 부여합니다.
 */
function applyColumnNumberFormat(
  XLSX: typeof import('xlsx'),
  worksheet: WorkSheet,
  startRowIndex: number,
  colIndices: number[],
  numFmt: string
): void {
  const ref = worksheet['!ref'];
  if (!ref) return;

  const range = XLSX.utils.decode_range(ref);
  for (let row = startRowIndex; row <= range.e.r; row += 1) {
    for (const col of colIndices) {
      const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
      const cell = worksheet[cellAddress];
      if (cell && typeof cell.v === 'number') {
        cell.z = numFmt;
      }
    }
  }
}

/**
 * 1. 일일 생산 총계 엑셀 다운로드 (`BaleSync_일일총계_${workDate}.xlsx`)
 * - 시트 1: `일일총계 (Daily Summary)` — 작업일자, 압축기 실제 총수량, 정품/보루 전산 합계, 오차, 7대 파트별 요약표
 * - 시트 2: `금일생산상세 (Today Items)` — 금일 생산 품목별 중량·단가·예상생산액 명세
 */
export async function exportDailyProductionExcel({
  workDate,
  closing,
  categoryMetrics,
  computedStocks,
  currency = 'USD',
  exchangeRateKrw = DEFAULT_EXCHANGE_RATE_KRW,
  orgName = '온누리엘디 무역 (Onnuri LD Trading)',
  includeZeroProductionItems = false,
}: ExportDailyProductionExcelParams): Promise<void> {
  // 초기 번들 경량화(~105kB 절감)를 위해 실제 엑셀 다운로드 클릭 시점에만 동적 로드
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const currencyNumFmt = currency === 'KRW' ? '₩#,##0' : '$#,##0.##';
  const intNumFmt = '#,##0';

  // 카테고리별 금일 생산 집계 맵 구성
  const metricByCat = new Map<CategoryKo, DailyCategoryMetric>();
  for (const metric of categoryMetrics) {
    metricByCat.set(metric.category_ko, metric);
  }

  let regularBales = 0;
  let wiperBales = 0;
  let totalProdWeightKg = 0;
  let totalTrashKg = 0;
  let totalShopOutQty = 0;
  let totalEstProdValueUsd = 0;

  const categorySummaryRows = CATEGORIES.map((cat) => {
    const catStocks = computedStocks.filter(
      (entry) => entry.item.category_ko === cat.ko
    );

    const catTodayBales = catStocks.reduce(
      (sum, entry) => sum + entry.todayProdQty,
      0
    );
    const catTodayWeightKg = catStocks.reduce(
      (sum, entry) => sum + entry.todayProdQty * entry.item.weight_kg,
      0
    );
    const catTodayValueUsd = catStocks.reduce(
      (sum, entry) => sum + entry.todayProdQty * entry.item.unit_price,
      0
    );

    if (cat.isWiper) {
      wiperBales += catTodayBales;
    } else {
      regularBales += catTodayBales;
    }

    const metric = metricByCat.get(cat.ko);
    const weighings = metric?.trash_weights_json ?? [];
    const trashTotal =
      metric?.trash_total_kg ??
      weighings.reduce((acc, w) => acc + w, 0);
    const shopOut = metric?.shop_out_qty ?? 0;

    totalProdWeightKg += catTodayWeightKg;
    totalTrashKg += trashTotal;
    totalShopOutQty += shopOut;
    totalEstProdValueUsd += catTodayValueUsd;

    const weighingHistoryText =
      weighings.length > 0
        ? weighings
            .map((kg, idx) => `${idx + 1}회: ${kg}kg`)
            .join(' / ')
        : '-';

    return [
      cat.label,
      cat.isWiper ? '보루 (Wiping Rags)' : '정품 (Regular)',
      catTodayBales,
      catTodayWeightKg,
      weighingHistoryText,
      Number(trashTotal.toFixed(1)),
      shopOut,
      toDisplayPrice(catTodayValueUsd, currency, exchangeRateKrw),
    ];
  });

  const systemTotalBales = regularBales + wiperBales;
  const mismatchDiff = systemTotalBales - closing.press_total_bales;
  const mismatchStatusLabel =
    mismatchDiff === 0
      ? '0 Bales — 정상 일치 (Matched)'
      : `오차 ${mismatchDiff > 0 ? `+${mismatchDiff}` : mismatchDiff} Bales (Mismatch: 전산 ${systemTotalBales} vs 압축기 ${closing.press_total_bales})`;

  // -------------------------------------------------------------------------
  // 시트 1: 일일총계 (Daily Summary)
  // -------------------------------------------------------------------------
  const summarySheetAoA: (string | number)[][] = [
    [`BaleSync ERP — 일일 생산 총계 및 압축기 검증표 (Daily Production Summary)`],
    [],
    ['업체명 (Organization)', orgName, '작업일자 (Work Date)', workDate],
    [
      '마감상태 (Closing Status)',
      CLOSING_STATUS_META[closing.status]?.label ?? closing.status,
      '표시통화 (Currency)',
      currency === 'KRW'
        ? `KRW (₩, 환율 ${exchangeRateKrw.toLocaleString('en-US')}원/$)`
        : 'USD ($)',
    ],
    [],
    ['[압축기 수량 대조 검증 (Press Count Verification)]'],
    [
      '압축기 실제 총수량 (Press Count)',
      closing.press_total_bales,
      '전산 총 합계 (System Total)',
      systemTotalBales,
    ],
    [
      '전산 정품 합계 (Regular Bales)',
      regularBales,
      '전산 보루 합계 (Wiping Rags Bales)',
      wiperBales,
    ],
    [
      '압축기 오차 판정 (Mismatch Check)',
      mismatchStatusLabel,
      '예상 총 생산액 (Est. Prod. Value)',
      formatCurrency(totalEstProdValueUsd, currency, exchangeRateKrw),
    ],
    ['마감 메모 (Closing Memo)', closing.memo || '-', '', ''],
    [],
    ['[7대 파트별 생산 · 쓰레기 계근 · 매장 반출 요약 (Category Daily Breakdown)]'],
    [
      '카테고리 (Category)',
      '구분 (Type)',
      '금일생산 베일 (Today Bales)',
      '생산중량 kg (Prod. Weight kg)',
      '쓰레기 계근 회차내역 (Trash Weighings)',
      '쓰레기 총합 kg (Trash Total kg)',
      '매장반출 수량 (Shop Out Qty)',
      '예상생산액 (Est. Value)',
    ],
    ...categorySummaryRows,
    [
      '합계 (Grand Total)',
      '-',
      systemTotalBales,
      totalProdWeightKg,
      `총 ${categoryMetrics.reduce((acc, m) => acc + m.trash_weights_json.length, 0)}회 계근`,
      Number(totalTrashKg.toFixed(1)),
      totalShopOutQty,
      toDisplayPrice(totalEstProdValueUsd, currency, exchangeRateKrw),
    ],
  ];

  const summarySheet = XLSX.utils.aoa_to_sheet(summarySheetAoA);
  summarySheet['!cols'] = [
    { wch: 28 },
    { wch: 22 },
    { wch: 24 },
    { wch: 24 },
    { wch: 42 },
    { wch: 22 },
    { wch: 22 },
    { wch: 22 },
  ];

  applyColumnNumberFormat(XLSX, summarySheet, 13, [2, 3, 5, 6], intNumFmt);
  applyColumnNumberFormat(XLSX, summarySheet, 13, [7], currencyNumFmt);

  XLSX.utils.book_append_sheet(
    workbook,
    summarySheet,
    '일일총계 (Daily Summary)'
  );

  // -------------------------------------------------------------------------
  // 시트 2: 금일생산상세 (Today Items)
  // -------------------------------------------------------------------------
  const activeProdItems = computedStocks.filter((entry) => entry.todayProdQty > 0);
  const targetDetailItems =
    includeZeroProductionItems || activeProdItems.length === 0
      ? computedStocks
      : activeProdItems;

  const detailHeader = [
    '카테고리 (Category)',
    '품목코드 (Code)',
    '품목명 (Item Name)',
    '기준중량 (Weight kg)',
    '금일생산 (Today Prod.)',
    '생산중량 (Prod. kg)',
    '베일 단가 (Unit Price)',
    '예상생산액 (Est. Value)',
  ];

  let detailTotalBales = 0;
  let detailTotalWeightKg = 0;
  let detailTotalValueUsd = 0;

  const detailDataRows = targetDetailItems.map(({ item, todayProdQty }) => {
    const prodWeightKg = todayProdQty * item.weight_kg;
    const estProdValueUsd = todayProdQty * item.unit_price;

    detailTotalBales += todayProdQty;
    detailTotalWeightKg += prodWeightKg;
    detailTotalValueUsd += estProdValueUsd;

    return [
      CATEGORY_MAP[item.category_ko]?.label ?? `${item.category_ko} (${item.category_en})`,
      item.code,
      formatItemBilingual(item),
      item.weight_kg,
      todayProdQty,
      prodWeightKg,
      toDisplayPrice(item.unit_price, currency, exchangeRateKrw),
      toDisplayPrice(estProdValueUsd, currency, exchangeRateKrw),
    ];
  });

  const detailTotalRow = [
    '합계 (Grand Total)',
    '-',
    `총 ${targetDetailItems.length}개 품목`,
    '-',
    detailTotalBales,
    detailTotalWeightKg,
    '-',
    toDisplayPrice(detailTotalValueUsd, currency, exchangeRateKrw),
  ];

  const detailSheet = XLSX.utils.aoa_to_sheet([
    detailHeader,
    ...detailDataRows,
    detailTotalRow,
  ]);

  detailSheet['!cols'] = [
    { wch: 27 },
    { wch: 15 },
    { wch: 36 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
  ];

  applyColumnNumberFormat(XLSX, detailSheet, 1, [3, 4, 5], intNumFmt);
  applyColumnNumberFormat(XLSX, detailSheet, 1, [6, 7], currencyNumFmt);

  XLSX.utils.book_append_sheet(
    workbook,
    detailSheet,
    '금일생산상세 (Today Items)'
  );

  XLSX.writeFile(workbook, `BaleSync_일일총계_${workDate}.xlsx`);
}

/**
 * 2. 현재고 및 창고 자산 현황 엑셀 다운로드 (`BaleSync_현재고현황_${workDate}.xlsx`)
 * - 단일 진실 공급원(stock_ledger) 합산 기준 현재고 수량, 중량(kg), 평가 자산액을 출력합니다.
 */
export async function exportInventoryExcel({
  workDate,
  computedStocks,
  currency = 'USD',
  exchangeRateKrw = DEFAULT_EXCHANGE_RATE_KRW,
}: ExportInventoryExcelParams): Promise<void> {
  // 초기 번들 경량화를 위해 실제 다운로드 시점에만 동적 로드
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const currencyNumFmt = currency === 'KRW' ? '₩#,##0' : '$#,##0.##';
  const intNumFmt = '#,##0';

  // 명세서 표준 10개 한영 병기 컬럼 헤더
  const headerRow = [
    '카테고리 (Category)',
    '품목코드 (Code)',
    '품목명 (Item Name)',
    '기준중량 (Weight kg)',
    '베일 단가 (Unit Price)',
    '금일생산 (Today Prod.)',
    '현재고 (Current Stock)',
    '총중량 (Total kg)',
    '예상금액 (Est. Value)',
    '비고 (Note)',
  ];

  let grandTodayProd = 0;
  let grandCurrentStock = 0;
  let grandTotalWeightKg = 0;
  let grandEstValueUsd = 0;

  const dataRows = computedStocks.map(
    ({ item, todayProdQty, currentStockQty, totalWeightKg, estValueUsd }) => {
      grandTodayProd += todayProdQty;
      grandCurrentStock += currentStockQty;
      grandTotalWeightKg += totalWeightKg;
      grandEstValueUsd += estValueUsd;

      return [
        CATEGORY_MAP[item.category_ko]?.label ??
          `${item.category_ko} (${item.category_en})`,
        item.code,
        formatItemBilingual(item),
        item.weight_kg,
        toDisplayPrice(item.unit_price, currency, exchangeRateKrw),
        todayProdQty,
        currentStockQty,
        totalWeightKg,
        toDisplayPrice(estValueUsd, currency, exchangeRateKrw),
        item.note || '',
      ];
    }
  );

  const totalRow = [
    '합계 (Grand Total)',
    '-',
    `총 ${computedStocks.length}개 품목 (기준일: ${workDate})`,
    '-',
    '-',
    grandTodayProd,
    grandCurrentStock,
    grandTotalWeightKg,
    toDisplayPrice(grandEstValueUsd, currency, exchangeRateKrw),
    currency === 'KRW' ? `환율 ${exchangeRateKrw.toLocaleString('en-US')}원/$ 적용` : 'USD 기준',
  ];

  const inventorySheet = XLSX.utils.aoa_to_sheet([
    headerRow,
    ...dataRows,
    totalRow,
  ]);

  inventorySheet['!cols'] = [
    { wch: 27 }, // 카테고리 (Category)
    { wch: 15 }, // 품목코드 (Code)
    { wch: 36 }, // 품목명 (Item Name)
    { wch: 20 }, // 기준중량 (Weight kg)
    { wch: 20 }, // 베일 단가 (Unit Price)
    { wch: 20 }, // 금일생산 (Today Prod.)
    { wch: 20 }, // 현재고 (Current Stock)
    { wch: 20 }, // 총중량 (Total kg)
    { wch: 22 }, // 예상금액 (Est. Value)
    { wch: 26 }, // 비고 (Note)
  ];

  applyColumnNumberFormat(XLSX, inventorySheet, 1, [3, 5, 6, 7], intNumFmt);
  applyColumnNumberFormat(XLSX, inventorySheet, 1, [4, 8], currencyNumFmt);

  XLSX.utils.book_append_sheet(
    workbook,
    inventorySheet,
    '현재고현황 (Current Inventory)'
  );

  XLSX.writeFile(workbook, `BaleSync_현재고현황_${workDate}.xlsx`);
}

export interface ExportAuditLogsExcelParams {
  logs: AuditLogEntry[];
  orgName?: string;
  dateLabel?: string;
}

/**
 * 3. 작업자/기기별 초단위 감사 로그 엑셀 다운로드
 */
export async function exportAuditLogsExcel({
  logs,
  orgName = '온누리엘디 무역 (Onnuri LD Trading)',
  dateLabel = 'ALL',
}: ExportAuditLogsExcelParams): Promise<void> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();

  const formatTs = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const rows: (string | number)[][] = [
    ['온누리엘디 무역 · BaleSync ERP 작업자별 초단위 입력 로그 (Worker Audit Logs)'],
    ['업체명 (Organization)', orgName, '조회범위 (Scope)', dateLabel, '총 건수', logs.length],
    [],
    [
      '입력 일시 (YYYY-MM-DD HH:mm:ss)',
      '기준일 (Work Date)',
      '구분 (Actor Role)',
      '작업자명 (Worker)',
      '사용 기기 (Device)',
      '행위 유형 (Action)',
      '품목코드 (Code)',
      '품목명 (Item)',
      '수량 변동 (Bales)',
      '중량 (kg)',
      '상세 내역 (Summary)',
      '메모 (Note)',
    ],
    ...logs.map((l) => [
      formatTs(l.timestamp),
      l.work_date,
      l.actor_type === 'FIELD'
        ? '현장 작업자 (Field)'
        : l.actor_type === 'STAFF'
          ? '사무직원 (Staff)'
          : '사장님 (Owner)',
      l.actor_name,
      l.device_name ?? '사무실 PC',
      l.action,
      l.item_code ?? '',
      l.item_name ?? '',
      l.qty_delta ?? '',
      l.weight_kg ?? '',
      l.summary,
      l.note ?? '',
    ]),
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 22 },
    { wch: 13 },
    { wch: 18 },
    { wch: 18 },
    { wch: 28 },
    { wch: 18 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 44 },
    { wch: 26 },
  ];

  XLSX.utils.book_append_sheet(workbook, sheet, '작업로그 (Audit Logs)');
  XLSX.writeFile(workbook, `BaleSync_작업로그_${dateLabel}.xlsx`);
}

export interface ExportKitaPackingListExcelParams {
  shipment: Shipment;
  meta: PackingListMeta;
  sellerName: string;
  sellerAddress: string;
  itemById: Map<string, BaleItem>;
}

/**
 * 4. KITA(한국무역협회) 공식 표준 18개 항목 영문 PACKING LIST 엑셀 다운로드
 */
export async function exportKitaPackingListExcel({
  shipment,
  meta,
  sellerName,
  sellerAddress,
  itemById,
}: ExportKitaPackingListExcelParams): Promise<void> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();

  let totalBales = 0;
  let totalNetKg = 0;
  let totalGrossKg = 0;

  const lineRows: (string | number)[][] = shipment.lines.map((line, idx) => {
    const item = itemById.get(line.item_id);
    const unitWeight = item?.weight_kg ?? 0;
    const netKg = Number((line.qty * unitWeight).toFixed(2));
    const grossKg = Number(
      (netKg + line.qty * Math.max(0, Number(meta.tare_per_bale_kg) || 0)).toFixed(2)
    );
    totalBales += line.qty;
    totalNetKg += netKg;
    totalGrossKg += grossKg;

    const desc = item
      ? `${item.name_en} (${item.code}, ${unitWeight}kg/Bale)`
      : line.item_id;

    return [
      idx === 0 ? meta.shipping_marks : '',
      `${line.qty} Bales`,
      desc,
      netKg,
      grossKg,
      idx === 0 ? meta.measurement_cbm : '',
    ];
  });

  const rows: (string | number)[][] = [
    ['PACKING LIST'],
    [],
    ['① Seller', '', '', '⑧ Invoice No. and date', '', ''],
    [
      `${sellerName}\n${sellerAddress}`,
      '',
      '',
      `${meta.invoice_no}   ${meta.invoice_date}`,
      '',
      '',
    ],
    ['② Consignee (or For account & risk of Messrs.)', '', '', '⑨ Buyer (if other than consignee)', '', ''],
    [
      `${meta.consignee_name}\n${meta.consignee_address}`,
      '',
      '',
      `${shipment.buyer_name || meta.consignee_name}\n${meta.buyer_address || meta.consignee_address}`,
      '',
      '',
    ],
    ['③ Notify Party', '', '', '⑩ Other references', '', ''],
    [meta.notify_party || 'Same as above.', '', '', meta.other_references, '', ''],
    ['④ Departure date', meta.departure_date, '', 'Container No.', shipment.container_no || '-', ''],
    ['⑤ Vessel/flight', meta.vessel_flight || '-', '⑥ From', meta.port_of_loading, '⑦ To', meta.final_destination],
    [],
    [
      '⑪ Shipping Marks',
      '⑫ No. & kind of packages',
      '⑬ Goods description',
      '⑭ Quantity / Net Weight (kg)',
      '⑮ Gross Weight (kg)',
      '⑰ Measurement',
    ],
    ...lineRows,
    [
      'TOTAL',
      `${totalBales.toLocaleString('en-US')} Bales`,
      `${shipment.lines.length} Items (Used Clothing Bales)`,
      Number(totalNetKg.toFixed(2)),
      Number(totalGrossKg.toFixed(2)),
      meta.measurement_cbm,
    ],
    ['////////////////////////////////////////////////////////////////////////////////////////////////////'],
    [],
    ['', '', '', 'Signed by (⑱)', meta.signed_by || sellerName, ''],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 2 } },
    { s: { r: 2, c: 3 }, e: { r: 2, c: 5 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 2 } },
    { s: { r: 3, c: 3 }, e: { r: 3, c: 5 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 2 } },
    { s: { r: 4, c: 3 }, e: { r: 4, c: 5 } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: 2 } },
    { s: { r: 5, c: 3 }, e: { r: 5, c: 5 } },
    { s: { r: 6, c: 0 }, e: { r: 6, c: 2 } },
    { s: { r: 6, c: 3 }, e: { r: 6, c: 5 } },
    { s: { r: 7, c: 0 }, e: { r: 7, c: 2 } },
    { s: { r: 7, c: 3 }, e: { r: 7, c: 5 } },
  ];
  sheet['!cols'] = [
    { wch: 24 },
    { wch: 20 },
    { wch: 38 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
  ];

  XLSX.utils.book_append_sheet(workbook, sheet, 'PACKING LIST');
  const safeInv = (meta.invoice_no || shipment.ship_date).replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(workbook, `PACKING_LIST_${safeInv}.xlsx`);
}

/**
 * 5. 직원 명부 및 외국인 비자 만료 현황 엑셀 다운로드
 */
export async function exportEmployeesVisaExcel({
  employees,
  orgName = '온누리엘디 무역 (Onnuri LD Trading)',
  refDate,
  includeSensitive = false,
}: {
  employees: Employee[];
  orgName?: string;
  refDate: string;
  includeSensitive?: boolean;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();

  const rows: (string | number)[][] = [
    ['온누리엘디 무역 · 직원 및 외국인 비자 관리 현황표 (Employee & Visa Master)'],
    ['업체명', orgName, '기준일', refDate, '인원', employees.length],
    [],
    [
      '한글명',
      '영문 여권명',
      '국적',
      '담당파트',
      '직책',
      '재직상태',
      '입사일',
      '휴대폰',
      '거주지 주소',
      '비자종류',
      '외국인등록번호',
      '여권번호',
      '비자 만료일',
      '만료 D-Day',
      '여권 만료일',
      '근로계약 만료일',
      '비자 메모',
    ],
    ...employees.map((e) => {
      const visa = getExpiryStatus(e.visa_expiry_date, refDate);
      return [
        e.name_ko,
        e.name_en,
        e.nationality,
        e.department,
        e.position,
        e.status,
        e.hire_date,
        e.phone,
        e.address,
        e.is_foreigner ? e.visa_type : '내국인',
        e.is_foreigner
          ? includeSensitive
            ? e.arc_number ?? ''
            : maskArcNumber(e.arc_number)
          : '',
        e.is_foreigner ? e.passport_number ?? '' : '',
        e.visa_expiry_date ?? '',
        e.is_foreigner ? visa.badgeText : '-',
        e.passport_expiry_date ?? '',
        e.contract_expiry_date ?? '',
        e.visa_note ?? '',
      ];
    }),
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 16 },
    { wch: 30 },
    { wch: 10 },
    { wch: 18 },
    { wch: 14 },
    { wch: 13 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 28 },
  ];

  XLSX.utils.book_append_sheet(workbook, sheet, '직원비자현황');
  XLSX.writeFile(workbook, `BaleSync_직원비자현황_${refDate}.xlsx`);
}

/**
 * 6. 월별 급여 자동 정산 대장 (은행명·계좌번호·예금주 포함) 엑셀 다운로드
 */
export async function exportMonthlyPayrollExcel({
  month,
  orgName = '온누리엘디 무역 (Onnuri LD Trading)',
  rows,
}: {
  month: string;
  orgName?: string;
  rows: MonthlyPayrollRow[];
}): Promise<void> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();

  const totalGross = rows.reduce((s, r) => s + r.grossPayKrw, 0);
  const totalDed = rows.reduce((s, r) => s + r.deductionKrw, 0);
  const totalNet = rows.reduce((s, r) => s + r.netPayKrw, 0);

  const data: (string | number)[][] = [
    [`온누리엘디 무역 · ${month} 월별 급여 정산 대장 (Monthly Payroll)`],
    ['업체명', orgName, '정산월', month, '대상인원', rows.length],
    [],
    [
      '직원명',
      '영문명',
      '급여형태',
      '기준단가(₩)',
      '출근일',
      '유급연차',
      '정규(h)',
      '연장(h)',
      '휴일(h)',
      '기본급(₩)',
      '주휴수당(₩)',
      '연장수당(₩)',
      '휴일수당(₩)',
      '고정수당(₩)',
      '공제액(₩)',
      '실지급액(₩)',
      '은행명',
      '계좌번호',
      '예금주',
    ],
    ...rows.map((r) => [
      r.employee.name_ko,
      r.employee.name_en,
      r.employee.pay_type === 'HOURLY'
        ? '시급제 (Hourly)'
        : r.employee.pay_type === 'MONTHLY'
          ? '월급제 (Monthly)'
          : '일당제 (Daily)',
      r.employee.base_pay_krw,
      r.workDays,
      r.paidLeaveDays,
      r.regularHours,
      r.overtimeHours,
      r.holidayHours,
      r.basePayKrw,
      r.weeklyHolidayPayKrw,
      r.overtimePayKrw,
      r.holidayPayKrw,
      r.allowanceKrw,
      r.deductionKrw,
      r.netPayKrw,
      r.employee.bank_name ?? '',
      r.employee.bank_account ?? '',
      r.employee.bank_holder || r.employee.name_ko,
    ]),
    [
      '합계 (TOTAL)',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      rows.reduce((s, r) => s + r.basePayKrw, 0),
      rows.reduce((s, r) => s + r.weeklyHolidayPayKrw, 0),
      rows.reduce((s, r) => s + r.overtimePayKrw, 0),
      rows.reduce((s, r) => s + r.holidayPayKrw, 0),
      rows.reduce((s, r) => s + r.allowanceKrw, 0),
      totalDed,
      totalNet,
      `총지급 ₩${totalGross.toLocaleString('en-US')}`,
      '',
      '',
    ],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(data);
  sheet['!cols'] = [
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 13 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 15 },
    { wch: 14 },
    { wch: 20 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(workbook, sheet, `${month} 급여대장`);
  XLSX.writeFile(workbook, `온누리엘디_급여대장_${month}.xlsx`);
}

/**
 * 7. 월간 통합 손익계산서 (P&L) 5시트 엑셀 출력
 * - 1_손익요약표 / 2_수출매출비용 / 3_옷장정리수거매입 / 4_직원급여요약 / 5_수지전표원장
 */
export async function exportMonthlyFinanceExcel({
  orgName = '온누리엘디 무역 (Onnuri LD Trading)',
  summary,
}: {
  orgName?: string;
  summary: import('./finance-calc').MonthlyFinanceSummary;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const { FINANCE_CATEGORY_META } = await import('./finance-calc');
  const wb = XLSX.utils.book_new();

  // 시트 1: 손익 요약표
  const summarySheet = XLSX.utils.aoa_to_sheet([
    [`${orgName} · ${summary.month} 월간 통합 손익계산서 (P&L)`],
    [
      '정산 월',
      summary.month,
      '예정분 포함',
      summary.includePreparing ? '포함 (PREPARING 포함)' : '확정 선적만',
    ],
    [],
    ['구분', '항목명', '금액 (KRW)', '비고'],
    [
      '매출 (+)',
      '컨테이너 수출 매출',
      summary.exportRevenueKrw,
      `${summary.includedShipmentCount}건 / $${summary.exportRevenueUsd.toLocaleString('en-US')} / ${summary.exportWeightKg.toLocaleString('en-US')}kg`,
    ],
    ['매출 (+)', '내수 · 부산물 기타 매출', summary.otherRevenueKrw, '수동 수지전표 합산'],
    ['소계', '총 매출 (Total Revenue)', summary.totalRevenueKrw, ''],
    [],
    [
      '비용 (−)',
      '옷장정리 수거 매입비',
      summary.otzzangPurchaseKrw,
      `${summary.otzzangTxCount}건 / ${summary.otzzangWeightKg.toLocaleString('en-US')}kg`,
    ],
    ['비용 (−)', '외부 사입 · 도매 매입비', summary.externalPurchaseKrw, ''],
    [
      '비용 (−)',
      '수출 물류 · 통관 비용',
      summary.totalExportCostKrw,
      `컨테이너 ₩${summary.shipmentCostKrw.toLocaleString('en-US')} + 전표 ₩${summary.manualExportCostKrw.toLocaleString('en-US')}`,
    ],
    [
      '비용 (−)',
      '직원 급여 · 인건비',
      summary.totalPayrollKrw,
      `직원 ${summary.payrollRows.length}명 총지급 ₩${summary.employeePayrollGrossKrw.toLocaleString('en-US')} + 추가 ₩${summary.extraPayrollKrw.toLocaleString('en-US')}`,
    ],
    ['비용 (−)', '공장 고정비 · 운영비', summary.opsExpenseKrw, '임대료·전기·폐기물 등'],
    ['소계', '총 비용 (Total Expenses)', summary.totalExpenseKrw, ''],
    [],
    [
      '최종',
      '월 순이익 (Net Profit)',
      summary.netProfitKrw,
      `영업이익률 ${summary.marginPct}%`,
    ],
    ['지표', 'kg당 평균 수출단가', summary.exportPricePerKgKrw, '₩/kg'],
    ['지표', 'kg당 옷장정리 매입단가', summary.purchasePricePerKgKrw, '₩/kg'],
    ['지표', 'kg당 마진 스프레드', summary.spreadPerKgKrw, '₩/kg'],
  ]);
  summarySheet['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 18 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, '1_손익요약표');

  // 시트 2: 컨테이너 수출 매출·비용
  const shipSheet = XLSX.utils.aoa_to_sheet([
    [
      '출고일',
      '컨테이너명',
      '바이어',
      '상태',
      '손익포함',
      '베일수',
      '중량(kg)',
      '수출액(USD)',
      '적용환율',
      '원화매출(₩)',
      '해상운임(₩)',
      '통관비(₩)',
      '내륙운송(₩)',
      '기타비용(₩)',
      '총비용(₩)',
      '순수출액(₩)',
      '입금상태',
    ],
    ...summary.shipmentRows.map((r) => [
      r.shipment.ship_date,
      r.shipment.title,
      r.shipment.buyer_name,
      r.shipment.status,
      r.isIncludedInPnl ? '포함' : '제외',
      r.totalBales,
      r.totalWeightKg,
      r.revenueUsd,
      r.appliedFxKrw,
      r.revenueKrw,
      r.cost.ocean_freight_krw,
      r.cost.customs_fee_krw,
      r.cost.trucking_krw,
      r.cost.other_cost_krw,
      r.totalExportCostKrw,
      r.netExportKrw,
      r.cost.payment_status,
    ]),
  ]);
  XLSX.utils.book_append_sheet(wb, shipSheet, '2_수출매출비용');

  // 시트 3: 옷장정리 수거매입 내역
  const otzRows: (string | number)[][] = [
    ['지점명', '기간', '연동방식', '완료건수', '수거중량(kg)', '총매입지급액(₩)', '동기화시각'],
    ...summary.monthOtzzangSnapshots.map((s) => [
      s.partner_name,
      `${s.start_date} ~ ${s.end_date}`,
      s.source,
      s.total_tx_count,
      s.total_weight_kg,
      s.total_payout_krw,
      s.synced_at,
    ]),
    [],
    ['지점명', '품목분류', '단위', '수량', '매입소계(₩)'],
    ...summary.monthOtzzangSnapshots.flatMap((s) =>
      s.category_totals.map((c) => [
        s.partner_name,
        c.category_label,
        c.unit_type,
        c.quantity,
        c.subtotal_krw,
      ])
    ),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(otzRows),
    '3_옷장정리수거매입'
  );

  // 시트 4: 직원 급여 요약
  const paySheet = XLSX.utils.aoa_to_sheet([
    ['직원명', '급여방식', '기준액(₩)', '총지급액(Gross)', '공제액(₩)', '실지급액(Net)'],
    ...summary.payrollRows.map((p) => [
      p.employee.name_ko,
      p.employee.pay_type,
      p.employee.base_pay_krw,
      p.grossPayKrw,
      p.deductionKrw,
      p.netPayKrw,
    ]),
  ]);
  XLSX.utils.book_append_sheet(wb, paySheet, '4_직원급여요약');

  // 시트 5: 수동 수지전표 원장
  const ledgerSheet = XLSX.utils.aoa_to_sheet([
    ['거래일', '구분', '계정과목', '적요', '거래처', '고정비여부', '금액(₩)', '메모'],
    ...summary.monthEntries.map((e) => [
      e.entry_date,
      e.kind === 'INCOME' ? '수입' : '지출',
      FINANCE_CATEGORY_META[e.category]?.ko ?? e.category,
      e.title,
      e.counterparty ?? '',
      e.is_recurring ? '고정' : '',
      e.amount_krw,
      e.memo ?? '',
    ]),
  ]);
  XLSX.utils.book_append_sheet(wb, ledgerSheet, '5_수지전표원장');

  XLSX.writeFile(wb, `온누리엘디_월간손익계산서_${summary.month}.xlsx`);
}
