'use client';

import React, {
  startTransition,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
} from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '@/constants/categories';
import {
  LucianDownloadButton,
  LucianPillTabs,
  LucianProportionBar,
  LucianRollingKpi,
  LucianSpringSwitch,
  type LucianPillTabItem,
  type LucianProportionSegment,
} from '@/components/lucian';
import { QuickAdjustModal } from '@/components/admin/inventory/QuickAdjustModal';
import { useBaleSync } from '@/lib/store/balesync-store';
import { matchesItemQuery } from '@/lib/utils/choseong';
import { exportInventoryExcel } from '@/lib/utils/excel-export';
import { formatCurrency } from '@/lib/utils/format';
import type { AssignedCategory, ComputedItemStock, CurrencyCode } from '@/types/balesync';

const InventoryRow = React.memo(function InventoryRow({
  row,
  currency,
  exchangeRateKrw,
  onOpenAdjust,
}: {
  row: ComputedItemStock;
  currency: CurrencyCode;
  exchangeRateKrw: number;
  onOpenAdjust: (row: ComputedItemStock) => void;
}) {
  const cat = CATEGORY_MAP[row.item.category_ko];
  return (
    <tr className="lx-table-row">
      <td className="py-2.5 px-3.5">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: cat?.accentHex ?? '#64748B' }}
          />
          <span className="font-mono font-bold">{row.item.code}</span>
        </div>
      </td>
      <td className="py-2.5 px-3">
        <span className="font-medium">{row.item.name_ko}</span>
        <span className="text-[11px] ml-1.5" style={{ color: 'var(--ux-ink-3)' }}>
          ({row.item.name_en})
        </span>
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        {row.item.weight_kg} kg
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        {formatCurrency(row.item.unit_price, currency, exchangeRateKrw)}
      </td>
      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
        {row.todayProdQty > 0 ? (
          <span className="font-bold" style={{ color: 'var(--ux-mint)' }}>
            +{row.todayProdQty}
          </span>
        ) : (
          <span style={{ color: 'var(--ux-ink-3)' }}>0</span>
        )}
      </td>
      <td className="py-2.5 px-3 text-right font-mono font-extrabold tabular-nums">
        {row.currentStockQty.toLocaleString('en-US')}
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        {row.totalWeightKg.toLocaleString('en-US')} kg
      </td>
      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
        {formatCurrency(row.estValueUsd, currency, exchangeRateKrw)}
      </td>
      <td className="py-2.5 px-3.5 text-right">
        <button
          type="button"
          onClick={() => onOpenAdjust(row)}
          className="lx-btn-ghost inline-flex items-center gap-1 h-7 px-2.5 text-[11px] cursor-pointer"
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>보정</span>
        </button>
      </td>
    </tr>
  );
});

/**
 * 2. 현재고 및 자산 현황 (/admin/inventory)
 * - Lucian #098 롤링 KPI + #472 카테고리 비중 바 + #039 슬라이딩 알약 탭 + #004 진행률 엑셀 다운로드
 */
