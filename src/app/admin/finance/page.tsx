'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Link2,
  Lock,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  LucianDownloadButton,
  LucianPillTabs,
  LucianProfitWaterfall,
  LucianSpringSwitch,
  type LucianPillTabItem,
} from '@/components/lucian';
import { FinanceLedgerTab } from '@/components/admin/finance/FinanceLedgerTab';
import { OtzzangSyncPanel } from '@/components/admin/finance/OtzzangSyncPanel';
import { ShipmentCostTab } from '@/components/admin/finance/ShipmentCostTab';
import { useBaleSync } from '@/lib/store/balesync-store';
import {
  computeMonthlyFinanceSummary,
  formatCompactKrw,
  shiftMonthKey,
} from '@/lib/utils/finance-calc';

type FinanceTab = 'overview' | 'otzzang' | 'shipments' | 'ledger';

/**
 * 2. 매출 · 손익 관리 (/admin/finance · 대표 OWNER 전용)
 * - 수출 매출 + 기타 매출 − (옷장정리 수거매입비 + 컨테이너 수출비용 + 직원 시급/월급 + 공장 고정비) = 월 순이익
 * - Lucian #158 손익 폭포 차트 + 옷장정리(api.ot-zzang.com) 실시간 읽기전용 연동 + 5시트 엑셀 출력
 */
