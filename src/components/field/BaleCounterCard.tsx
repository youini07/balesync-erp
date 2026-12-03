'use client';

import React from 'react';
import { LucianStepper } from '@/components/lucian';
import type { ComputedItemStock } from '@/types/balesync';

export interface BaleCounterCardProps {
  stock: ComputedItemStock;
  isHighlighted?: boolean;
  disabled?: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
}

/**
 * 현장 작업자용 유성매직 마대 표기 가이드 카드 (React.memo 최적화)
 * - 마대 약호(예: LBJ-0) 초대형 표시 + Lucian #018 주행거리계 롤링 스테퍼(jumbo) 결합
 */
export const BaleCounterCard = React.memo(function BaleCounterCard({
  stock,
  isHighlighted = false,
  disabled = false,
  onIncrement,
  onDecrement,
}: BaleCounterCardProps) {
  const { item, todayProdQty, currentStockQty } = stock;

  return (
    <article
      className="lx-card p-4 transition-colors"
      style={{
        borderColor: isHighlighted
          ? 'var(--ux-mint)'
          : todayProdQty > 0
            ? 'color-mix(in srgb, var(--ux-accent) 42%, var(--ux-line))'
            : undefined,
        background: isHighlighted ? 'var(--ux-mint-soft)' : undefined,
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono tracking-tight leading-none">
              {item.code}
            </span>
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink-2)',
              }}
            >
              {item.weight_kg}kg
            </span>
          </div>
          <p className="text-xs font-semibold mt-1.5 truncate">
            {item.name_ko}{' '}
            <span className="font-normal" style={{ color: 'var(--ux-ink-3)' }}>
              ({item.name_en})
            </span>
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-[10px]" style={{ color: 'var(--ux-ink-3)' }}>
            재고 Stock
          </div>
          <div
            className="text-xs font-mono font-bold tabular-nums"
            style={{ color: 'var(--ux-ink-2)' }}
          >
            {currentStockQty}
          </div>
        </div>
      </div>

      {/* Lucian #018 주행거리계 롤링 스테퍼 (장갑 터치 jumbo 규격) */}
      <LucianStepper
        value={todayProdQty}
        min={0}
        size="jumbo"
        disabled={disabled}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
      />
    </article>
  );
});
