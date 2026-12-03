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
 * [무결성 설계 의도]
 * - orchestration.md 헌법 제2조에 따라 현재고 숫자를 임의로 덮어쓰지 않고,
 *   관리자가 입력한 '창고 실물 수량(Actual Count)'과 '전산 현재고(System Stock)'의 차이(±N Bales)를 계산하여
 *   stock_ledger에 `ADJUSTMENT` 트랜잭션(단가 스냅샷 보존)으로 기록합니다.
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-adjust-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#0F172A] border border-slate-700/90 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 헤더 */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/35 flex items-center justify-center text-blue-400">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="quick-adjust-modal-title"
                className="text-base font-extrabold text-white"
              >
                빠른 재고 보정 (Quick Stock Adjust)
              </h2>
              <p className="text-[11px] text-slate-400">
                실사 차이만큼 <code className="text-emerald-300 font-mono">ADJUSTMENT</code> 수불 원장을 자동 생성합니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="모달 닫기 (Close Modal)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 대상 품목 정보 요약 */}
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs font-extrabold text-amber-300">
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
              <p className="text-sm font-extrabold text-white truncate">
                {formatItemBilingual(item)}
              </p>
            </div>

            <div className="text-right text-xs text-slate-400 shrink-0 tabular-nums">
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
            <div className="sm:col-span-4 rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 text-center">
              <div className="text-[11px] font-semibold text-slate-400">
                전산 현재고 (System Stock)
              </div>
              <div className="mt-1 text-2xl font-black text-slate-200 tabular-nums">
                {currentStockQty.toLocaleString('en-US')}
                <span className="ml-1 text-xs font-semibold text-slate-500">
                  Bales
                </span>
              </div>
            </div>

            <div className="sm:col-span-1 flex justify-center text-slate-500">
              <ArrowRight className="w-5 h-5 rotate-90 sm:rotate-0" />
            </div>

            {/* 창고 실물 수량 입력 */}
            <div className="sm:col-span-6 rounded-xl bg-blue-950/25 border-2 border-blue-500/50 p-3">
              <label
                htmlFor="quick-adjust-actual-input"
                className="block text-[11px] font-extrabold text-blue-300 text-center mb-1.5"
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
                  className="w-9 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 flex items-center justify-center text-white cursor-pointer"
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
                  className="flex-1 h-10 rounded-lg bg-slate-950 border border-blue-500/40 text-center text-xl font-black text-white tabular-nums focus:outline-none focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={() => setActualInput(String(parsedActual + 1))}
                  className="w-9 h-10 rounded-lg bg-blue-600 hover:bg-blue-500 border border-blue-400/40 flex items-center justify-center text-white cursor-pointer"
                  aria-label="실물 수량 1 증가 (Increase Actual Qty)"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 실시간 보정 차이 미리보기 배너 */}
          <div
            className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 tabular-nums ${
              diff === 0
                ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                : diff > 0
                  ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
                  : 'bg-rose-950/35 border-rose-500/45 text-rose-200'
            }`}
          >
            <div>
              <div className="text-xs font-extrabold">
                원장 반영 미리보기 (Ledger Delta Preview · 기준일 {workDate})
              </div>
              <div className="text-[11px] opacity-85 mt-0.5">
                {diff === 0
                  ? '전산 수량과 실물 수량이 동일하여 원장 변동이 없습니다. (No change)'
                  : `stock_ledger에 ADJUSTMENT ${signedDiff} Bales 트랜잭션이 추가됩니다.`}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-base font-black">
                {signedDiff} Bales
              </div>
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
              className="block text-xs font-bold text-slate-300 mb-1.5"
            >
              보정 사유 / 감사 메모 (Adjustment Reason &amp; Audit Note)
            </label>
            <input
              id="quick-adjust-reason"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 12/02 창고 2구역 실사 수량 반영 (Enter audit reason)..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700/90 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNote(preset)}
                  className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* 하단 버튼 */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              단가 스냅샷 보존 (Unit Price Snapshot Locked)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                취소 (Cancel)
              </button>
              <button
                type="submit"
                disabled={diff === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-xs font-extrabold text-white shadow-lg shadow-blue-950/60 cursor-pointer"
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
