'use client';

import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  Scale,
  Search,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES } from '@/constants/categories';
import { matchesItemQuery } from '@/lib/utils/choseong';
import type {
  AssignedCategory,
  CategoryKo,
  ComputedItemStock,
} from '@/types/balesync';

export interface ScaleWeighPopupProps {
  open: boolean;
  cycleId: string | null;
  netWeightKg: number;
  defaultCategory: AssignedCategory;
  stocks: ComputedItemStock[];
  soundMuted: boolean;
  onToggleSound: () => void;
  onSelectItem: (item: ComputedItemStock['item']) => void;
  onSaveTrash: (categoryKo: CategoryKo, weightKg: number) => void;
  onSkipRefill: () => void;
}

/**
 * 실측 중량(예: 90.4kg)에서 가장 가까운 표준 베일 중량 규격(45/50/70/80/90/100kg)을 추정합니다.
 */
function inferTargetWeightSpec(netKg: number): number | null {
  const specs = [100, 90, 80, 70, 50, 45];
  let best: number | null = null;
  let bestDiff = Infinity;
  for (const spec of specs) {
    const diff = Math.abs(netKg - spec);
    if (diff <= 6 && diff < bestDiff) {
      best = spec;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * 외부 음원 파일 없이 Web Audio API로 현장 계근 알림 차임(2음)을 재생합니다.
 */
function playWeighAlertChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    playTone(880, now, 0.14);
    playTone(1174.66, now + 0.15, 0.22);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 550);
  } catch {
    // 브라우저 자동재생 정책 제한 환경에서는 무음으로 안전 통과
  }
}

/**
 * Wi-Fi 전자저울(CI-200A) 안정 감지 시 현장 태블릿에 자동 노출되는 계근 강제 팝업
 * - 품목 선택(+1 베일 + 실측중량 저장) / 쓰레기 계근 저장 / 무게 미달(다시 채우기) 3분기 지원
 */
