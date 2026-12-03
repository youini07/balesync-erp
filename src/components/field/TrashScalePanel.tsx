'use client';

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORIES } from '@/constants/categories';
import type { CategoryKo, DailyCategoryMetric } from '@/types/balesync';

export interface TrashScalePanelProps {
  selectedCategory: CategoryKo;
  onSelectCategory: (cat: CategoryKo) => void;
  metrics: DailyCategoryMetric[];
  disabled?: boolean;
  onAddWeight: (categoryKo: CategoryKo, weightKg: number) => void;
  onRemoveWeight: (categoryKo: CategoryKo, index: number) => void;
}

const PRESET_KG = [40, 60, 80, 90, 100];

export function TrashScalePanel({
  selectedCategory,
  onSelectCategory,
  metrics,
  disabled = false,
  onAddWeight,
  onRemoveWeight,
}: TrashScalePanelProps) {
  const [inputKg, setInputKg] = useState('');

  const currentMetric = metrics.find((m) => m.category_ko === selectedCategory);
  const weights = currentMetric?.trash_weights_json ?? [];
  const totalKg = currentMetric?.trash_total_kg ?? 0;

  const submitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(inputKg);
    if (!Number.isFinite(num) || num <= 0) return;
    onAddWeight(selectedCategory, num);
    setInputKg('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const m = metrics.find((x) => x.category_ko === cat.ko);
          const active = selectedCategory === cat.ko;
          return (
            <button
              key={cat.ko}
              type="button"
              onClick={() => onSelectCategory(cat.ko)}
              className="shrink-0 h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              style={{
                background: active ? 'var(--ux-accent)' : 'var(--ux-surface)',
                color: active ? 'var(--ux-accent-ink)' : 'var(--ux-ink-2)',
                border: `1px solid ${active ? 'transparent' : 'var(--ux-line)'}`,
              }}
            >
              {cat.ko}
              {m && m.trash_total_kg > 0 ? ` · ${m.trash_total_kg}kg` : ''}
            </button>
          );
        })}
      </div>

      <section className="lx-card p-4 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--ux-ink-3)' }}>
              {selectedCategory} 파트 쓰레기 합계 (Trash Total)
            </div>
            <div
              className="text-3xl font-black font-mono tabular-nums mt-1"
              style={{ color: 'var(--ux-warn)' }}
            >
              {totalKg.toLocaleString('en-US')} kg
            </div>
          </div>
          <span className="text-xs tabular-nums" style={{ color: 'var(--ux-ink-3)' }}>
            {weights.length}회 계근
          </span>
        </div>

        <form onSubmit={submitCustom} className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={1}
            step="0.5"
            disabled={disabled}
            value={inputKg}
            onChange={(e) => setInputKg(e.target.value)}
            placeholder="저울 무게 입력 (예: 88)"
            className="lx-input flex-1 h-12 px-3.5 text-base font-mono font-bold"
          />
          <button
            type="submit"
            disabled={disabled || !inputKg}
            className="lx-btn-primary h-12 px-5 text-sm inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>추가</span>
          </button>
        </form>

        <div className="grid grid-cols-5 gap-1.5">
          {PRESET_KG.map((kg) => (
            <button
              key={kg}
              type="button"
              disabled={disabled}
              onClick={() => onAddWeight(selectedCategory, kg)}
              className="lx-btn-ghost h-11 text-xs font-mono font-bold disabled:opacity-40 cursor-pointer"
            >
              +{kg}
            </button>
          ))}
        </div>

        <div className="pt-3 border-t" style={{ borderColor: 'var(--ux-line)' }}>
          <div className="text-[11px] mb-2" style={{ color: 'var(--ux-ink-3)' }}>
            금일 계근 내역 (Weighing History)
          </div>
          {weights.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              아직 기록된 무게가 없습니다.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weights.map((w, idx) => (
                <span
                  key={`${selectedCategory}-${idx}-${w}`}
                  className="lx-sub inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-mono tabular-nums"
                >
                  <span style={{ color: 'var(--ux-ink-3)' }}>#{idx + 1}</span>
                  <strong>{w}kg</strong>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => onRemoveWeight(selectedCategory, idx)}
                      className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                      aria-label={`${w}kg 삭제`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
