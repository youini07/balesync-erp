import { computeMonthlyPayrollForEmployee, type MonthlyPayrollRow } from './hr-calc';
import type {
  AttendanceRecord,
  BaleItem,
  DailyCategoryMetric,
  Employee,
  FinanceCategoryKey,
  FinanceEntry,
  FinanceEntryKind,
  OtzzangCategoryTotal,
  OtzzangDailyTotal,
  OtzzangPurchaseSnapshot,
  Shipment,
  ShipmentFinanceCost,
  StockLedgerEntry,
} from '@/types/balesync';

/**
 * 온누리엘디 무역 — 통합 매출 · 비용 · 손익(P&L) 자동 집계 엔진
 * - 컨테이너 수출 매출/비용 + 옷장정리 수거매입비 + 직원 급여 + 수동 수지전표를 단일 월간 손익으로 합산합니다.
 */

export const FINANCE_CATEGORY_META: Record<
  FinanceCategoryKey,
  { kind: FinanceEntryKind; ko: string; en: string; group: 'REVENUE' | 'PURCHASE' | 'EXPORT' | 'PAYROLL' | 'OPS' }
> = {
  DOMESTIC_SALES: {
    kind: 'INCOME',
    ko: '내수 · 매장 판매',
    en: 'Domestic Sales',
    group: 'REVENUE',
  },
  BYPRODUCT_SALES: {
    kind: 'INCOME',
    ko: '부산물 매각 (고철·책·전자)',
    en: 'Byproduct Sales',
    group: 'REVENUE',
  },
  OTHER_INCOME: {
    kind: 'INCOME',
    ko: '기타 매출 · 환차익',
    en: 'Other Income',
    group: 'REVENUE',
  },
  EXTERNAL_PURCHASE: {
    kind: 'EXPENSE',
    ko: '외부 사입 · 도매 매입',
    en: 'External Purchase',
    group: 'PURCHASE',
  },
  EXPORT_LOGISTICS: {
    kind: 'EXPENSE',
    ko: '수출 물류 · 부자재비',
    en: 'Export Logistics',
    group: 'EXPORT',
  },
  EXTRA_PAYROLL: {
    kind: 'EXPENSE',
    ko: '추가 인건비 (수거기사·4대보험)',
    en: 'Extra Payroll',
    group: 'PAYROLL',
  },
  FACTORY_RENT: {
    kind: 'EXPENSE',
    ko: '공장 · 창고 임대료',
    en: 'Factory Rent',
    group: 'OPS',
  },
  UTILITIES: {
    kind: 'EXPENSE',
    ko: '전기 · 수도 · 가스',
    en: 'Utilities',
    group: 'OPS',
  },
  WASTE_DISPOSAL: {
    kind: 'EXPENSE',
    ko: '폐기물 · 쓰레기 처리비',
    en: 'Waste Disposal',
    group: 'OPS',
  },
  VEHICLE_FUEL: {
    kind: 'EXPENSE',
    ko: '유류비 · 차량 유지비',
    en: 'Vehicle & Fuel',
    group: 'OPS',
  },
  DORM_MEAL: {
    kind: 'EXPENSE',
    ko: '직원 기숙사 · 식대',
    en: 'Dorm & Meals',
    group: 'OPS',
  },
  MARKETING_TAX: {
    kind: 'EXPENSE',
    ko: '광고 · 문자 · 세무기장',
    en: 'Marketing & Tax',
    group: 'OPS',
  },
  OTHER_EXPENSE: {
    kind: 'EXPENSE',
    ko: '기타 운영비',
    en: 'Other Expense',
    group: 'OPS',
  },
};

export const INCOME_CATEGORIES: FinanceCategoryKey[] = [
  'DOMESTIC_SALES',
  'BYPRODUCT_SALES',
  'OTHER_INCOME',
];

