'use client';

import React, {
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  LockOpen,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  CLOSING_STATUS_META,
} from '@/constants/categories';
import {
  LucianDownloadButton,
  LucianPillTabs,
  LucianSpringSwitch,
  type LucianPillTabItem,
} from '@/components/lucian';
import { LiveFieldFeedPanel } from '@/components/admin/production/LiveFieldFeedPanel';
import { TrashAndShopPanel } from '@/components/admin/production/TrashAndShopPanel';
import { useBaleSync, useHighlightedItemIds } from '@/lib/store/balesync-store';
import { matchesItemQuery } from '@/lib/utils/choseong';
import { exportDailyProductionExcel } from '@/lib/utils/excel-export';
import { formatCurrency } from '@/lib/utils/format';
import type { AssignedCategory, ComputedItemStock, CurrencyCode } from '@/types/balesync';

const InlineQtyStepper = React.memo(function InlineQtyStepper({
  value,
  disabled,
  code,
  onDelta,
  onExact,
}: {
  value: number;
  disabled?: boolean;
  code: string;
  onDelta: (delta: number) => void;
  onExact: (target: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [focused, value]);

  const commit = () => {
    const parsed = Math.max(0, Math.floor(Number(draft) || 0));
    setDraft(String(parsed));
    if (parsed !== value) onExact(parsed);
  };

  return (
    <div className="lx-sub inline-flex items-center rounded-[10px] overflow-hidden">
      <button
        type="button"
        disabled={disabled || value <= 0}
        onClick={() => onDelta(-1)}
        aria-label={`${code} 1 감소`}
        className="w-7 h-7 flex items-center justify-center disabled:opacity-30 cursor-pointer hover:opacity-75 transition-opacity"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        <Minus className="w-3 h-3" />
      </button>
      <input
        type="number"
        min={0}
        max={9999}
        disabled={disabled}
        value={draft}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(String(value));
            e.currentTarget.blur();
          }
        }}
        aria-label={`${code} 금일 생산량`}
        className="w-11 h-7 bg-transparent text-center text-xs font-mono font-bold tabular-nums focus:outline-none"
        style={{ color: value > 0 ? 'var(--ux-mint)' : 'var(--ux-ink-3)' }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => onDelta(1)}
        aria-label={`${code} 1 증가`}
        className="w-7 h-7 flex items-center justify-center disabled:opacity-30 cursor-pointer hover:opacity-75 transition-opacity"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        <Plus className="w-3 h-3" />
      </button>
    </div>
  );
});

/**
 * React.memo 행 컴포넌트: 1개 품목이 변경될 때 나머지 193개 행의 불필요한 리렌더링을 완전히 차단합니다.
 */
const ProductionRow = React.memo(function ProductionRow({
  row,
  isLive,
  isConfirmed,
  currency,
  exchangeRateKrw,
  onDelta,
  onExact,
}: {
  row: ComputedItemStock;
  isLive: boolean;
  isConfirmed: boolean;
  currency: CurrencyCode;
  exchangeRateKrw: number;
  onDelta: (itemId: string, delta: number) => void;
  onExact: (itemId: string, targetQty: number) => void;
}) {
  return (
    <tr
      className={`lx-table-row ${isLive ? 'animate-row-flash' : ''}`}
      style={isLive ? { background: 'var(--ux-mint-soft)' } : undefined}
    >
      <td className="py-2.5 px-3.5">
        <span className="font-mono font-bold">{row.item.code}</span>
      </td>
      <td className="py-2.5 px-3">
        <span className="font-medium">{row.item.name_ko}</span>
        <span className="text-[11px] ml-1.5" style={{ color: 'var(--ux-ink-3)' }}>
          ({row.item.name_en})
        </span>
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        {row.item.weight_kg} kg
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        {formatCurrency(row.item.unit_price, currency, exchangeRateKrw)}
      </td>
      <td className="py-2.5 px-3 text-center">
        <InlineQtyStepper
          value={row.todayProdQty}
          disabled={isConfirmed}
          code={row.item.code}
          onDelta={(d) => onDelta(row.item.id, d)}
          onExact={(t) => onExact(row.item.id, t)}
        />
      </td>
      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
        {row.currentStockQty.toLocaleString('en-US')}
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        {row.totalWeightKg.toLocaleString('en-US')} kg
      </td>
      <td className="py-2.5 px-3.5 text-right font-mono font-semibold tabular-nums">
        {formatCurrency(row.estValueUsd, currency, exchangeRateKrw)}
      </td>
    </tr>
  );
});

