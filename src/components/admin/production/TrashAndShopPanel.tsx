'use client';

import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORIES } from '@/constants/categories';
import type { CategoryKo, DailyCategoryMetric } from '@/types/balesync';

export interface TrashAndShopPanelProps {
  workDate: string;
  metrics: DailyCategoryMetric[];
  disabled?: boolean;
  onAddTrashWeight: (categoryKo: CategoryKo, weightKg: number) => void;
  onRemoveTrashWeight: (categoryKo: CategoryKo, index: number) => void;
  onUpdateShopOutQty: (categoryKo: CategoryKo, qty: number) => void;
}

export function TrashAndShopPanel({
  metrics,
  disabled = false,
  onAddTrashWeight,
  onRemoveTrashWeight,
  onUpdateShopOutQty,
}: TrashAndShopPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const metricByCat = useMemo(() => {
    const map = new Map<CategoryKo, DailyCategoryMetric>();
    metrics.forEach((m) => map.set(m.category_ko, m));
    return map;
  }, [metrics]);

  const totals = useMemo(() => {
    let trashKg = 0;
    let shopQty = 0;
    metrics.forEach((m) => {
      trashKg += m.trash_total_kg;
      shopQty += m.shop_out_qty;
    });
    return { trashKg: Number(trashKg.toFixed(1)), shopQty };
  }, [metrics]);

  const commitWeight = (cat: CategoryKo) => {
    const num = Number(drafts[cat] ?? '');
    if (!Number.isFinite(num) || num <= 0) return;
    onAddTrashWeight(cat, num);
    setDrafts((prev) => ({ ...prev, [cat]: '' }));
  };

  return (
    <section className="lx-card overflow-hidden">
      <div
        className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
        style={{ borderColor: 'var(--ux-line)' }}
      >
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-bold">파트별 쓰레기 계근 및 매장 반출</h2>
          <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
            Trash Scale &amp; Shop Out
          </span>
        </div>
        <div
          className="flex items-center gap-4 text-xs tabular-nums"
          style={{ color: 'var(--ux-ink-2)' }}
        >
          <span>
            쓰레기 총합{' '}
            <strong style={{ color: 'var(--ux-warn)' }}>
              {totals.trashKg.toLocaleString('en-US')} kg
            </strong>
          </span>
          <span>
            매장 반출{' '}
            <strong>{totals.shopQty.toLocaleString('en-US')} Bales</strong>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="lx-table-head text-[11px]">
              <th className="py-2.5 px-4 font-semibold w-44">카테고리 (Category)</th>
              <th className="py-2.5 px-3 font-semibold">회차별 계근 내역 (Trash kg)</th>
              <th className="py-2.5 px-3 font-semibold w-40">무게 추가 (Add kg)</th>
              <th className="py-2.5 px-3 font-semibold text-right w-28">합계 (Total)</th>
              <th className="py-2.5 px-4 font-semibold text-right w-32">매장 반출 (Shop)</th>
            </tr>
          </thead>
          <tbody className="text-xs">
            {CATEGORIES.map((cat) => {
              const m = metricByCat.get(cat.ko);
              const weights = m?.trash_weights_json ?? [];
              const totalKg = m?.trash_total_kg ?? 0;
              const shopQty = m?.shop_out_qty ?? 0;

              return (
                <tr key={cat.ko} className="lx-table-row">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cat.accentHex }}
                      />
                      <span className="font-semibold">{cat.ko}</span>
                      <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                        {cat.shortEn}
                      </span>
                    </div>
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {weights.length === 0 ? (
                        <span style={{ color: 'var(--ux-ink-3)' }}>—</span>
                      ) : (
                        weights.map((w, idx) => (
                          <span
                            key={`${cat.ko}-${idx}-${w}`}
                            className="lx-sub inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums"
                          >
                            <span>{w}kg</span>
                            {!disabled && (
                              <button
                                type="button"
                                onClick={() => onRemoveTrashWeight(cat.ko, idx)}
                                className="opacity-60 hover:opacity-100 cursor-pointer"
                                aria-label={`${w}kg 삭제`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                        ))
                      )}
                    </div>
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        step="0.5"
                        disabled={disabled}
                        value={drafts[cat.ko] ?? ''}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [cat.ko]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitWeight(cat.ko);
                          }
                        }}
                        placeholder="kg"
                        className="lx-input w-20 h-7 px-2 text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => commitWeight(cat.ko)}
                        className="lx-btn-ghost h-7 w-7 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                        aria-label={`${cat.ko} 쓰레기 무게 추가`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                  <td
                    className="py-2.5 px-3 text-right font-mono font-bold tabular-nums"
                    style={{ color: 'var(--ux-warn)' }}
                  >
                    {totalKg.toLocaleString('en-US')} kg
                  </td>

                  <td className="py-2.5 px-4 text-right">
                    <input
                      type="number"
                      min={0}
                      disabled={disabled}
                      value={shopQty}
                      onChange={(e) =>
                        onUpdateShopOutQty(
                          cat.ko,
                          Math.max(0, Math.floor(Number(e.target.value) || 0))
                        )
                      }
                      aria-label={`${cat.ko} 매장 반출 수량`}
                      className="lx-input w-20 h-7 px-2 text-right text-xs font-mono tabular-nums"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
