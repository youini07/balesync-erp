// Lucian UX/UI Prompt #472 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#472
'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import './LucianProportionBar.css';

export interface LucianProportionSegment {
  key: string;
  /** 한영 병기 카테고리명 (예: '바지 (Pants & Skirts)') */
  label: string;
  /** 비중 계산용 수치 (예: 현재고 베일 수량 또는 자산 가치) */
  value: number;
  /** 호버 시 노출할 포맷 문자열 (예: '412 Bales · ₩34,200,000') */
  subLabel?: string;
  /** 세그먼트 컬러 HEX / CSS 변수 */
  color: string;
}

export interface LucianProportionBarProps {
  /** 섹션 제목 (예: '카테고리별 재고 비중 (Inventory Share by Category)') */
  title: string;
  /** 기본 우측 요약 텍스트 (예: '총 1,420 Bales 보관 중 (Total In Stock)') */
  totalLabel: string;
  /** 7대 카테고리 세그먼트 배열 */
  segments: LucianProportionSegment[];
  /** 범례 또는 세그먼트 클릭 시 필터 연동 콜백 (선택) */
  onSegmentSelect?: (key: string) => void;
  /** 추가 클래스 */
  className?: string;
}

/**
 * 저장 공간 미터 기반 카테고리 비중 바 (#472 포팅)
 * - 화면 진입 시 세그먼트들이 순차적으로 자라나며, 세그먼트나 범례에 호버/포커스하면
 *   해당 카테고리만 통통하게 부풀어 오르고 상단 요약 자리에 상세 수치·비율이 스왑됩니다.
 */
export function LucianProportionBar({
  title,
  totalLabel,
  segments,
  onSegmentSelect,
  className = '',
}: LucianProportionBarProps) {
  const headingId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLUListElement>(null);
  const detailRef = useRef<HTMLParagraphElement>(null);

  const [entered, setEntered] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const prevIndexRef = useRef<number>(-1);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    if (!('IntersectionObserver' in window)) {
      setEntered(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          setEntered(true);
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const computed = useMemo(() => {
    const safeSegments = segments.map((s) => ({
      ...s,
      safeValue: Math.max(0, Number.isFinite(s.value) ? s.value : 0),
    }));
    const total = safeSegments.reduce((acc, cur) => acc + cur.safeValue, 0);

    return {
      total,
      items: safeSegments.map((s) => {
        const ratio = total > 0 ? (s.safeValue / total) * 100 : 0;
        const pctLabel =
          total > 0
            ? ratio > 0 && ratio < 1
              ? `${ratio.toFixed(1)}%`
              : `${Math.round(ratio)}%`
            : '0%';
        return {
          ...s,
          widthPct: `${ratio.toFixed(2)}%`,
          pctLabel,
          displayValue: s.subLabel ?? `${s.safeValue.toLocaleString('ko-KR')} Bales`,
        };
      }),
    };
  }, [segments]);

  const highlight = useCallback((nextIdx: number) => {
    setActiveIndex((prev) => {
      if (prev === nextIdx) return prev;
      prevIndexRef.current = prev;
      if (prev >= 0 && nextIdx >= 0 && detailRef.current) {
        detailRef.current.classList.remove('is-tick');
        void detailRef.current.offsetWidth;
        detailRef.current.classList.add('is-tick');
      }
      return nextIdx;
    });
  }, []);

  const activeItem = activeIndex >= 0 ? computed.items[activeIndex] : undefined;

  return (
    <div
      ref={rootRef}
      className={`ux u472 ${entered ? 'is-in' : ''} ${activeIndex >= 0 ? 'is-hl' : ''} ${className}`.trim()}
    >
      <section className="u472-c" aria-labelledby={headingId}>
        <div className="u472-hd">
          <h3 id={headingId}>{title}</h3>
          <div className="u472-sw">
            <p className="u472-us">
              <b>{totalLabel}</b>
            </p>
            <p ref={detailRef} className="u472-si" aria-hidden={activeIndex < 0}>
              <i
                style={{
                  backgroundColor: activeItem?.color ?? 'var(--ux-accent)',
                }}
              />
              <span className="u472-tl">{activeItem?.label ?? ''}</span>
              <b className="u472-tv">{activeItem?.displayValue ?? ''}</b>
              <em className="u472-tp">{activeItem ? `· ${activeItem.pctLabel}` : ''}</em>
            </p>
          </div>
        </div>

        <div
          className="u472-bar"
          aria-hidden="true"
          onPointerLeave={() => {
            if (!legendRef.current?.contains(document.activeElement)) {
              highlight(-1);
            }
          }}
        >
          {computed.total > 0 ? (
            computed.items.map((item, idx) =>
              item.safeValue > 0 ? (
                <span
                  key={item.key}
                  className={`u472-s is-nonzero ${activeIndex === idx ? 'is-on' : ''}`.trim()}
                  style={
                    {
                      '--u472-i': idx,
                      '--u472-w': item.widthPct,
                      '--u472-c': item.color,
                    } as React.CSSProperties
                  }
                  onPointerEnter={() => highlight(idx)}
                  onClick={() => {
                    highlight(idx);
                    onSegmentSelect?.(item.key);
                  }}
                />
              ) : null
            )
          ) : (
            <span
              className="u472-s"
              data-k="empty"
              style={
                {
                  '--u472-i': 0,
                  '--u472-c': 'var(--ux-surface-3)',
                } as React.CSSProperties
              }
            />
          )}
        </div>

        <ul ref={legendRef} className="u472-lg">
          {computed.items.map((item, idx) => (
            <li key={item.key}>
              <button
                type="button"
                className={activeIndex === idx ? 'is-on' : ''}
                style={{ '--u472-c': item.color } as React.CSSProperties}
                onPointerEnter={() => highlight(idx)}
                onPointerLeave={(e) => {
                  if (document.activeElement !== e.currentTarget) {
                    highlight(-1);
                  }
                }}
                onFocus={() => highlight(idx)}
                onBlur={() => highlight(-1)}
                onClick={() => {
                  highlight(idx);
                  onSegmentSelect?.(item.key);
                }}
              >
                <i aria-hidden="true" />
                <span className="u472-nm">{item.label}</span>
                <span className="u472-pct">{item.pctLabel}</span>
                <span className="u472-sr"> {item.displayValue}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
