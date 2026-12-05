'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CATEGORY_MAP } from '@/constants/categories';
import { formatCurrency, formatItemBilingual } from '@/lib/utils/format';
import type { ComputedItemStock, CurrencyCode } from '@/types/balesync';

/**
 * 빠른 재고 보정 모달 (Quick Stock Adjustment Modal)
 *
 * [무결성 및 테마 설계 의도]
 * - orchestration.md 원칙에 따라 현재고 숫자를 임의로 덮어쓰지 않고,
 *   관리자가 입력한 '창고 실물 수량(Actual Count)'과 '전산 현재고(System Stock)'의 차이(±N Bales)를 계산하여
 *   stock_ledger에 `ADJUSTMENT` 트랜잭션(단가 스냅샷 보존)으로 기록합니다.
 * - Lucian 시맨틱 토큰(--ux-*)을 100% 사용해 라이트/다크 테마 전환에 완벽히 동기화됩니다.
 */

export interface QuickAdjustModalProps {
  target: ComputedItemStock | null;
  currency: CurrencyCode;
  exchangeRateKrw: number;
  workDate: string;
  onClose: () => void;
  onConfirm: (params: {
    itemId: string;
    actualQty: number;
    note: string;
  }) => void;
}

const PRESET_REASONS = [
  '정기 창고 실사 수량 보정 (Periodic Warehouse Audit)',
  '마대 라벨 오표기 정정 (Bale Tag Reclassification)',
  '파손/오염 베일 해체 재작업 (Damaged Bale Rework)',
  '기초 재고 이월 누락분 반영 (Carryover Stock Sync)',
];