export function ScaleWeighPopup({
  open,
  cycleId,
  netWeightKg,
  defaultCategory,
  stocks,
  soundMuted,
  onToggleSound,
  onSelectItem,
  onSaveTrash,
  onSkipRefill,
}: ScaleWeighPopupProps) {
  const inferredSpec = useMemo(
    () => inferTargetWeightSpec(netWeightKg),
    [netWeightKg]
  );

  const [category, setCategory] = useState<AssignedCategory>(defaultCategory);
  const [matchWeightOnly, setMatchWeightOnly] = useState<boolean>(true);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [trashPickMode, setTrashPickMode] = useState(false);

  // 새 계근 사이클 진입 시 초기화 + 알림음 1회 재생
  useEffect(() => {
    if (!open || !cycleId) return;
    setCategory(defaultCategory);
    setMatchWeightOnly(inferredSpec !== null);
    setQuery('');
    setTrashPickMode(false);
    if (!soundMuted) {
      playWeighAlertChime();
    }
  }, [cycleId, defaultCategory, inferredSpec, open, soundMuted]);

  const filteredItems = useMemo(() => {
    return stocks
      .filter((row) => {
        if (category !== 'ALL' && row.item.category_ko !== category) {
          return false;
        }
        if (
          matchWeightOnly &&
          inferredSpec !== null &&
          !deferredQuery.trim() &&
          row.item.weight_kg !== inferredSpec
        ) {
          return false;
        }
        if (deferredQuery.trim() && !matchesItemQuery(row.item, deferredQuery)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        // 주요 품목 및 금일 이미 작업한 품목을 최상단에 배치해 1초 안에 누를 수 있도록 정렬
        const scoreA = (a.todayProdQty > 0 ? 10 : 0) + (a.item.is_major ? 5 : 0);
        const scoreB = (b.todayProdQty > 0 ? 10 : 0) + (b.item.is_major ? 5 : 0);
        return scoreB - scoreA;
      });
  }, [category, deferredQuery, inferredSpec, matchWeightOnly, stocks]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="자동 계근 품목 선택 (Scale Auto-Weigh)"
    >
      <div className="lx-card w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-b-none sm:rounded-2xl">
        {/* 상단 계근 무게 배너 */}
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-3"
          style={{
            background: 'var(--ux-accent-soft)',
            borderColor: 'var(--ux-line)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white"
              style={{ background: 'var(--ux-accent)' }}
            >
              <Scale className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-black font-mono tabular-nums">
                  {netWeightKg.toFixed(1)} kg
                </span>
                {inferredSpec !== null && (
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                    style={{ background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }}
                  >
                    {inferredSpec}kg 규격 추천
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                계근 완료! 품목 코드를 터치하세요 (Tap Item Code to Confirm)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundMuted ? '알림음 켜기' : '알림음 끄기'}
            className="lx-btn-ghost w-10 h-10 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {soundMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
            )}
          </button>
        </div>

        {/* 본문: 쓰레기 파트 선택 모드 OR 품목 선택 모드 */}
        {trashPickMode ? (
          <div className="p-4 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                어느 파트의 쓰레기({netWeightKg.toFixed(1)}kg)인가요?
              </h3>
              <button
                type="button"
                onClick={() => setTrashPickMode(false)}
                className="lx-btn-ghost h-8 px-2.5 text-xs cursor-pointer"
              >
                품목 선택으로 돌아가기
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.ko}
                  type="button"
                  onClick={() => onSaveTrash(cat.ko, netWeightKg)}
                  className="lx-card p-4 text-left hover:opacity-90 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: cat.accentHex }}
                    />
                    <span className="text-base font-extrabold">{cat.ko}</span>
                  </div>
                  <div
                    className="text-xs mt-1"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    {cat.shortEn} · +{netWeightKg.toFixed(1)}kg
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* 검색 + 규격 필터 + 카테고리 칩 */}
            <div
              className="p-3 border-b space-y-2"
              style={{ borderColor: 'var(--ux-line)' }}
            >
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--ux-ink-3)' }}
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="코드(LBJ) 또는 초성(ㅇㅈㅊㅂㅈ) 검색..."
                    className="lx-input w-full h-10 pl-9 pr-8 text-sm"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {inferredSpec !== null && (
                  <button
                    type="button"
                    onClick={() => setMatchWeightOnly((v) => !v)}
                    className="h-10 px-3 rounded-[10px] text-xs font-bold shrink-0 cursor-pointer"
                    style={{
                      background: matchWeightOnly
                        ? 'var(--ux-mint-soft)'
                        : 'var(--ux-surface-2)',
                      color: matchWeightOnly ? 'var(--ux-mint)' : 'var(--ux-ink-2)',
                      border: `1px solid ${matchWeightOnly ? 'var(--ux-mint)' : 'var(--ux-line)'}`,
                    }}
                  >
                    {inferredSpec}kg만
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setCategory('ALL')}
                  className="shrink-0 h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    background:
                      category === 'ALL' ? 'var(--ux-accent)' : 'var(--ux-surface-2)',
                    color: category === 'ALL' ? '#FFFFFF' : 'var(--ux-ink-2)',
                  }}
                >
                  전체 (All)
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.ko}
                    type="button"
                    onClick={() => setCategory(cat.ko)}
                    className="shrink-0 h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      background:
                        category === cat.ko ? 'var(--ux-accent)' : 'var(--ux-surface-2)',
                      color: category === cat.ko ? '#FFFFFF' : 'var(--ux-ink-2)',
                    }}
                  >
                    {cat.compactLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* 대형 원터치 품목 타일 리스트 */}
            <div className="flex-1 overflow-y-auto p-3">
              {filteredItems.length === 0 ? (
                <div
                  className="py-10 text-center space-y-2 text-xs"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  <p>조건에 맞는 품목이 없습니다.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('ALL');
                      setMatchWeightOnly(false);
                      setQuery('');
                    }}
                    className="lx-btn-ghost px-3 py-1.5 text-xs cursor-pointer"
                  >
                    전체 품목 보기
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredItems.slice(0, 60).map((row) => (
                    <button
                      key={row.item.id}
                      type="button"
                      onClick={() => onSelectItem(row.item)}
                      className="lx-sub rounded-xl p-3 text-left active:scale-[0.97] transition-all cursor-pointer hover:border-blue-500"
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-xl font-black font-mono tracking-tight">
                          {row.item.code}
                        </span>
                        <span
                          className="text-[10.5px] font-mono font-bold"
                          style={{ color: 'var(--ux-ink-3)' }}
                        >
                          {row.item.weight_kg}kg
                        </span>
                      </div>
                      <div className="text-xs font-semibold truncate mt-1">
                        {row.item.name_ko}
                      </div>
                      <div
                        className="text-[10.5px] truncate"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        {row.item.name_en}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* 하단 2대 보조 액션: 쓰레기 계근 저장 / 무게 미달(다시 채우기) */}
        <div
          className="px-4 py-3 border-t grid grid-cols-2 gap-2.5"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <button
            type="button"
            onClick={() => setTrashPickMode((v) => !v)}
            className="h-11 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              background: 'var(--ux-warn-soft)',
              color: 'var(--ux-warn)',
              border: '1px solid color-mix(in srgb, var(--ux-warn) 35%, transparent)',
            }}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>쓰레기 저장 (+{netWeightKg.toFixed(1)}kg)</span>
          </button>

          <button
            type="button"
            onClick={onSkipRefill}
            className="lx-btn-ghost h-11 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>무게 미달 · 다시 채우기</span>
          </button>
        </div>
      </div>
    </div>
  );
}
