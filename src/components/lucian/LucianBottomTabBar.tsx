// Lucian UX/UI Prompt #041 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#041
'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import './LucianBottomTabBar.css';

export interface LucianBottomTabItem {
  id: string;
  /** 한영 병기 탭 라벨 (예: '베일 수량 카운터 (Bale Counter)') */
  label: string;
  /** 선택적 수량/건수 배지 */
  badge?: string | number;
  /** 탭 아이콘 노드 (Lucide 아이콘 또는 SVG) */
  icon: React.ReactNode;
}

export interface LucianBottomTabBarProps {
  tabs: LucianBottomTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * 홈 파인 하단 탭 바 (#041 포팅)
 * - 선택된 탭 위로 원형 버블이 솟아오르며, 탭 바 상단의 radial-gradient 마스크 파인 홈(--x)과
 *   버블이 물리 스프링 루프(a = (target - x) * 0.16 - v * 0.42)로 함께 미끄러집니다.
 */
export function LucianBottomTabBar({
  tabs,
  activeId,
  onChange,
  ariaLabel = '현장 작업 모드 전환 (Field Work Mode Tabs)',
  className = '',
}: LucianBottomTabBarProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const physicsRef = useRef<{ x: number; v: number; target: number; raf: number; init: boolean }>({
    x: 0,
    v: 0,
    target: 0,
    raf: 0,
    init: false,
  });

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeId)
  );

  const computeCenter = useCallback((idx: number): number | null => {
    const btn = btnRefs.current[idx];
    const li = btn?.parentElement;
    if (!btn || !li) return null;
    return li.offsetLeft + btn.offsetWidth / 2;
  }, []);

  const moveNotchTo = useCallback(
    (idx: number, instant: boolean) => {
      const root = rootRef.current;
      const nextTarget = computeCenter(idx);
      if (!root || nextTarget === null) return;

      const state = physicsRef.current;
      state.target = nextTarget;

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (instant || reduced || !state.init) {
        if (state.raf) {
          cancelAnimationFrame(state.raf);
          state.raf = 0;
        }
        state.x = nextTarget;
        state.v = 0;
        state.init = true;
        root.style.setProperty('--x', `${nextTarget.toFixed(2)}px`);
        return;
      }

      const step = () => {
        const el = rootRef.current;
        if (!el) {
          state.raf = 0;
          return;
        }
        const accel = (state.target - state.x) * 0.16 - state.v * 0.42;
        state.v += accel;
        state.x += state.v;
        el.style.setProperty('--x', `${state.x.toFixed(2)}px`);

        if (Math.abs(state.target - state.x) > 0.3 || Math.abs(state.v) > 0.3) {
          state.raf = requestAnimationFrame(step);
        } else {
          state.x = state.target;
          state.v = 0;
          el.style.setProperty('--x', `${state.x.toFixed(2)}px`);
          state.raf = 0;
        }
      };

      if (!state.raf) {
        state.raf = requestAnimationFrame(step);
      }
    },
    [computeCenter]
  );

  useEffect(() => {
    moveNotchTo(activeIndex, !physicsRef.current.init);
  }, [activeIndex, tabs.length, moveNotchTo]);

  useEffect(() => {
    const root = rootRef.current;
    const phys = physicsRef.current;
    if (!root) return undefined;

    let ro: ResizeObserver | null = null;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => {
        moveNotchTo(activeIndex, true);
      });
      ro.observe(root);
    }

    return () => {
      if (ro) ro.disconnect();
      if (phys.raf) {
        cancelAnimationFrame(phys.raf);
        phys.raf = 0;
      }
    };
  }, [activeIndex, moveNotchTo]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const n = tabs.length;
    if (n === 0) return;
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;

    e.preventDefault();
    const nextIdx = (activeIndex + delta + n) % n;
    const nextTab = tabs[nextIdx];
    if (nextTab) {
      onChange(nextTab.id);
      btnRefs.current[nextIdx]?.focus({ preventScroll: true });
    }
  };

  return (
    <div ref={rootRef} className={`ux u041 ${className}`.trim()}>
      <span className="u041-shadow" aria-hidden="true" />
      <div className="u041-bar" aria-hidden="true" />
      <span className="u041-bub" aria-hidden="true" />

      <ul
        className="u041-tabs"
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
      >
        {tabs.map((tab, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <li key={tab.id} role="none">
              <button
                ref={(el) => {
                  btnRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                className="u041-tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onChange(tab.id)}
              >
                <span className="u041-ic" aria-hidden="true">
                  {tab.icon}
                </span>
                {tab.badge !== undefined && tab.badge !== '' ? (
                  <em className="u041-bd">{tab.badge}</em>
                ) : null}
                <span className="u041-lab" title={tab.label}>
                  {tab.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