export default function AdminFinancePage() {
  const {
    state,
    adminRole,
    selectedDate,
    exchangeRateKrw,
    upsertFinanceEntry,
    deleteFinanceEntry,
    copyRecurringExpensesFromPrevMonth,
    updateShipmentFinanceCost,
    saveOtzzangSnapshot,
    deleteOtzzangSnapshot,
  } = useBaleSync();

  const isOwner = adminRole === 'OWNER';
  const [month, setMonth] = useState(() => selectedDate.slice(0, 7));
  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');
  const [includePreparing, setIncludePreparing] = useState(false);

  const summary = useMemo(
    () =>
      computeMonthlyFinanceSummary({
        month,
        exchangeRateKrw,
        includePreparing,
        items: state.items,
        shipments: state.shipments,
        ledger: state.ledger,
        categoryMetrics: state.categoryMetrics,
        employees: state.employees ?? [],
        attendanceRecords: state.attendanceRecords ?? [],
        financeEntries: state.financeEntries ?? [],
        otzzangSnapshots: state.otzzangSnapshots ?? [],
      }),
    [
      exchangeRateKrw,
      includePreparing,
      month,
      state.attendanceRecords,
      state.categoryMetrics,
      state.employees,
      state.financeEntries,
      state.items,
      state.ledger,
      state.otzzangSnapshots,
      state.shipments,
    ]
  );

  // 최근 6개월 추이 비교 (선택 월 포함 과거 6개월)
  const sixMonthTrend = useMemo(() => {
    const keys: string[] = [];
    for (let i = -5; i <= 0; i++) {
      keys.push(shiftMonthKey(month, i));
    }
    const items = keys.map((mk) => {
      const s = computeMonthlyFinanceSummary({
        month: mk,
        exchangeRateKrw,
        includePreparing,
        items: state.items,
        shipments: state.shipments,
        ledger: state.ledger,
        categoryMetrics: state.categoryMetrics,
        employees: state.employees ?? [],
        attendanceRecords: state.attendanceRecords ?? [],
        financeEntries: state.financeEntries ?? [],
        otzzangSnapshots: state.otzzangSnapshots ?? [],
      });
      return {
        month: mk,
        label: mk.slice(2).replace('-', '.'),
        rev: s.totalRevenueKrw,
        exp: s.totalExpenseKrw,
        net: s.netProfitKrw,
      };
    });
    const maxVal = Math.max(
      1,
      ...items.map((x) => Math.max(x.rev, x.exp))
    );
    return { items, maxVal };
  }, [
    exchangeRateKrw,
    includePreparing,
    month,
    state.attendanceRecords,
    state.categoryMetrics,
    state.employees,
    state.financeEntries,
    state.items,
    state.ledger,
    state.otzzangSnapshots,
    state.shipments,
  ]);

  const tabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'overview', label: '손익 요약 (Overview)' },
      {
        id: 'otzzang',
        label: '옷장정리 수거매입 (Otzzang)',
        count: summary.monthOtzzangSnapshots.length,
        accentColor:
          summary.monthOtzzangSnapshots.length > 0 ? '#10B981' : '#F59E0B',
      },
      {
        id: 'shipments',
        label: '수출 매출·비용 (Export)',
        count: summary.shipmentRows.length,
      },
      {
        id: 'ledger',
        label: '급여·고정비·전표 (Ledger)',
        count: summary.monthEntries.length,
      },
    ],
    [
      summary.monthEntries.length,
      summary.monthOtzzangSnapshots.length,
      summary.shipmentRows.length,
    ]
  );

  if (!isOwner) {
    return (
      <div className="lx-card p-12 text-center space-y-2.5 max-w-lg mx-auto mt-10">
        <Lock
          className="w-8 h-8 mx-auto"
          style={{ color: 'var(--ux-ink-3)' }}
        />
        <h2 className="text-base font-bold">
          매출 · 손익 관리는 대표(Owner) 전용 메뉴입니다.
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-3)' }}>
          수출 매출, 옷장정리 수거매입비, 직원 급여 및 순이익 정보 보호를 위해 대표 계정으로 로그인한 경우에만 열람·연동·엑셀 출력이 가능합니다.
        </p>
      </div>
    );
  }

  const handleExportExcel = async () => {
    const { exportMonthlyFinanceExcel } = await import(
      '@/lib/utils/excel-export'
    );
    await exportMonthlyFinanceExcel({
      orgName: state.organization.name,
      summary,
    });
  };

  const ownerPin = state.organization.security_pin?.trim() || '1234';
  const isProfit = summary.netProfitKrw >= 0;

  return (
    <div className="space-y-4">
      {/* 1. 최상단 정산 월 선택 + 예정분 포함 토글 + 엑셀 출력 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center rounded-[8px] border overflow-hidden h-9"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line-2)',
            }}
          >
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonthKey(m, -1))}
              className="w-8 h-full flex items-center justify-center hover:opacity-75 cursor-pointer"
              aria-label="이전 달"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
              aria-label="손익 정산 월"
              className="bg-transparent text-xs font-mono font-bold px-1.5 focus:outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonthKey(m, 1))}
              className="w-8 h-full flex items-center justify-center hover:opacity-75 cursor-pointer"
              aria-label="다음 달"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div
            className="inline-flex items-center gap-2 h-9 px-3 rounded-[8px] border text-xs"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line)',
            }}
          >
            <LucianSpringSwitch
              checked={includePreparing}
              onChange={setIncludePreparing}
              label="출고준비 예정 포함"
            />
            {summary.preparingShipmentCount > 0 && !includePreparing && (
              <span
                className="text-[10.5px] font-mono hidden sm:inline"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                (대기 {summary.preparingShipmentCount}건 ·{' '}
                {formatCompactKrw(summary.preparingRevenueKrw)})
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {summary.monthOtzzangSnapshots.length === 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('otzzang')}
              className="lx-btn-ghost h-9 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" style={{ color: 'var(--ux-warn)' }} />
              <span>옷장정리 매입 연동</span>
            </button>
          )}
          <LucianDownloadButton
            label="월간 손익계산서 (.xlsx)"
            doneLabel="저장 완료"
            onDownload={handleExportExcel}
          />
        </div>
      </div>

      {/* 2. 4대 핵심 KPI 스트립 */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 tabular-nums">
        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            총 매출 (Total Revenue)
          </div>
          <div
            className="text-xl font-extrabold font-mono mt-1"
            style={{ color: 'var(--ux-mint)' }}
          >
            ₩{summary.totalRevenueKrw.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] mt-1.5 space-x-2" style={{ color: 'var(--ux-ink-3)' }}>
            <span>
              수출 {summary.includedShipmentCount}건 ($
              {summary.exportRevenueUsd.toLocaleString('en-US')})
            </span>
            {summary.otherRevenueKrw > 0 && (
              <span>· 기타 ₩{formatCompactKrw(summary.otherRevenueKrw)}</span>
            )}
          </div>
        </div>

        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            총 비용 (Total Expenses)
          </div>
          <div
            className="text-xl font-extrabold font-mono mt-1"
            style={{ color: 'var(--ux-danger)' }}
          >
            ₩{summary.totalExpenseKrw.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] mt-1.5 truncate" style={{ color: 'var(--ux-ink-3)' }}>
            매입 {formatCompactKrw(summary.totalPurchaseKrw)} · 수출비{' '}
            {formatCompactKrw(summary.totalExportCostKrw)} · 급여{' '}
            {formatCompactKrw(summary.totalPayrollKrw)} · 운영{' '}
            {formatCompactKrw(summary.opsExpenseKrw)}
          </div>
        </div>

        <div className="lx-card p-4">
          <div className="flex items-center justify-between text-[11px] font-medium">
            <span style={{ color: 'var(--ux-ink-3)' }}>월 순이익 (Net Profit)</span>
            <span
              className="inline-flex items-center gap-0.5 font-mono font-bold"
              style={{ color: isProfit ? 'var(--ux-accent)' : 'var(--ux-danger)' }}
            >
              {isProfit ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {summary.marginPct}%
            </span>
          </div>
          <div
            className="text-xl font-extrabold font-mono mt-1"
            style={{ color: isProfit ? 'var(--ux-accent)' : 'var(--ux-danger)' }}
          >
            {summary.netProfitKrw < 0 ? '-' : ''}₩
            {Math.abs(summary.netProfitKrw).toLocaleString('en-US')}
          </div>
          <div className="text-[11px] mt-1.5" style={{ color: 'var(--ux-ink-3)' }}>
            총 매출 − 총 비용 (영업이익률 {summary.marginPct}%)
          </div>
        </div>

        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            kg당 수출 · 매입 마진 (Spread)
          </div>
          <div className="text-xl font-extrabold font-mono mt-1">
            {summary.spreadPerKgKrw !== 0
              ? `${summary.spreadPerKgKrw > 0 ? '+' : ''}₩${summary.spreadPerKgKrw.toLocaleString('en-US')}/kg`
              : summary.exportPricePerKgKrw > 0
                ? `₩${summary.exportPricePerKgKrw.toLocaleString('en-US')}/kg`
                : '—'}
          </div>
          <div className="text-[11px] mt-1.5" style={{ color: 'var(--ux-ink-3)' }}>
            수출{' '}
            {summary.exportPricePerKgKrw > 0
              ? `₩${summary.exportPricePerKgKrw.toLocaleString('en-US')}`
              : '—'}{' '}
            / 매입{' '}
            {summary.purchasePricePerKgKrw > 0
              ? `₩${summary.purchasePricePerKgKrw.toLocaleString('en-US')}`
              : '미연동'}
          </div>
        </div>
      </section>

      {/* 3. 탭 네비게이션 */}
      <div className="lx-card p-3 flex flex-wrap items-center justify-between gap-2">
        <LucianPillTabs
          tabs={tabs}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as FinanceTab)}
          ariaLabel="매출 손익 관리 탭"
        />
      </div>

      {/* 4-A. 탭 1: 손익 요약 (Lucian #158 폭포 차트 + 손익표 + 6개월 추이) */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Lucian #158 증감을 잇는 손익 다리 */}
            <section className="xl:col-span-7 lx-card p-5">
              <LucianProfitWaterfall
                monthLabel={month}
                exportRevenueKrw={summary.exportRevenueKrw}
                otherRevenueKrw={summary.otherRevenueKrw}
                purchaseCostKrw={summary.totalPurchaseKrw}
                exportCostKrw={summary.totalExportCostKrw}
                payrollCostKrw={summary.totalPayrollKrw}
                opsCostKrw={summary.opsExpenseKrw}
              />
            </section>

            {/* 요약 손익계산서 (Income Statement) */}
            <section className="xl:col-span-5 lx-card p-5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-xs font-bold">
                    {month} 요약 손익계산서 (Income Statement)
                  </h3>
                  <span className="text-[10.5px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                    기준 ₩ (KRW)
                  </span>
                </div>

                <div className="divide-y text-xs tabular-nums" style={{ borderColor: 'var(--ux-line)' }}>
                  <div className="py-2 flex items-center justify-between">
                    <span>
                      컨테이너 수출 매출{' '}
                      <span className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                        ({summary.includedShipmentCount}건)
                      </span>
                    </span>
                    <span className="font-mono font-semibold" style={{ color: 'var(--ux-mint)' }}>
                      +₩{summary.exportRevenueKrw.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span>내수 · 부산물 기타 매출</span>
                    <span className="font-mono font-semibold" style={{ color: 'var(--ux-mint)' }}>
                      +₩{summary.otherRevenueKrw.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveTab('otzzang')}
                      className="text-left hover:underline cursor-pointer"
                    >
                      옷장정리 수거 매입비{' '}
                      <span className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                        ({summary.otzzangWeightKg.toLocaleString('en-US')}kg)
                      </span>
                    </button>
                    <span className="font-mono font-semibold" style={{ color: 'var(--ux-danger)' }}>
                      -₩{summary.otzzangPurchaseKrw.toLocaleString('en-US')}
                    </span>
                  </div>
                  {summary.externalPurchaseKrw > 0 && (
                    <div className="py-2 flex items-center justify-between">
                      <span>외부 사입 · 도매 매입비</span>
                      <span className="font-mono font-semibold" style={{ color: 'var(--ux-danger)' }}>
                        -₩{summary.externalPurchaseKrw.toLocaleString('en-US')}
                      </span>
                    </div>
                  )}
                  <div className="py-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveTab('shipments')}
                      className="text-left hover:underline cursor-pointer"
                    >
                      수출 물류 · 통관 비용
                    </button>
                    <span className="font-mono font-semibold" style={{ color: 'var(--ux-danger)' }}>
                      -₩{summary.totalExportCostKrw.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveTab('ledger')}
                      className="text-left hover:underline cursor-pointer"
                    >
                      직원 급여 · 인건비{' '}
                      <span className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                        ({summary.payrollRows.length}명)
                      </span>
                    </button>
                    <span className="font-mono font-semibold" style={{ color: 'var(--ux-danger)' }}>
                      -₩{summary.totalPayrollKrw.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveTab('ledger')}
                      className="text-left hover:underline cursor-pointer"
                    >
                      공장 고정비 · 운영비
                    </button>
                    <span className="font-mono font-semibold" style={{ color: 'var(--ux-danger)' }}>
                      -₩{summary.opsExpenseKrw.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="pt-3 mt-2 border-t flex items-baseline justify-between tabular-nums"
                style={{ borderColor: 'var(--ux-line-2)' }}
              >
                <span className="text-xs font-bold">월 순이익 (Net Profit)</span>
                <span
                  className="text-lg font-extrabold font-mono"
                  style={{ color: isProfit ? 'var(--ux-accent)' : 'var(--ux-danger)' }}
                >
                  {summary.netProfitKrw < 0 ? '-' : ''}₩
                  {Math.abs(summary.netProfitKrw).toLocaleString('en-US')}
                </span>
              </div>
            </section>
          </div>

          {/* 최근 6개월 매출 vs 비용 추이 */}
          <section className="lx-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold">
                최근 6개월 매출 · 비용 추이 (6-Month Trend)
              </h3>
              <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--ux-mint)' }} />
                  매출
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--ux-danger)' }} />
                  비용
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-36 pt-4 border-b tabular-nums" style={{ borderColor: 'var(--ux-line)' }}>
              {sixMonthTrend.items.map((item) => {
                const revH = Math.max(
                  item.rev > 0 ? 6 : 2,
                  Math.round((item.rev / sixMonthTrend.maxVal) * 100)
                );
                const expH = Math.max(
                  item.exp > 0 ? 6 : 2,
                  Math.round((item.exp / sixMonthTrend.maxVal) * 100)
                );
                const isSelected = item.month === month;
                return (
                  <button
                    key={item.month}
                    type="button"
                    onClick={() => setMonth(item.month)}
                    className="h-full flex flex-col justify-end items-center gap-1.5 pb-1 cursor-pointer group"
                    title={`${item.month} · 매출 ₩${item.rev.toLocaleString('en-US')} / 비용 ₩${item.exp.toLocaleString('en-US')} / 순이익 ₩${item.net.toLocaleString('en-US')}`}
                  >
                    <div className="w-full flex items-end justify-center gap-1 flex-1">
                      <div
                        className="w-3 sm:w-5 rounded-t transition-all"
                        style={{
                          height: `${revH}%`,
                          background: 'var(--ux-mint)',
                          opacity: isSelected ? 1 : 0.55,
                        }}
                      />
                      <div
                        className="w-3 sm:w-5 rounded-t transition-all"
                        style={{
                          height: `${expH}%`,
                          background: 'var(--ux-danger)',
                          opacity: isSelected ? 1 : 0.55,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-6 gap-2 sm:gap-4 text-center text-[11px] font-mono tabular-nums">
              {sixMonthTrend.items.map((item) => {
                const isSelected = item.month === month;
                return (
                  <button
                    key={item.month}
                    type="button"
                    onClick={() => setMonth(item.month)}
                    className="cursor-pointer"
                  >
                    <div
                      className={isSelected ? 'font-bold' : 'font-medium'}
                      style={{ color: isSelected ? 'var(--ux-accent)' : 'var(--ux-ink-2)' }}
                    >
                      {item.label}
                    </div>
                    <div
                      className="text-[10px]"
                      style={{
                        color:
                          item.net > 0
                            ? 'var(--ux-mint)'
                            : item.net < 0
                              ? 'var(--ux-danger)'
                              : 'var(--ux-ink-3)',
                      }}
                    >
                      {item.net === 0 ? '—' : formatCompactKrw(item.net)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 4-B. 탭 2: 옷장정리 실시간 연동 & 엑셀 가져오기 */}
      {activeTab === 'otzzang' && (
        <OtzzangSyncPanel
          month={month}
          ownerPin={ownerPin}
          snapshots={summary.monthOtzzangSnapshots}
          factoryProdWeightKg={summary.factoryProdWeightKg}
          factoryProdBales={summary.factoryProdBales}
          factoryTrashWeightKg={summary.factoryTrashWeightKg}
          onSaveSnapshot={(snap) => saveOtzzangSnapshot(snap)}
          onDeleteSnapshot={(id) => deleteOtzzangSnapshot(id)}
        />
      )}

      {/* 4-C. 탭 3: 컨테이너별 수출 매출 · 부대비용 */}
      {activeTab === 'shipments' && (
        <ShipmentCostTab
          month={month}
          rows={summary.shipmentRows}
          defaultFxKrw={exchangeRateKrw}
          onSaveCost={(shipmentId, cost) =>
            updateShipmentFinanceCost(shipmentId, cost)
          }
        />
      )}

      {/* 4-D. 탭 4: 급여 자동연동 · 고정비 · 수지전표 */}
      {activeTab === 'ledger' && (
        <FinanceLedgerTab
          month={month}
          defaultDate={selectedDate}
          summary={summary}
          onAddEntry={(entry) => upsertFinanceEntry(entry)}
          onDeleteEntry={(id) => deleteFinanceEntry(id)}
          onCopyPrevRecurring={(m) => copyRecurringExpensesFromPrevMonth(m)}
        />
      )}
    </div>
  );
}
