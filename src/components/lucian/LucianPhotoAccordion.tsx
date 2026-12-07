// Lucian UX/UI Prompt #389 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#389
'use client';

import React, { useRef, useState } from 'react';
import './lucian-389.css';

export interface PhotoAccordionPanel {
  id: string;
  step: string;
  title: string;
  description: string;
  badge: string;
  imageSrc: string;
  fallbackGradient: string;
  imageAlt: string;
  targetHref?: string;
}

export interface LucianPhotoAccordionProps {
  panels: PhotoAccordionPanel[];
  ariaLabel?: string;
  onSelectPanelCta?: (panel: PhotoAccordionPanel) => void;
}

/**
 * Lucian #389 옆으로 펼쳐지는 사진 패널 — 온누리LD무역 5단계 현장·선적 쇼케이스
 * - 커서를 올리거나 탭/방향키(←/→)로 이동하면 해당 공정 사진 띠가 부드럽게 확장됩니다.
 */
export function LucianPhotoAccordion({
  panels,
  ariaLabel = '공장 선별 및 수출 공정 사진',
  onSelectPanelCta,
}: LucianPhotoAccordionProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const isPrev = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!isNext && !isPrev) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(panels.length - 1, idx + (isNext ? 1 : -1)));
    setActiveIdx(next);
    btnRefs.current[next]?.focus();
  };

  return (
    <div className="ux u389" role="group" aria-label={ariaLabel}>
      {panels.map((panel, idx) => {
        const isOpen = idx === activeIdx;
        const imgFailed = Boolean(brokenImages[panel.id]);
        return (
          <button
            key={panel.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            className={`u389-p ${isOpen ? 'on' : ''}`}
            style={{ '--bg': panel.fallbackGradient } as React.CSSProperties}
            aria-expanded={isOpen}
            onPointerEnter={() => setActiveIdx(idx)}
            onFocus={() => setActiveIdx(idx)}
            onClick={() => {
              if (isOpen && onSelectPanelCta) {
                onSelectPanelCta(panel);
              } else {
                setActiveIdx(idx);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {!imgFailed && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={panel.imageSrc}
                alt={panel.imageAlt}
                className="u389-img"
                loading="lazy"
                onError={() =>
                  setBrokenImages((prev) => ({ ...prev, [panel.id]: true }))
                }
              />
            )}
            <span className="u389-step">{panel.step}</span>
            <span className="u389-lb">{panel.title}</span>
            <span className="u389-ds">
              <span>{panel.description}</span>
              <i>{panel.badge}</i>
            </span>
          </button>
        );
      })}
    </div>
  );
}