export function QuickAdjustModal({
  target,
  currency,
  exchangeRateKrw,
  workDate,
  onClose,
  onConfirm,
}: QuickAdjustModalProps) {
  const [actualInput, setActualInput] = useState<string>('0');
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (target) {
      setActualInput(String(Math.max(0, target.currentStockQty)));
      setNote('');
    }
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, target]);

  if (!target) return null;

  const { item, currentStockQty } = target;
  const catMeta = CATEGORY_MAP[item.category_ko];
  const parsedActual = Math.max(0, Math.floor(Number(actualInput) || 0));
  const diff = parsedActual - currentStockQty;
  const signedDiff = diff > 0 ? `+${diff}` : `${diff}`;
  const valueDiffUsd = diff * item.unit_price;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      itemId: item.id,
      actualQty: parsedActual,
      note,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-adjust-modal-title"
      onClick={onClose}
    >
      <div
        className="lx-card w-full max-w-lg overflow-hidden"
        style={{
          color: 'var(--ux-ink)',
          boxShadow: '0 24px 60px -16px var(--ux-shadow-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 헤더 */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'var(--ux-accent-soft)',
                color: 'var(--ux-accent)',
                border: '1px solid color-mix(in srgb, var(--ux-accent) 28%, transparent)',
              }}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="quick-adjust-modal-title"
                className="text-base font-extrabold"
                style={{ color: 'var(--ux-ink)' }}
              >
                빠른 재고 보정 (Quick Stock Adjust)
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                실사 차이만큼{' '}
                <code
                  className="font-mono font-bold"
                  style={{ color: 'var(--ux-mint)' }}
                >
                  ADJUSTMENT
                </code>{' '}
                수불 원장을 자동 생성합니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="lx-btn-ghost p-1.5 rounded-lg cursor-pointer"
            aria-label="모달 닫기 (Close Modal)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 대상 품목 정보 요약 */}
          <div className="lx-sub rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="px-2 py-0.5 rounded font-mono text-xs font-extrabold"
                  style={{
                    background: 'var(--ux-warn-soft)',
                    color: 'var(--ux-warn)',
                    border: '1px solid color-mix(in srgb, var(--ux-warn) 30%, transparent)',
                  }}
                >
                  {item.code}
                </span>
                {catMeta && (
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${catMeta.badgeClass}`}
                  >
                    {catMeta.label}
                  </span>
                )}
              </div>
              <p className="text-sm font-extrabold truncate" style={{ color: 'var(--ux-ink)' }}>
                {formatItemBilingual(item)}
              </p>
            </div>

            <div
              className="text-right text-xs shrink-0 tabular-nums"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              <div>기준중량: {item.weight_kg} kg</div>
              <div>
                기준단가:{' '}
                {formatCurrency(item.unit_price, currency, exchangeRateKrw)}
              </div>
            </div>
          </div>

          {/* 전산 현재고 vs 창고 실물 수량 비교 입력 */}
          <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
            {/* 전산 현재고 */}
            <div className="sm:col-span-4 lx-sub rounded-xl p-3.5 text-center">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--ux-ink-3)' }}>
                전산 현재고 (System Stock)
              </div>
              <div
                className="mt-1 text-2xl font-black tabular-nums"
                style={{ color: 'var(--ux-ink)' }}
              >
                {currentStockQty.toLocaleString('en-US')}
                <span
                  className="ml-1 text-xs font-semibold"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  Bales
                </span>
              </div>
            </div>

            <div
              className="sm:col-span-1 flex justify-center"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              <ArrowRight className="w-5 h-5 rotate-90 sm:rotate-0" />
            </div>

            {/* 창고 실물 수량 입력 */}
            <div
              className="sm:col-span-6 rounded-xl p-3"
              style={{
                background: 'var(--ux-accent-soft)',
                border: '2px solid color-mix(in srgb, var(--ux-accent) 45%, transparent)',
              }}
            >
              <label
                htmlFor="quick-adjust-actual-input"
                className="block text-[11px] font-extrabold text-center mb-1.5"
                style={{ color: 'var(--ux-accent)' }}
              >
                창고 실물 수량 입력 (Actual Count)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setActualInput(String(Math.max(0, parsedActual - 1)))
                  }
                  disabled={parsedActual <= 0}
                  className="lx-btn-ghost w-9 h-10 rounded-lg disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  aria-label="실물 수량 1 감소 (Decrease Actual Qty)"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  id="quick-adjust-actual-input"
                  type="number"
                  min={0}
                  max={99999}
                  value={actualInput}
                  onChange={(e) => setActualInput(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  className="lx-input flex-1 h-10 text-center text-xl font-black tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setActualInput(String(parsedActual + 1))}
                  className="lx-btn-primary w-9 h-10 rounded-lg flex items-center justify-center cursor-pointer"
                  aria-label="실물 수량 1 증가 (Increase Actual Qty)"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 실시간 보정 차이 미리보기 배너 */}
          <div
            className="rounded-xl p-3.5 border flex items-center justify-between gap-3 tabular-nums"
            style={
              diff === 0
                ? {
                    background: 'var(--ux-surface-2)',
                    borderColor: 'var(--ux-line)',
                    color: 'var(--ux-ink-2)',
                  }
                : diff > 0
                  ? {
                      background: 'var(--ux-mint-soft)',
                      borderColor: 'color-mix(in srgb, var(--ux-mint) 40%, transparent)',
                      color: 'var(--ux-mint)',
                    }
                  : {
                      background: 'var(--ux-danger-soft)',
                      borderColor: 'color-mix(in srgb, var(--ux-danger) 40%, transparent)',
                      color: 'var(--ux-danger)',
                    }
            }
          >
            <div>
              <div className="text-xs font-extrabold">
                원장 반영 미리보기 (Ledger Delta Preview · 기준일 {workDate})
              </div>
              <div className="text-[11px] opacity-90 mt-0.5">
                {diff === 0
                  ? '전산 수량과 실물 수량이 동일하여 원장 변동이 없습니다. (No change)'
                  : `stock_ledger에 ADJUSTMENT ${signedDiff} Bales 트랜잭션이 추가됩니다.`}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-base font-black">{signedDiff} Bales</div>
              {diff !== 0 && (
                <div className="text-[11px] font-semibold opacity-90">
                  {diff > 0 ? '+' : ''}
                  {formatCurrency(valueDiffUsd, currency, exchangeRateKrw)}
                </div>
              )}
            </div>
          </div>

          {/* 보정 사유 입력 + 빠른 프리셋 */}
          <div>
            <label
              htmlFor="quick-adjust-reason"
              className="block text-xs font-bold mb-1.5"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              보정 사유 / 감사 메모 (Adjustment Reason &amp; Audit Note)
            </label>
            <input
              id="quick-adjust-reason"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 12/02 창고 2구역 실사 수량 반영 (Enter audit reason)..."
              className="lx-input w-full px-3 py-2 text-xs"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNote(preset)}
                  className="lx-btn-ghost px-2.5 py-1 rounded-lg text-[11px] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* 하단 버튼 */}
          <div
            className="pt-3 border-t flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            <span
              className="inline-flex items-center gap-1 text-[11px]"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
              단가 스냅샷 보존 (Unit Price Snapshot Locked)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="lx-btn-ghost px-4 py-2 text-xs font-bold cursor-pointer"
              >
                취소 (Cancel)
              </button>
              <button
                type="submit"
                disabled={diff === 0}
                className="lx-btn-primary inline-flex items-center gap-1.5 px-4 py-2 disabled:opacity-45 text-xs font-extrabold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>실사 보정 확정 (Confirm Adjust)</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