export const EXPENSE_CATEGORIES: FinanceCategoryKey[] = [
  'EXTERNAL_PURCHASE',
  'EXPORT_LOGISTICS',
  'EXTRA_PAYROLL',
  'FACTORY_RENT',
  'UTILITIES',
  'WASTE_DISPOSAL',
  'VEHICLE_FUEL',
  'DORM_MEAL',
  'MARKETING_TAX',
  'OTHER_EXPENSE',
];

export const DEFAULT_SHIPMENT_FINANCE_COST: ShipmentFinanceCost = {
  applied_fx_krw: null,
  ocean_freight_krw: 0,
  customs_fee_krw: 0,
  trucking_krw: 0,
  other_cost_krw: 0,
  payment_status: 'UNPAID',
  paid_amount_usd: null,
  note: '',
};

export interface EnrichedShipmentFinance {
  shipment: Shipment;
  totalBales: number;
  totalWeightKg: number;
  revenueUsd: number;
  appliedFxKrw: number;
  revenueKrw: number;
  cost: ShipmentFinanceCost;
  totalExportCostKrw: number;
  netExportKrw: number;
  pricePerKgKrw: number;
  isIncludedInPnl: boolean;
}

export interface MonthlyFinanceSummary {
  month: string; // YYYY-MM
  includePreparing: boolean;
  // 매출
  exportRevenueUsd: number;
  exportRevenueKrw: number;
  exportWeightKg: number;
  exportBales: number;
  includedShipmentCount: number;
  preparingShipmentCount: number;
  preparingRevenueKrw: number;
  otherRevenueKrw: number;
  totalRevenueKrw: number;
  // 비용 (4대 대분류)
  otzzangPurchaseKrw: number;
  otzzangWeightKg: number;
  otzzangTxCount: number;
  externalPurchaseKrw: number;
  totalPurchaseKrw: number;

  shipmentCostKrw: number;
  manualExportCostKrw: number;
  totalExportCostKrw: number;

  employeePayrollGrossKrw: number;
  employeePayrollNetKrw: number;
  hourlyPayrollKrw: number;
  monthlyPayrollKrw: number;
  extraPayrollKrw: number;
  totalPayrollKrw: number;

  opsExpenseKrw: number;
  totalExpenseKrw: number;

  // 순이익 및 핵심 단가/수율 지표
  netProfitKrw: number;
  marginPct: number;
  exportPricePerKgKrw: number;
  purchasePricePerKgKrw: number;
  spreadPerKgKrw: number;
  factoryProdWeightKg: number;
  factoryProdBales: number;
  factoryTrashWeightKg: number;

  // 상세 목록
  shipmentRows: EnrichedShipmentFinance[];
  payrollRows: MonthlyPayrollRow[];
  monthEntries: FinanceEntry[];
  monthOtzzangSnapshots: OtzzangPurchaseSnapshot[];
  opsByCategory: Array<{ category: FinanceCategoryKey; ko: string; amountKrw: number }>;
}

