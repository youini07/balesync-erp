// Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039
// Lucian UX/UI Prompt #416 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#416
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './LucianPillTabs.css';

export interface LucianPillTabItem {
  id: string;
  /** 한영 병기 탭 이름 (예: '전체 (All)', '바지 (Pants & Skirts)') */
  label: string;
  /** 품목 수 또는 수량 배지 */
  count?: number;
  /** 카테고리 고유 도트 색상 */
  accentColor?: string;
}

export interface LucianPillTabsProps {
  tabs: LucianPillTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  /** sm: 다수 카테고리 컴팩트 PC용, md: 사무실 PC 기본용, lg: 현장 장갑 터치용 대형 탭 */
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
  className?: string;
}

/**
 * 미끄러지는 알약 탭 (#039 + #416 포팅)
 * - 선택된 탭의 offsetLeft/offsetWidth로 알약 인디케이터가 스프링(--ux-spring) 탄성으로 이동합니다.
 * - 375px 모바일 가로 스크롤 트랙에서도 탭 라벨이 찌그러지지 않으며 선택 탭이 트랙 중앙으로 부드럽게 정렬됩니다.
 */
export function LucianPillTabs({
  tabs,
  activeId,
  onChange,
  size = 'md',
  ariaLabel = '카테고리 필터 (Category Tabs)',
  className = '',
}: LucianPillTabsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMeasuredRef = useRef(false);

  const [pillRect, setPillRect] = useState<{ x: number; w: number; instant: boolean }>({
    x: 5,
    w: 84,
    instant: true,
  });
  const [scrollHints, setScrollHints] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const updateScrollHints = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    const nextLeft = scroller.scrollLeft > 2;
    const nextRight = maxScroll - scroller.scrollLeft > 2;
    setScrollHints((prev) =>
      prev.left === nextLeft && prev.right === nextRight
        ? prev
        : { left: nextLeft, right: nextRight }
    );
  }, []);

  const handleScrollStep = useCallback((dir: -1 | 1) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollBy({
      left: dir * 220,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, []);

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeId)
  );

  const syncPill = useCallback(
    (animate: boolean, scrollCenter: boolean) => {
      const activeBtn = btnRefs.current[activeIndex];
      const scroller = scrollRef.current;
      if (!activeBtn) return;

      const nextX = activeBtn.offsetLeft;
      const nextW = activeBtn.offsetWidth;

      setPillRect({
        x: nextX,
        w: nextW,
        instant: !animate,
      });

      if (scrollCenter && scroller && scroller.scrollWidth > scroller.clientWidth) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const targetLeft = Math.max(
          0,
          nextX - scroller.clientWidth / 2 + nextW / 2
        );
        scroller.scrollTo({
          left: targetLeft,
          behavior: reduced || !animate ? 'auto' : 'smooth',
        });
      }
    },
    [activeIndex]
  );

  useEffect(() => {
    const isFirst = !hasMeasuredRef.current;
    hasMeasuredRef.current = true;
    syncPill(!isFirst, !isFirst);
    updateScrollHints();
  }, [activeIndex, tabs, size, syncPill, updateScrollHints]);

  useEffect(() => {
    const listEl = listRef.current;
    const scrollerEl = scrollRef.current;
    if (!scrollerEl) return;

    const onScroll = () => updateScrollHints();
    scrollerEl.addEventListener('scroll', onScroll, { passive: true });
    updateScrollHints();

    if (!('ResizeObserver' in window)) {
      return () => scrollerEl.removeEventListener('scroll', onScroll);
    }

    const ro = new ResizeObserver(() => {
      syncPill(false, false);
      updateScrollHints();
    });
    if (listEl) ro.observe(listEl);
    ro.observe(scrollerEl);
    return () => {
      scrollerEl.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [syncPill, updateScrollHints]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const n = tabs.length;
    if (n === 0) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (activeIndex + 1) % n;
    else if (e.key === 'ArrowLeft') nextIdx = (activeIndex - 1 + n) % n;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = n - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIdx];
      if (targetTab) {
        onChange(targetTab.id);
        btnRefs.current[nextIdx]?.focus({ preventScroll: true });
      }
    }
  };

  const sizeClass = size === 'lg' ? 'is-lg' : size === 'sm' ? 'is-sm' : '';

  return (
    <div className={`ux u039 ${sizeClass} ${className}`.trim()}>
      {scrollHints.left ? (
        <div className="u039-edge is-left">
          <button
            type="button"
            tabIndex={-1}
            className="u039-arrow"
            onClick={() => handleScrollStep(-1)}
            aria-label="이전 카테고리 보기"
            title="왼쪽으로 스크롤"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      <div ref={scrollRef} className="u039-scroll">
        <div
          ref={listRef}
          className="u039-tabs"
          role="tablist"
          aria-label={ariaLabel}
          onKeyDown={handleKeyDown}
        >
          <span
            className={`u039-pill ${pillRect.instant ? 'is-instant' : ''}`.trim()}
            aria-hidden="true"
            style={
              {
                '--x': `${pillRect.x}px`,
                '--w': `${pillRect.w}px`,
              } as React.CSSProperties
            }
          />
          {tabs.map((tab, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  btnRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                className="u039-tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onChange(tab.id)}
              >
                {tab.accentColor ? (
                  <span
                    className="u039-dot"
                    aria-hidden="true"
                    style={{ '--tab-c': tab.accentColor } as React.CSSProperties}
                  />
                ) : null}
                <span>{tab.label}</span>
                {tab.count !== undefined ? (
                  <span className="u039-badge">{tab.count.toLocaleString('ko-KR')}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {scrollHints.right ? (
        <div className="u039-edge is-right">
          <button
            type="button"
            tabIndex={-1}
            className="u039-arrow"
            onClick={() => handleScrollStep(1)}
            aria-label="다음 카테고리 보기"
            title="오른쪽으로 스크롤"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
