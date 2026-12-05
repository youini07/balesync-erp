// Lucian UX/UI Prompt #158 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#158
'use client';

import React, { useMemo, useState } from 'react';
import { formatCompactKrw } from '@/lib/utils/finance-calc';
import './lucian-158.css';

export interface LucianProfitWaterfallProps {
  monthLabel: string;
  exportRevenueKrw: number;
  otherRevenueKrw: number;
  purchaseCostKrw: number;
  exportCostKrw: number;
  payrollCostKrw: number;
  opsCostKrw: number;
}

interface WaterfallBar {
  id: string;
  label: string;
  kind: 'positive' | 'negative' | 'total';
  valueKrw: number;
  displayLabel: string;
  startPx: number;
  sizePx: number;
  connectorPx: number | null;
  muted: boolean;
  isLoss?: boolean;
  tooltip: string;
}

const CHART_HEIGHT_PX = 148;

/**
 * Lucian #158 증감을 잇는 손익 다리 — 온누리엘디 무역 월간 손익(P&L) 폭포 차트
 * - 수출·기타 매출(+)에서 옷장정리 수거매입비·수출비용·직원급여·운영비(-)가
 *   순차적으로 차감되어 최종 월 순이익(=)에 이르는 흐름을 시각화합니다.
 * - 우측 상단 [비용 포함 / 비용 제외] 토글로 매출 총액과 순이익을 즉시 비교할 수 있습니다.
 */
