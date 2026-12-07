import { computeMonthlyPayrollForEmployee, type MonthlyPayrollRow } from './hr-calc';
import type {
  AttendanceRecord,
  BaleItem,
  DailyCategoryMetric,
  Employee,
  FinanceCategoryKey,
  FinanceEntry,
  FinanceEntryKind,
  Shipment,
  ShipmentFinanceCost,
  StockLedgerEntry,
} from '@/types/balesync';

/**
 * 온누리엘디 무역 — 통합 매출 · 비용 · 손익(P&L) 자동 집계 엔진
 * - 컨테이너 수출 매출/비용 + 원물·수거 매입비 + 직원 급여 + 수동 수지전표를 단일 월간 손익으로 합산합니다.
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
    ko: '원물 · 수거 매입',
    en: 'Raw Material Purchase',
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

  // 순이익 및 핵심 단가/생산 지표
  netProfitKrw: number;
  marginPct: number;
  exportPricePerKgKrw: number;
  factoryProdWeightKg: number;
  factoryProdBales: number;
  factoryTrashWeightKg: number;

  // 상세 목록
  shipmentRows: EnrichedShipmentFinance[];
  payrollRows: MonthlyPayrollRow[];
  monthEntries: FinanceEntry[];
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

  // 2. 직원 급여 자동 합산 (/admin/employees 엔진 재사용)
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

  // 3. 수동 수지전표 합산 (온누리 자체 원물·수거 매입 포함)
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

  // 4. 당월 공장 생산 중량 & 쓰레기 중량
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

  // 5. 최종 합계 (온누리LD무역 단독 손익 — 외부 연동 미포함)
  const totalRevenueKrw = exportRevenueKrw + otherRevenueKrw;
  const totalPurchaseKrw = externalPurchaseKrw;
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
    factoryProdWeightKg: Math.round(factoryProdWeightKg),
    factoryProdBales,
    factoryTrashWeightKg,
    shipmentRows,
    payrollRows,
    monthEntries,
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