export default function AdminInventoryPage() {
  const {
    state,
    selectedDate,
    currency,
    exchangeRateKrw,
    selectedComputedStocks,
    quickAdjustStock,
  } = useBaleSync();

  const [activeCategory, setActiveCategory] = useState<AssignedCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [inStockOnly, setInStockOnly] = useState(true);
  const [adjustTarget, setAdjustTarget] = useState<ComputedItemStock | null>(null);

  const kpis = useMemo(() => {
    let totalBales = 0;
    let totalWeightKg = 0;
    let totalValueUsd = 0;
    let inStockCount = 0;
    const byCatBales: Record<string, number> = {};
    CATEGORIES.forEach((c) => {
      byCatBales[c.ko] = 0;
    });

    for (const row of selectedComputedStocks) {
      totalBales += row.currentStockQty;
      totalWeightKg += row.totalWeightKg;
      totalValueUsd += row.estValueUsd;
      if (row.currentStockQty > 0) inStockCount += 1;
      byCatBales[row.item.category_ko] =
        (byCatBales[row.item.category_ko] ?? 0) + Math.max(0, row.currentStockQty);
    }

    return {
      totalBales,
      totalWeightKg,
      totalTon: (totalWeightKg / 1000).toFixed(2),
      totalValueUsd,
      inStockCount,
      byCatBales,
    };
  }, [selectedComputedStocks]);

  const proportionSegments = useMemo<LucianProportionSegment[]>(
    () =>
      CATEGORIES.map((cat) => ({
        key: cat.ko,
        label: cat.compactLabel,
        value: kpis.byCatBales[cat.ko] ?? 0,
        subLabel: `${(kpis.byCatBales[cat.ko] ?? 0).toLocaleString('en-US')} Bales`,
        color: cat.accentHex,
      })),
    [kpis.byCatBales]
  );

  const categoryTabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'ALL', label: '전체 (All)', count: kpis.totalBales },
      ...CATEGORIES.map((cat) => ({
        id: cat.ko,
        label: cat.compactLabel,
        count: kpis.byCatBales[cat.ko] ?? 0,
        accentColor: cat.accentHex,
      })),
    ],
    [kpis.byCatBales, kpis.totalBales]
  );

  const filteredRows = useMemo(() => {
    return selectedComputedStocks.filter((row) => {
      if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) {
        return false;
      }
      if (inStockOnly && row.currentStockQty <= 0) return false;
      if (deferredQuery.trim() && !matchesItemQuery(row.item, deferredQuery)) {
        return false;
      }
      return true;
    });
  }, [activeCategory, deferredQuery, inStockOnly, selectedComputedStocks]);

  const handleExport = useCallback(async () => {
    await exportInventoryExcel({
      workDate: selectedDate,
      computedStocks: filteredRows,
      currency,
      exchangeRateKrw,
      orgName: state.organization.name,
    });
  }, [currency, exchangeRateKrw, filteredRows, selectedDate, state.organization.name]);

  return (
    <div className="space-y-4">
      {/* 상단 3열 Lucian #098 롤링 KPI */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <LucianRollingKpi
          label="총 보유 베일 (Total Bales)"
          value={`${kpis.totalBales.toLocaleString('en-US')} Bales`}
          tone="blue"
          subtext={`현재고 보유 ${kpis.inStockCount}개 품목`}
        />
        <LucianRollingKpi
          label="총 중량 (Total Weight)"
          value={`${kpis.totalTon} Ton`}
          tone="slate"
          subtext={`${kpis.totalWeightKg.toLocaleString('en-US')} kg`}
        />
        <LucianRollingKpi
          label="예상 재고금액 (Est. Value)"
          value={formatCurrency(kpis.totalValueUsd, currency, exchangeRateKrw)}
          tone="emerald"
          subtext={`${currency} 단가 기준 평가액`}
        />
      </section>

      {/* Lucian #472 카테고리 비중 바 */}
      <LucianProportionBar
        title="카테고리별 재고 비중 (Stock by Category)"
        totalLabel={`${kpis.totalBales.toLocaleString('en-US')} Bales`}
        segments={proportionSegments}
        onSegmentSelect={(key) => {
          startTransition(() => {
            setActiveCategory((prev) =>
              prev === key ? 'ALL' : (key as AssignedCategory)
            );
          });
        }}
      />

      {/* 필터 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LucianPillTabs
          tabs={categoryTabs}
          activeId={activeCategory}
          onChange={(id) =>
            startTransition(() => setActiveCategory(id as AssignedCategory))
          }
          size="md"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ux-ink-3)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="코드·품목·초성 검색..."
              className="lx-input h-9 w-52 pl-8 pr-7 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <LucianSpringSwitch
            checked={inStockOnly}
            onChange={(v) => startTransition(() => setInStockOnly(v))}
            label="재고 보유만 (In-Stock)"
          />

          <LucianDownloadButton
            label="현재고.xlsx"
            doneLabel="저장 완료"
            onDownload={handleExport}
          />
        </div>
      </div>

      {/* 재고 테이블 */}
      <div className="lx-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2.5 px-3.5 font-semibold">품목코드 (Code)</th>
                <th className="py-2.5 px-3 font-semibold">품목명 (Item Name)</th>
                <th className="py-2.5 px-3 font-semibold text-right">기준중량 (Weight kg)</th>
                <th className="py-2.5 px-3 font-semibold text-right">베일 단가 (Unit Price)</th>
                <th className="py-2.5 px-3 font-semibold text-right">금일생산 (Today Prod.)</th>
                <th className="py-2.5 px-3 font-semibold text-right">현재고 (Current Stock)</th>
                <th className="py-2.5 px-3 font-semibold text-right">총중량 (Total kg)</th>
                <th className="py-2.5 px-3 font-semibold text-right">예상금액 (Est. Value)</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">실사보정</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    표시할 재고 품목이 없습니다.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('ALL');
                        setSearchQuery('');
                        setInStockOnly(false);
                      }}
                      className="font-semibold underline ml-1 cursor-pointer"
                      style={{ color: 'var(--ux-accent)' }}
                    >
                      필터 초기화
                    </button>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <InventoryRow
                    key={row.item.id}
                    row={row}
                    currency={currency}
                    exchangeRateKrw={exchangeRateKrw}
                    onOpenAdjust={setAdjustTarget}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <QuickAdjustModal
        target={adjustTarget}
        currency={currency}
        exchangeRateKrw={exchangeRateKrw}
        workDate={selectedDate}
        onClose={() => setAdjustTarget(null)}
        onConfirm={({ itemId, actualQty, note }) => {
          quickAdjustStock({ itemId, actualQty, note, txDate: selectedDate });
          setAdjustTarget(null);
        }}
      />
    </div>
  );
}
