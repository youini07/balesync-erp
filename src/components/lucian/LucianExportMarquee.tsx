// Lucian UX/UI Prompt #421 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#421
'use client';

import React, { useEffect, useRef } from 'react';
import './lucian-421.css';

export interface ExportPortTickerItem {
  readonly name: string;
  readonly sub: string;
  readonly styleIdx: number;
}

export interface LucianExportMarqueeProps {
  caption: string;
  items: readonly ExportPortTickerItem[];
  ariaLabel?: string;
}

function PortGlyph({ idx }: { idx: number }) {
  const mod = idx % 4;
  if (mod === 0) {
    return (
      <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="9" r="6.5" />
        <path d="M2.5 9h13M9 2.5a9.5 9.5 0 0 1 0 13M9 2.5a9.5 9.5 0 0 0 0 13" />
      </svg>
    );
  }
  if (mod === 1) {
    return (
      <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3v12M6 6h6M4 11a5 5 0 0 0 10 0" />
        <circle cx="9" cy="3" r="1.2" fill="currentColor" />
      </svg>
    );
  }
  if (mod === 2) {
    return (
      <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 2.5 15 9l-6 6.5L3 9z" />
        <circle cx="9" cy="9" r="1.6" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="5" width="13" height="8" rx="1.2" />
      <path d="M6.5 5v8M11.5 5v8" />
    </svg>
  );
}

/**
 * Lucian #421 고객사 로고 띠 — 온누리LD무역 주요 수출 항구/국가 마퀴
 * - 포인터를 올리면 속도가 부드럽게 감속해 멈추고 가리킨 항구만 선명해집니다.
 */
export function LucianExportMarquee({
  caption,
  items,
  ariaLabel = '주요 수출 항구',
}: LucianExportMarqueeProps) {
  const mqRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const firstListRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const mq = mqRef.current;
    const track = trackRef.current;
    const firstList = firstListRef.current;
    if (!mq || !track || !firstList) return;

    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mql.matches) {
      track.style.transform = 'none';
      return;
    }

    let x = 0;
    let v = 28;
    let target = 28;
    let last = 0;
    let half = firstList.offsetWidth;
    let rafId = 0;

    const onEnter = () => {
      target = 0;
    };
    const onLeave = () => {
      target = 28;
    };

    mq.addEventListener('pointerenter', onEnter);
    mq.addEventListener('pointerleave', onLeave);

    const ro = new ResizeObserver(() => {
      half = firstList.offsetWidth;
    });
    ro.observe(firstList);

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!half) half = firstList.offsetWidth;
      v += (target - v) * Math.min(1, dt * 3.2);
      x -= v * dt;
      if (half > 0 && x <= -half) x += half;
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mq.removeEventListener('pointerenter', onEnter);
      mq.removeEventListener('pointerleave', onLeave);
    };
  }, [items]);

  return (
    <section className="ux u421" aria-label={ariaLabel}>
      <p className="u421-cp">{caption}</p>
      <div className="u421-mq" ref={mqRef}>
        <div className="u421-tr" ref={trackRef}>
          <ul ref={firstListRef} aria-label={ariaLabel}>
            {items.map((item, idx) => (
              <li key={`a-${item.name}`} className={`u421-lg w${item.styleIdx}`}>
                <PortGlyph idx={idx} />
                <span>{item.name}</span>
                <small>{item.sub}</small>
              </li>
            ))}
          </ul>
          <ul aria-hidden="true">
            {items.map((item, idx) => (
              <li key={`b-${item.name}`} className={`u421-lg w${item.styleIdx}`}>
                <PortGlyph idx={idx} />
                <span>{item.name}</span>
                <small>{item.sub}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
