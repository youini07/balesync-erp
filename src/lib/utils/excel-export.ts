import type { WorkSheet } from 'xlsx';
import {
  CATEGORIES,
  CATEGORY_MAP,
  CLOSING_STATUS_META,
} from '@/constants/categories';
import type {
  CategoryKo,
  ComputedItemStock,
  CurrencyCode,
  DailyCategoryMetric,
  DailyClosing,
} from '@/types/balesync';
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
