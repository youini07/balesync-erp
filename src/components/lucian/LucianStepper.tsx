// Lucian UX/UI Prompt #018 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#018
'use client';

import React, { useCallback, useRef } from 'react';
import './LucianStepper.css';

export interface LucianStepperProps {
  /** 현재 수량 (단일 진실 공급원 stock_ledger 합산 결과) */
  value: number;
  /** [+1] 증가 핸들러 */
  onIncrement: () => void;
  /** [-1] 감소 핸들러 */
  onDecrement: () => void;
  /** 최소 허용값 (기본값 0 — 미만 감소 시도 시 고개 젓는 흔들림 피드백) */
  min?: number;
  /** 최대 허용값 (기본값 9999) */
  max?: number;
  /** compact: /admin/production 테이블용, jumbo: /field/work 장갑 터치용 */
  size?: 'compact' | 'jumbo';
  /** 전체 비활성화 여부 */
  disabled?: boolean;
  /** 접근성 그룹 라벨 (한영 병기 권장) */
  ariaLabel?: string;
  /** 추가 클래스 */
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * 굴러가는 수량 스테퍼 (#018 포팅)
 * - 더하기/빼기 클릭 시 주행거리계처럼 숫자가 회전하며 증감합니다.
 * - min(기본 0) 이하로 감소를 시도하면 실제 차감을 막고 원본 #018의 고개 젓는 흔들림(u018-no) 모션을 재생합니다.
 */
export function LucianStepper({
  value,
  onIncrement,
  onDecrement,
  min = 0,
  max = 9999,
  size = 'compact',
  disabled = false,
  ariaLabel = '수량 조절 (Quantity Stepper)',
  className = '',
}: LucianStepperProps) {
  const stepRef = useRef<HTMLDivElement>(null);

  const safeVal = Math.max(0, Math.min(9999, Math.round(Number.isFinite(value) ? value : 0)));
  const thousands = Math.floor(safeVal / 1000) % 10;
  const hundreds = Math.floor(safeVal / 100) % 10;
  const tens = Math.floor(safeVal / 10) % 10;
  const ones = safeVal % 10;

  const triggerShake = useCallback(() => {
    const el = stepRef.current;
    if (!el) return;
    el.classList.remove('is-shake');
    // 강제 리플로우로 연속 클릭 시에도 흔들림 애니메이션이 즉시 재시작되도록 보장
    void el.offsetWidth;
    el.classList.add('is-shake');
  }, []);

  const handleDecrement = useCallback(
    (e?: React.SyntheticEvent) => {
      e?.stopPropagation();
      if (disabled) return;
      if (safeVal <= min) {
        triggerShake();
        return;
      }
      onDecrement();
    },
    [disabled, min, onDecrement, safeVal, triggerShake]
  );

  const handleIncrement = useCallback(
    (e?: React.SyntheticEvent) => {
      e?.stopPropagation();
      if (disabled) return;
      if (safeVal >= max) {
        triggerShake();
        return;
      }
      onIncrement();
    },
    [disabled, max, onIncrement, safeVal, triggerShake]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleIncrement();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleDecrement();
      }
    },
    [disabled, handleDecrement, handleIncrement]
  );

  const isAtMin = safeVal <= min;
  const isAtMax = safeVal >= max;

  return (
    <div className={`ux u018 ${size === 'jumbo' ? 'is-jumbo' : ''} ${className}`.trim()}>
      <div
        ref={stepRef}
        className={`u018-step ${disabled ? 'is-disabled' : ''}`.trim()}
        role="group"
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        onAnimationEnd={() => stepRef.current?.classList.remove('is-shake')}
      >
        <button
          className="u018-b mi"
          type="button"
          disabled={disabled}
          aria-disabled={isAtMin}
          aria-label="1 감소 (Decrease by 1)"
          onClick={handleDecrement}
        >
          {size === 'jumbo' ? (
            <span>−1</span>
          ) : (
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 10h10" />
            </svg>
          )}
        </button>

        <span className="u018-num" aria-live="polite" aria-atomic="true">
          <span className="u018-sr">{safeVal} Bales</span>
          <span
            className={`u018-col ${safeVal < 1000 ? 'is-hide' : ''}`.trim()}
            aria-hidden="true"
            style={{ '--d': thousands } as React.CSSProperties}
          >
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
          <span
            className={`u018-col ${safeVal < 100 ? 'is-hide' : ''}`.trim()}
            aria-hidden="true"
            style={{ '--d': hundreds } as React.CSSProperties}
          >
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
          <span
            className={`u018-col ${safeVal < 10 ? 'is-hide' : ''}`.trim()}
            aria-hidden="true"
            style={{ '--d': tens } as React.CSSProperties}
          >
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
          <span
            className="u018-col"
            aria-hidden="true"
            style={{ '--d': ones } as React.CSSProperties}
          >
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        </span>

        <button
          className="u018-b pl"
          type="button"
          disabled={disabled}
          aria-disabled={isAtMax}
          aria-label="1 증가 (Increase by 1)"
          onClick={handleIncrement}
        >
          {size === 'jumbo' ? (
            <span>+1</span>
          ) : (
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 5v10M5 10h10" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