/** YYYY-MM 기준 이전 달 문자열을 반환합니다. */
export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  const baseYear = m ? Number(m[1]) : new Date().getFullYear();
  const baseMonthIdx = m ? Number(m[2]) - 1 : new Date().getMonth();
  const d = new Date(Date.UTC(baseYear, baseMonthIdx + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** YYYY-MM의 시작일과 말일을 반환합니다. */
export function getMonthDateRange(monthKey: string): {
  startDate: string;
  endDate: string;
} {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  const y = m ? Number(m[1]) : new Date().getFullYear();
  const mo = m ? Number(m[2]) : new Date().getMonth() + 1;
  const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const mm = String(mo).padStart(2, '0');
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}

/**
 * 선택한 월(YYYY-MM)의 통합 손익계산서(P&L)를 실시간으로 산출합니다.
 */
export function computeMonthlyFinanceSummary(params: {
  month: string;
  exchangeRateKrw: number;
  includePreparing?: boolean;
  items: BaleItem[];
  shipments: Shipment[];
  ledger: StockLedgerEntry[];
  categoryMetrics: DailyCategoryMetric[];
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  financeEntries: FinanceEntry[];
  otzzangSnapshots: OtzzangPurchaseSnapshot[];
}): MonthlyFinanceSummary {
  const {
    month,
    exchangeRateKrw,
    includePreparing = false,
    items,
    shipments,
    ledger,
    categoryMetrics,
    employees,
    attendanceRecords,
    financeEntries,
    otzzangSnapshots,
  } = params;

  const fallbackFx = exchangeRateKrw > 0 ? exchangeRateKrw : 1400;
  const itemById = new Map<string, BaleItem>();
  for (const it of items) itemById.set(it.id, it);

  // 1. 컨테이너 수출 매출 & 부대비용
  const monthShipments = shipments
    .filter((s) => (s.ship_date || '').startsWith(month))
    .sort((a, b) => b.ship_date.localeCompare(a.ship_date));

  let exportRevenueUsd = 0;
  let exportRevenueKrw = 0;
  let exportWeightKg = 0;
  let exportBales = 0;
  let shipmentCostKrw = 0;
  let includedShipmentCount = 0;
  let preparingShipmentCount = 0;
  let preparingRevenueKrw = 0;

  const shipmentRows: EnrichedShipmentFinance[] = monthShipments.map((s) => {
    let totalBales = 0;
    let totalWeightKg = 0;
    let revenueUsd = 0;
    for (const line of s.lines) {
      const it = itemById.get(line.item_id);
      totalBales += line.qty;
      totalWeightKg += line.qty * (it?.weight_kg ?? 0);
      revenueUsd += line.qty * line.applied_unit_price;
    }

    const cost: ShipmentFinanceCost = {
      ...DEFAULT_SHIPMENT_FINANCE_COST,
      ...(s.finance_cost ?? {}),
    };
    const appliedFxKrw =
      cost.applied_fx_krw && cost.applied_fx_krw > 0
        ? cost.applied_fx_krw
        : fallbackFx;
    const revenueKrw = Math.round(revenueUsd * appliedFxKrw);
    const totalExportCostKrw =
      Math.max(0, Math.round(cost.ocean_freight_krw || 0)) +
      Math.max(0, Math.round(cost.customs_fee_krw || 0)) +
      Math.max(0, Math.round(cost.trucking_krw || 0)) +
      Math.max(0, Math.round(cost.other_cost_krw || 0));

    const isConfirmed = s.status === 'OUTBOUND' || s.status === 'SHIPPED';
    const isIncludedInPnl = isConfirmed || includePreparing;

    if (s.status === 'PREPARING') {
      preparingShipmentCount += 1;
      preparingRevenueKrw += revenueKrw;
    }
    if (isIncludedInPnl) {
      includedShipmentCount += 1;
      exportRevenueUsd += revenueUsd;
      exportRevenueKrw += revenueKrw;
      exportWeightKg += totalWeightKg;
      exportBales += totalBales;
      shipmentCostKrw += totalExportCostKrw;
    }

    return {
      shipment: s,
      totalBales,
      totalWeightKg,
      revenueUsd: Number(revenueUsd.toFixed(2)),
      appliedFxKrw,
      revenueKrw,
      cost,
      totalExportCostKrw,
      netExportKrw: revenueKrw - totalExportCostKrw,
      pricePerKgKrw: totalWeightKg > 0 ? Math.round(revenueKrw / totalWeightKg) : 0,
      isIncludedInPnl,
    };
  });

  // 2. 옷장정리 수거매입 동기화 스냅샷 합산
  const monthOtzzangSnapshots = otzzangSnapshots
    .filter((snap) => snap.month_key === month)
    .sort((a, b) => b.synced_at.localeCompare(a.synced_at));

  let otzzangPurchaseKrw = 0;
  let otzzangWeightKg = 0;
  let otzzangTxCount = 0;
  for (const snap of monthOtzzangSnapshots) {
    otzzangPurchaseKrw += Math.max(0, Math.round(snap.total_payout_krw || 0));
    otzzangWeightKg += Math.max(0, Number(snap.total_weight_kg || 0));
    otzzangTxCount += Math.max(0, Math.round(snap.total_tx_count || 0));
  }
  otzzangWeightKg = Number(otzzangWeightKg.toFixed(1));

  // 3. 직원 급여 자동 합산 (/admin/employees 엔진 재사용)
  const payrollRows = employees
    .filter((e) => e.status !== 'RESIGNED')
    .map((emp) => computeMonthlyPayrollForEmployee(emp, attendanceRecords, month));

  let employeePayrollGrossKrw = 0;
  let employeePayrollNetKrw = 0;
  let hourlyPayrollKrw = 0;
  let monthlyPayrollKrw = 0;
  for (const r of payrollRows) {
    employeePayrollGrossKrw += r.grossPayKrw;
    employeePayrollNetKrw += r.netPayKrw;
    if (r.employee.pay_type === 'MONTHLY') monthlyPayrollKrw += r.grossPayKrw;
    else hourlyPayrollKrw += r.grossPayKrw;
  }

  // 4. 수동 수지전표 합산
  const monthEntries = financeEntries
    .filter((e) => (e.month_key || e.entry_date.slice(0, 7)) === month)
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date));

  let otherRevenueKrw = 0;
  let externalPurchaseKrw = 0;
  let manualExportCostKrw = 0;
  let extraPayrollKrw = 0;
  let opsExpenseKrw = 0;
  const opsCatMap = new Map<FinanceCategoryKey, number>();

  for (const e of monthEntries) {
    const amt = Math.max(0, Math.round(e.amount_krw || 0));
    if (e.kind === 'INCOME') {
      otherRevenueKrw += amt;
      continue;
    }
    const meta = FINANCE_CATEGORY_META[e.category];
    if (meta?.group === 'PURCHASE') {
      externalPurchaseKrw += amt;
    } else if (meta?.group === 'EXPORT') {
      manualExportCostKrw += amt;
    } else if (meta?.group === 'PAYROLL') {
      extraPayrollKrw += amt;
    } else {
      opsExpenseKrw += amt;
      opsCatMap.set(e.category, (opsCatMap.get(e.category) ?? 0) + amt);
    }
  }

  const opsByCategory = Array.from(opsCatMap.entries())
    .map(([category, amountKrw]) => ({
      category,
      ko: FINANCE_CATEGORY_META[category]?.ko ?? category,
      amountKrw,
    }))
    .sort((a, b) => b.amountKrw - a.amountKrw);

  // 5. 당월 공장 생산 중량 & 쓰레기 중량 (옷장정리 수거 kg 대비 수율 대조용)
  let factoryProdBales = 0;
  let factoryProdWeightKg = 0;
  for (const tx of ledger) {
    if (tx.tx_type !== 'PRODUCTION' || !tx.tx_date.startsWith(month)) continue;
    const it = itemById.get(tx.item_id);
    factoryProdBales += tx.qty_change;
    factoryProdWeightKg += tx.qty_change * (it?.weight_kg ?? 0);
  }
  const factoryTrashWeightKg = Number(
    categoryMetrics
      .filter((m) => m.work_date.startsWith(month))
      .reduce((sum, m) => sum + (m.trash_total_kg || 0), 0)
      .toFixed(1)
  );

  // 6. 최종 합계
  const totalRevenueKrw = exportRevenueKrw + otherRevenueKrw;
  const totalPurchaseKrw = otzzangPurchaseKrw + externalPurchaseKrw;
  const totalExportCostKrw = shipmentCostKrw + manualExportCostKrw;
  const totalPayrollKrw = employeePayrollGrossKrw + extraPayrollKrw;
  const totalExpenseKrw =
    totalPurchaseKrw + totalExportCostKrw + totalPayrollKrw + opsExpenseKrw;
  const netProfitKrw = totalRevenueKrw - totalExpenseKrw;
  const marginPct =
    totalRevenueKrw > 0
      ? Number(((netProfitKrw / totalRevenueKrw) * 100).toFixed(1))
      : 0;

  const exportPricePerKgKrw =
    exportWeightKg > 0 ? Math.round(exportRevenueKrw / exportWeightKg) : 0;
  const purchasePricePerKgKrw =
    otzzangWeightKg > 0 ? Math.round(otzzangPurchaseKrw / otzzangWeightKg) : 0;
  const spreadPerKgKrw =
    exportPricePerKgKrw > 0 && purchasePricePerKgKrw > 0
      ? exportPricePerKgKrw - purchasePricePerKgKrw
      : 0;

  return {
    month,
    includePreparing,
    exportRevenueUsd: Number(exportRevenueUsd.toFixed(2)),
    exportRevenueKrw,
    exportWeightKg,
    exportBales,
    includedShipmentCount,
    preparingShipmentCount,
    preparingRevenueKrw,
    otherRevenueKrw,
    totalRevenueKrw,
    otzzangPurchaseKrw,
    otzzangWeightKg,
    otzzangTxCount,
    externalPurchaseKrw,
    totalPurchaseKrw,
    shipmentCostKrw,
    manualExportCostKrw,
    totalExportCostKrw,
    employeePayrollGrossKrw,
    employeePayrollNetKrw,
    hourlyPayrollKrw,
    monthlyPayrollKrw,
    extraPayrollKrw,
    totalPayrollKrw,
    opsExpenseKrw,
    totalExpenseKrw,
    netProfitKrw,
    marginPct,
    exportPricePerKgKrw,
    purchasePricePerKgKrw,
    spreadPerKgKrw,
    factoryProdWeightKg: Math.round(factoryProdWeightKg),
    factoryProdBales,
    factoryTrashWeightKg,
    shipmentRows,
    payrollRows,
    monthEntries,
    monthOtzzangSnapshots,
    opsByCategory,
  };
}