/**
 * 1. 일일 생산 관제 (/admin/production)
 * - Lucian #039 슬라이딩 알약 탭 + #004 진행률 엑셀 다운로드 + #433 스위치 + React.memo 성능 최적화 적용
 */
export default function AdminProductionPage() {
  const {
    state,
    isHydrated,
    selectedDate,
    currency,
    exchangeRateKrw,
    selectedComputedStocks,
    getDailyClosing,
    getCategoryMetrics,
    recordProductionDelta,
    setTodayProductionExact,
    updatePressTotalBales,
    toggleClosingStatus,
    addTrashWeight,
    removeTrashWeight,
    updateShopOutQty,
  } = useBaleSync();

  const highlightedItemIds = useHighlightedItemIds();

  const [subView, setSubView] = useState<'grid' | 'trash'>('grid');
  const [activeCategory, setActiveCategory] = useState<AssignedCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [todayOnly, setTodayOnly] = useState(false);
  const [pressDraft, setPressDraft] = useState('');
  const [pressFocused, setPressFocused] = useState(false);

  const closing = useMemo(
    () => getDailyClosing(selectedDate),
    [getDailyClosing, selectedDate]
  );
  const categoryMetrics = useMemo(
    () => getCategoryMetrics(selectedDate),
    [getCategoryMetrics, selectedDate]
  );

  useEffect(() => {
    if (!pressFocused) setPressDraft(String(closing.press_total_bales));
  }, [closing.press_total_bales, pressFocused]);

  const summary = useMemo(() => {
    let regularBales = 0;
    let wiperBales = 0;
    let todayWeightKg = 0;
    const byCat: Record<string, number> = {};
    CATEGORIES.forEach((c) => {
      byCat[c.ko] = 0;
    });

    for (const row of selectedComputedStocks) {
      if (row.todayProdQty > 0) {
        byCat[row.item.category_ko] =
          (byCat[row.item.category_ko] ?? 0) + row.todayProdQty;
      }
      if (CATEGORY_MAP[row.item.category_ko]?.isWiper) {
        wiperBales += row.todayProdQty;
      } else {
        regularBales += row.todayProdQty;
      }
      todayWeightKg += row.todayProdQty * row.item.weight_kg;
    }

    const checkedTotal = regularBales + wiperBales;
    const diff = checkedTotal - closing.press_total_bales;
    const totalTrashKg = Number(
      categoryMetrics.reduce((s, m) => s + m.trash_total_kg, 0).toFixed(1)
    );

    return {
      regularBales,
      wiperBales,
      checkedTotal,
      diff,
      todayWeightKg,
      totalTrashKg,
      byCat,
    };
  }, [categoryMetrics, closing.press_total_bales, selectedComputedStocks]);

  const categoryTabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'ALL', label: '전체 (All)', count: summary.checkedTotal },
      ...CATEGORIES.map((cat) => ({
        id: cat.ko,
        label: cat.compactLabel,
        count: summary.byCat[cat.ko] ?? 0,
        accentColor: cat.accentHex,
      })),
    ],
    [summary.byCat, summary.checkedTotal]
  );

  const viewTabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'grid', label: '품목별 생산 (Production)' },
      { id: 'trash', label: `쓰레기·매장 계근 (${summary.totalTrashKg}kg)` },
    ],
    [summary.totalTrashKg]
  );

  const filteredRows = useMemo<ComputedItemStock[]>(() => {
    return selectedComputedStocks.filter((row) => {
      if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) {
        return false;
      }
      if (todayOnly && row.todayProdQty <= 0) return false;
      if (deferredQuery.trim() && !matchesItemQuery(row.item, deferredQuery)) {
        return false;
      }
      return true;
    });
  }, [activeCategory, deferredQuery, selectedComputedStocks, todayOnly]);

  const handleDelta = useCallback(
    (itemId: string, delta: number) => {
      recordProductionDelta({
        itemId,
        delta,
        workDate: selectedDate,
        deviceId: null,
      });
    },
    [recordProductionDelta, selectedDate]
  );

  const handleExact = useCallback(
    (itemId: string, targetQty: number) => {
      setTodayProductionExact({
        itemId,
        targetQty,
        workDate: selectedDate,
      });
    },
    [selectedDate, setTodayProductionExact]
  );

  const commitPress = useCallback(() => {
    const parsed = Math.max(0, Math.floor(Number(pressDraft) || 0));
    setPressDraft(String(parsed));
    if (parsed !== closing.press_total_bales) {
      updatePressTotalBales(selectedDate, parsed);
    }
  }, [closing.press_total_bales, pressDraft, selectedDate, updatePressTotalBales]);

  const handleExportExcel = useCallback(async () => {
    await exportDailyProductionExcel({
      workDate: selectedDate,
      closing,
      categoryMetrics,
      computedStocks: selectedComputedStocks,
      currency,
      exchangeRateKrw,
      orgName: state.organization.name,
    });
  }, [
    categoryMetrics,
    closing,
    currency,
    exchangeRateKrw,
    selectedComputedStocks,
    selectedDate,
    state.organization.name,
  ]);

  const isConfirmed = closing.status === 'CONFIRMED';
  const isMismatch = summary.diff !== 0;
  const signedDiff = summary.diff > 0 ? `+${summary.diff}` : `${summary.diff}`;

  return (
    <div className="space-y-4">
      {/* 상단 1단 마감 요약 & 압축기 오차 검증 스트립 */}
      <section className="lx-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
              압축기 총수량 (Press Count)
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="number"
                min={0}
                max={9999}
                value={pressDraft}
                onFocus={(e) => {
                  setPressFocused(true);
                  e.currentTarget.select();
                }}
                onBlur={() => {
                  setPressFocused(false);
                  commitPress();
                }}
                onChange={(e) => setPressDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                aria-label="압축기 실제 총수량"
                className="lx-input w-20 h-8 px-2 text-center text-sm font-mono font-bold tabular-nums"
              />
              <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                Bales
              </span>
            </div>
          </div>

          <div
            className="h-9 w-px hidden sm:block"
            style={{ background: 'var(--ux-line)' }}
          />

          <div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
              전산 체크 합계 (Checked Bales)
            </div>
            <div className="flex items-baseline gap-2 mt-1 tabular-nums">
              <span className="text-xl font-extrabold">{summary.checkedTotal}</span>
              <span className="text-xs" style={{ color: 'var(--ux-ink-2)' }}>
                정품 {summary.regularBales} + 보루 {summary.wiperBales}
              </span>
            </div>
          </div>

          <div
            className="h-9 w-px hidden sm:block"
            style={{ background: 'var(--ux-line)' }}
          />

          <div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
              오차 검증 (Verification)
            </div>
            <div className="flex items-center gap-2 mt-1">
              {isMismatch ? (
                <>
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums"
                    style={{
                      background: 'var(--ux-warn-soft)',
                      color: 'var(--ux-warn)',
                    }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    오차 {signedDiff} Bales (Mismatch)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updatePressTotalBales(selectedDate, summary.checkedTotal)
                    }
                    className="text-[11px] font-semibold underline underline-offset-2 cursor-pointer"
                    style={{ color: 'var(--ux-accent)' }}
                  >
                    맞춤
                  </button>
                </>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
                  style={{
                    background: 'var(--ux-mint-soft)',
                    color: 'var(--ux-mint)',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  수량 일치 (Matched)
                </span>
              )}
            </div>
          </div>

          <div
            className="h-9 w-px hidden xl:block"
            style={{ background: 'var(--ux-line)' }}
          />

          <div className="hidden xl:block">
            <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
              금일 중량 (Weight)
            </div>
            <div className="text-sm font-bold tabular-nums mt-1.5">
              {summary.todayWeightKg.toLocaleString('en-US')} kg
            </div>
          </div>
        </div>

        {/* 우측 액션: 마감 토글 + Lucian #004 진행률 엑셀 다운로드 */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              toggleClosingStatus(selectedDate, isConfirmed ? 'OPEN' : 'CONFIRMED')
            }
            className="lx-btn-ghost inline-flex items-center gap-1.5 h-9 px-3 text-xs cursor-pointer"
            style={
              isConfirmed
                ? {
                    background: 'var(--ux-mint-soft)',
                    color: 'var(--ux-mint)',
                    borderColor: 'color-mix(in srgb, var(--ux-mint) 35%, transparent)',
                  }
                : undefined
            }
          >
            {isConfirmed ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <LockOpen className="w-3.5 h-3.5" />
            )}
            <span>{CLOSING_STATUS_META[closing.status].label}</span>
          </button>

          <LucianDownloadButton
            label="일일총계.xlsx"
            doneLabel="저장 완료"
            onDownload={handleExportExcel}
          />
        </div>
      </section>

      {/* 서브 뷰 탭(#039) + 검색/스위치 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LucianPillTabs
          tabs={viewTabs}
          activeId={subView}
          onChange={(id) =>
            startTransition(() => setSubView(id as 'grid' | 'trash'))
          }
          size="md"
        />

        {subView === 'grid' && (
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
                className="lx-input h-9 w-56 pl-8 pr-7 text-xs"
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
              checked={todayOnly}
              onChange={(checked) =>
                startTransition(() => setTodayOnly(checked))
              }
              label="금일 생산만 (Today)"
            />
          </div>
        )}
      </div>

      {subView === 'trash' ? (
        <TrashAndShopPanel
          workDate={selectedDate}
          metrics={categoryMetrics}
          disabled={isConfirmed}
          onAddTrashWeight={(cat, kg) => addTrashWeight(selectedDate, cat, kg, null)}
          onRemoveTrashWeight={(cat, idx) => removeTrashWeight(selectedDate, cat, idx)}
          onUpdateShopOutQty={(cat, qty) => updateShopOutQty(selectedDate, cat, qty)}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-9 space-y-3 min-w-0">
            {/* Lucian #039 슬라이딩 알약 카테고리 탭 */}
            <LucianPillTabs
              tabs={categoryTabs}
              activeId={activeCategory}
              onChange={(id) =>
                startTransition(() => setActiveCategory(id as AssignedCategory))
              }
              size="md"
            />

            <div className="lx-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="lx-table-head text-[11px]">
                      <th className="py-2.5 px-3.5 font-semibold">품목코드 (Code)</th>
                      <th className="py-2.5 px-3 font-semibold">품목명 (Item Name)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">기준중량 (Weight kg)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">베일 단가 (Unit Price)</th>
                      <th className="py-2.5 px-3 font-semibold text-center">금일생산 (Today Prod.)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">현재고 (Current Stock)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">총중량 (Total kg)</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">예상금액 (Est. Value)</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-12 text-center"
                          style={{ color: 'var(--ux-ink-3)' }}
                        >
                          조건에 맞는 품목이 없습니다.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory('ALL');
                              setSearchQuery('');
                              setTodayOnly(false);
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
                        <ProductionRow
                          key={row.item.id}
                          row={row}
                          isLive={Boolean(highlightedItemIds[row.item.id])}
                          isConfirmed={isConfirmed}
                          currency={currency}
                          exchangeRateKrw={exchangeRateKrw}
                          onDelta={handleDelta}
                          onExact={handleExact}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="xl:col-span-3">
            <LiveFieldFeedPanel
              events={state.recentEvents}
              highlightedItemIds={highlightedItemIds}
              isHydrated={isHydrated}
              onSelectCategory={(cat) => {
                if (cat) startTransition(() => setActiveCategory(cat));
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
