// Lucian UX/UI Prompt #015 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#015
'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import type { PayType } from '@/types/balesync';
import './lucian-015.css';

export interface LucianPayTypePickerProps {
  value: PayType;
  onChange: (next: PayType) => void;
  ariaLabel?: string;
}

const PAY_OPTIONS: Array<{
  value: PayType;
  title: string;
  en: string;
  desc: string;
}> = [
  {
    value: 'HOURLY',
    title: '시급제',
    en: 'Hourly',
    desc: '근무시간 × 시급 + 연장 1.5x',
  },
  {
    value: 'MONTHLY',
    title: '월급제',
    en: 'Monthly',
    desc: '고정 월급 + 연장(÷209h×1.5)',
  },
  {
    value: 'DAILY',
    title: '일당제',
    en: 'Daily',
    desc: '출근일수 × 일당 + 연장수당',
  },
];

/**
 * Lucian #015 요금제 라디오 카드 포팅 — 직원 급여 계산 방식(시급제 / 월급제 / 일당제) 선택기
 * - 선택 항목으로 테두리 액자가 스프링처럼 미끄러지며 라디오 내부 점이 탄성 있게 채워집니다.
 */
export function LucianPayTypePicker({
  value,
  onChange,
  ariaLabel = '급여 계산 방식 선택 (Pay Type)',
}: LucianPayTypePickerProps) {
  const grpRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLSpanElement>(null);
  const btnRefs = useRef<Record<PayType, HTMLButtonElement | null>>({
    HOURLY: null,
    MONTHLY: null,
    DAILY: null,
  });
  const initializedRef = useRef(false);

  const syncFrame = useCallback((target: PayType, instant: boolean) => {
    const frame = frameRef.current;
    const btn = btnRefs.current[target];
    if (!frame || !btn) return;
    if (instant) frame.style.transition = 'none';
    frame.style.left = `${btn.offsetLeft}px`;
    frame.style.top = `${btn.offsetTop}px`;
    frame.style.width = `${btn.offsetWidth}px`;
    frame.style.height = `${btn.offsetHeight}px`;
    if (instant) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (frameRef.current) frameRef.current.style.transition = '';
        });
      });
    }
  }, []);

  useEffect(() => {
    const instant = !initializedRef.current;
    initializedRef.current = true;
    syncFrame(value, instant);
  }, [syncFrame, value]);

  useEffect(() => {
    const grp = grpRef.current;
    if (!grp || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => syncFrame(value, true));
    ro.observe(grp);
    return () => ro.disconnect();
  }, [syncFrame, value]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const delta =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!delta) return;
    e.preventDefault();
    const nextOpt =
      PAY_OPTIONS[(idx + delta + PAY_OPTIONS.length) % PAY_OPTIONS.length];
    onChange(nextOpt.value);
    btnRefs.current[nextOpt.value]?.focus();
  };

  return (
    <div className="ux u015">
      <div
        ref={grpRef}
        className="u015-grp"
        role="radiogroup"
        aria-label={ariaLabel}
      >
        <span ref={frameRef} className="u015-frame" aria-hidden="true" />
        {PAY_OPTIONS.map((opt, idx) => {
          const checked = value === opt.value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                btnRefs.current[opt.value] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="u015-opt cursor-pointer"
            >
              <span className="u015-dot" aria-hidden="true" />
              <span className="u015-txt">
                <b>
                  {opt.title}
                  <span
                    className="text-[10.5px] font-medium"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    ({opt.en})
                  </span>
                </b>
                <small>{opt.desc}</small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