/**
 * 금액을 간결한 한국어 만원/억원 단위로 포맷합니다 (차트 라벨용).
 */
export function formatCompactKrw(amountKrw: number): string {
  const sign = amountKrw < 0 ? '-' : '';
  const abs = Math.abs(amountKrw);
  if (abs >= 100_000_000) {
    return `${sign}${(abs / 100_000_000).toFixed(1)}억`;
  }
  if (abs >= 10_000) {
    return `${sign}${Math.round(abs / 10_000).toLocaleString('en-US')}만`;
  }
  return `${sign}${abs.toLocaleString('en-US')}`;
}

function parseLooseNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.-]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/**
 * '옷장정리'에서 출력한 [세무제출용_사입내역명세서_*.xlsx] 엑셀 파일을 읽어
 * OtzzangPurchaseSnapshot 객체로 변환합니다. (오프라인/백업 연동용)
 */
export async function parseOtzzangTaxPurchaseExcel(
  file: File,
  fallbackMonth: string
): Promise<Omit<OtzzangPurchaseSnapshot, 'id' | 'synced_at'>> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const sheetNames = wb.SheetNames;
  const coverSheetName =
    sheetNames.find((n) => n.includes('사입총괄') || n.includes('1_')) ??
    sheetNames[0];
  const dailySheetName = sheetNames.find(
    (n) => n.includes('일자별') || n.includes('4_')
  );

  if (!coverSheetName) {
    throw new Error('엑셀 파일에서 시트를 찾을 수 없습니다.');
  }

  const coverRows = XLSX.utils.sheet_to_json<unknown[]>(
    wb.Sheets[coverSheetName],
    { header: 1, defval: '' }
  );

  let partnerName = '옷장정리 (엑셀 가져오기)';
  let startDate = getMonthDateRange(fallbackMonth).startDate;
  let endDate = getMonthDateRange(fallbackMonth).endDate;
  let totalTxCount = 0;
  let totalWeightKg = 0;
  let totalUnitCount = 0;
  let totalPayoutKrw = 0;
  let evidencePhotoCount = 0;
  const categoryTotals: OtzzangCategoryTotal[] = [];

  for (let r = 0; r < coverRows.length; r++) {
    const row = coverRows[r] || [];
    const first = String(row[0] ?? '').trim();

    if (first === '사업장 상호' && row[1]) {
      partnerName = String(row[1]).trim();
    }
    if (first === '조회 대상 기간' && row[1]) {
      const m = /(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/.exec(
        String(row[1])
      );
      if (m) {
        startDate = m[1];
        endDate = m[2];
      }
    }
    if (first.includes('총 사입 완료 건수') && coverRows[r + 1]) {
      const vals = coverRows[r + 1];
      totalTxCount = Math.round(parseLooseNumber(vals[0]));
      totalWeightKg = Number(parseLooseNumber(vals[1]).toFixed(1));
      totalUnitCount = Math.round(parseLooseNumber(vals[2]));
      totalPayoutKrw = Math.round(parseLooseNumber(vals[3]));
      evidencePhotoCount = Math.round(parseLooseNumber(vals[4]));
    }
    if (first === '품목코드') {
      for (let k = r + 1; k < coverRows.length; k++) {
        const cr = coverRows[k] || [];
        const code = String(cr[0] ?? '').trim();
        if (!code || code === '합계' || code === '-') break;
        const label = String(cr[1] ?? code).trim();
        const unitRaw = String(cr[2] ?? 'kg').trim();
        const qty = parseLooseNumber(cr[4]);
        const subtotal = Math.round(parseLooseNumber(cr[6]));
        categoryTotals.push({
          category: code,
          category_label: label,
          unit_type: unitRaw.includes('대') ? 'UNIT' : 'KG',
          quantity: Number(qty.toFixed(1)),
          subtotal_krw: subtotal,
        });
      }
    }
  }

  const dailyTotals: OtzzangDailyTotal[] = [];
  if (dailySheetName) {
    const dailyRows = XLSX.utils.sheet_to_json<unknown[]>(
      wb.Sheets[dailySheetName],
      { header: 1, defval: '' }
    );
    for (const row of dailyRows) {
      const dateCell = String(row?.[0] ?? '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateCell)) {
        dailyTotals.push({
          date: dateCell,
          tx_count: Math.round(parseLooseNumber(row[1])),
          weight_kg: Number(parseLooseNumber(row[2]).toFixed(1)),
          payout_krw: Math.round(parseLooseNumber(row[4] ?? row[3])),
        });
      }
    }
  }

  // 총괄 시트에서 못 찾은 경우 일자별 시트에서 합산 폴백
  if (totalPayoutKrw === 0 && dailyTotals.length > 0) {
    totalTxCount = dailyTotals.reduce((s, d) => s + d.tx_count, 0);
    totalWeightKg = Number(
      dailyTotals.reduce((s, d) => s + d.weight_kg, 0).toFixed(1)
    );
    totalPayoutKrw = dailyTotals.reduce((s, d) => s + d.payout_krw, 0);
  }

  if (totalTxCount === 0 && totalPayoutKrw === 0 && totalWeightKg === 0) {
    throw new Error(
      '옷장정리 사입내역명세서(.xlsx) 형식의 데이터를 찾지 못했습니다. [1_사입총괄표] 또는 [4_일자별사입집계] 시트를 확인해 주세요.'
    );
  }

  const monthKey = /^\d{4}-\d{2}/.test(startDate)
    ? startDate.slice(0, 7)
    : fallbackMonth;

  return {
    month_key: monthKey,
    source: 'EXCEL_IMPORT',
    partner_id: `excel:${partnerName}`,
    partner_name: partnerName,
    start_date: startDate,
    end_date: endDate,
    total_tx_count: totalTxCount,
    total_weight_kg: totalWeightKg,
    total_unit_count: totalUnitCount,
    total_payout_krw: totalPayoutKrw,
    evidence_photo_count: evidencePhotoCount,
    category_totals: categoryTotals,
    daily_totals: dailyTotals,
    note: `엑셀 파일 업로드: ${file.name}`,
  };
}
