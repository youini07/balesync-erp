// Lucian UX/UI Prompt #425 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#425
'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import './lucian-425.css';

export interface LucianCtaCardProps {
  eyebrow: string;
  headline: string;
  description: string;
  primaryLabel: string;
  onPrimaryClick: () => void;
  secondaryLabel: string;
  secondaryHref: string;
}

/**
 * Lucian #425 CTA 카드 — 포인터 추적 글로우 + 빛줄기 셔머 버튼 + 탄성 스프링 모션 보존
 * - 온누리LD무역 공식 딥 차콜 × 샴페인 골드 브랜드 팔레트로 적용했습니다.
 */
export function LucianCtaCard({
  eyebrow,
  headline,
  description,
  primaryLabel,
  onPrimaryClick,
  secondaryLabel,
  secondaryHref,
}: LucianCtaCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };

  return (
    <div className="ux u425">
      <section ref={cardRef} className="u425-cd" onPointerMove={handlePointerMove}>
        <i className="b b1" aria-hidden="true" />
        <i className="b b2" aria-hidden="true" />
        <span className="u425-gl" aria-hidden="true" />
        <span className="u425-eyebrow">{eyebrow}</span>
        <h2>{headline}</h2>
        <p className="u425-desc">{description}</p>
        <div className="u425-actions">
          <button type="button" className="u425-go" onClick={onPrimaryClick}>
            <span>{primaryLabel}</span>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2.5 6h7M6.5 3l3 3-3 3" />
            </svg>
          </button>
          <Link href={secondaryHref} className="u425-sec">
            {secondaryLabel}
          </Link>
        </div>
      </section>
    </div>
  );
}