export function LucianProfitWaterfall({
  monthLabel,
  exportRevenueKrw,
  otherRevenueKrw,
  purchaseCostKrw,
  exportCostKrw,
  payrollCostKrw,
  opsCostKrw,
}: LucianProfitWaterfallProps) {
  const [includeCosts, setIncludeCosts] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const totalRevenue = exportRevenueKrw + otherRevenueKrw;
  const totalCosts =
    purchaseCostKrw + exportCostKrw + payrollCostKrw + opsCostKrw;
  const finalTotal = includeCosts ? totalRevenue - totalCosts : totalRevenue;

  const { bars, zeroPx } = useMemo(() => {
    const rawSteps: Array<{
      id: string;
      label: string;
      kind: 'positive' | 'negative';
      delta: number;
    }> = [
      { id: 'export_rev', label: '수출매출', kind: 'positive', delta: exportRevenueKrw },
      { id: 'other_rev', label: '기타매출', kind: 'positive', delta: otherRevenueKrw },
      { id: 'purchase', label: '수거매입', kind: 'negative', delta: -purchaseCostKrw },
      { id: 'export_cost', label: '수출비용', kind: 'negative', delta: -exportCostKrw },
      { id: 'payroll', label: '직원급여', kind: 'negative', delta: -payrollCostKrw },
      { id: 'ops', label: '운영고정', kind: 'negative', delta: -opsCostKrw },
    ];

    // 비용 포함/제외 모두 안정적 축 스케일 유지
    let runningFull = 0;
    let minVal = 0;
    let maxVal = Math.max(totalRevenue, 100_000);
    const fullSegments = rawSteps.map((s) => {
      const from = runningFull;
      const to = runningFull + s.delta;
      runningFull = to;
      if (to < minVal) minVal = to;
      if (to > maxVal) maxVal = to;
      return { ...s, from, to };
    });

    const span = Math.max(1, maxVal - minVal);
    const toPx = (v: number) =>
      Math.round(((v - minVal) / span) * (CHART_HEIGHT_PX - 12));
    const computedZeroPx = toPx(0);

    const mapped: WaterfallBar[] = fullSegments.map((seg) => {
      const low = Math.min(seg.from, seg.to);
      const high = Math.max(seg.from, seg.to);
      const startPx = toPx(low);
      const rawSize = toPx(high) - startPx;
      const sizePx = seg.delta === 0 ? 2 : Math.max(4, rawSize);
      const prefix = seg.delta > 0 ? '+' : seg.delta < 0 ? '−' : '';
      const compact =
        seg.delta === 0
          ? '0'
          : `${prefix}${formatCompactKrw(Math.abs(seg.delta))}`;

      return {
        id: seg.id,
        label: seg.label,
        kind: seg.kind,
        valueKrw: seg.delta,
        displayLabel: compact,
        startPx,
        sizePx,
        connectorPx: toPx(seg.to),
        muted: !includeCosts && seg.kind === 'negative',
        tooltip: `${seg.label}: ${seg.delta < 0 ? '-' : ''}₩${Math.abs(
          seg.delta
        ).toLocaleString('en-US')}`,
      };
    });

    const totalLow = Math.min(0, finalTotal);
    const totalHigh = Math.max(0, finalTotal);
    const totalStartPx = toPx(totalLow);
    const totalSizePx =
      finalTotal === 0 ? 3 : Math.max(5, toPx(totalHigh) - totalStartPx);

    mapped.push({
      id: 'total',
      label: includeCosts ? '월 순이익' : '총 매출',
      kind: 'total',
      valueKrw: finalTotal,
      displayLabel:
        finalTotal === 0
          ? '0'
          : `${finalTotal < 0 ? '−' : ''}${formatCompactKrw(Math.abs(finalTotal))}`,
      startPx: totalStartPx,
      sizePx: totalSizePx,
      connectorPx: null,
      muted: false,
      isLoss: finalTotal < 0,
      tooltip: `${includeCosts ? '월 순이익' : '총 매출'}: ${
        finalTotal < 0 ? '-' : ''
      }₩${Math.abs(finalTotal).toLocaleString('en-US')}`,
    });

    return { bars: mapped, zeroPx: computedZeroPx };
  }, [
    exportCostKrw,
    exportRevenueKrw,
    finalTotal,
    includeCosts,
    opsCostKrw,
    otherRevenueKrw,
    payrollCostKrw,
    purchaseCostKrw,
    totalRevenue,
  ]);

  const activeBar = hoveredId
    ? bars.find((b) => b.id === hoveredId) ?? null
    : null;

  return (
    <div className="ux u158" data-state={String(includeCosts)}>
      <div className="inline-head">
        <div>
          <div className="text-xs font-bold" style={{ color: 'var(--ux-ink)' }}>
            {monthLabel} 손익 흐름 브릿지 (P&amp;L Waterfall)
          </div>
          <small style={{ color: 'var(--ux-ink-3)' }}>
            매출(+) → 수거매입·수출비·급여·운영비(−) → 최종 순이익 · 단위 ₩
          </small>
        </div>
        <button
          type="button"
          className="cost cursor-pointer shrink-0"
          aria-pressed={includeCosts}
          onClick={() => setIncludeCosts((prev) => !prev)}
        >
          {includeCosts ? '비용 포함' : '비용 제외'}
        </button>
      </div>

      <div className="ledger-scroll">
        <div className="ledger">
          <div
            className="zero-line"
            style={{ bottom: `${zeroPx + 30}px` }}
            aria-hidden="true"
          />
          {bars.map((bar) => (
            <div
              key={bar.id}
              className={`step ${bar.kind === 'negative' ? 'negative' : ''} ${
                bar.kind === 'total' ? 'total' : ''
              } ${bar.isLoss ? 'is-loss' : ''} ${bar.muted ? 'is-muted' : ''}`}
              style={
                {
                  '--start': bar.startPx,
                  '--size': bar.sizePx,
                } as React.CSSProperties
              }
              title={bar.tooltip}
              onMouseEnter={() => setHoveredId(bar.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              {bar.connectorPx !== null && (
                <span
                  className="connector"
                  style={{
                    bottom: `${bar.connectorPx}px`,
                    opacity: bar.muted ? 0.15 : 1,
                  }}
                  aria-hidden="true"
                />
              )}
              <div className="brick">
                <b>{bar.displayLabel}</b>
              </div>
              <small>{bar.label}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="status" aria-live="polite">
        <span style={{ color: 'var(--ux-ink-3)' }}>
          {activeBar
            ? activeBar.tooltip
            : includeCosts
              ? `총 비용 −₩${totalCosts.toLocaleString('en-US')} 차감 후`
              : '비용 차감 전 총 매출 기준'}
        </span>
        <span>
          {includeCosts ? '월 순이익 ' : '총 매출 '}
          <b
            style={{
              color:
                finalTotal < 0
                  ? 'var(--ux-danger)'
                  : includeCosts
                    ? 'var(--ux-accent)'
                    : 'var(--ux-mint)',
            }}
          >
            {finalTotal < 0 ? '-' : ''}₩
            {Math.abs(finalTotal).toLocaleString('en-US')}
          </b>
        </span>
      </div>
    </div>
  );
}
