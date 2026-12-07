// Lucian UX/UI Prompt #424 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#424
'use client';

import React, { useId, useRef, useState } from 'react';
import './lucian-424.css';

export interface FaqAccordionItem {
  id: string;
  question: string;
  answer: string;
}

export interface LucianFaqAccordionProps {
  items: FaqAccordionItem[];
  defaultOpenIndex?: number | null;
}

/**
 * Lucian #424 FAQ 아코디언 — 한 번에 하나만 열리며 + → − 스프링 회전 모션을 보존합니다.
 * - 위/아래 방향키, Home, End 키보드 내비게이션을 지원합니다.
 */
export function LucianFaqAccordion({
  items,
  defaultOpenIndex = 0,
}: LucianFaqAccordionProps) {
  const uid = useId().replace(/:/g, '');
  const [openIdx, setOpenIdx] = useState<number | null>(defaultOpenIndex);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const n = items.length;
    const to =
      e.key === 'ArrowDown'
        ? idx + 1
        : e.key === 'ArrowUp'
          ? idx - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    btnRefs.current[(to + n) % n]?.focus();
  };

  return (
    <div className="ux u424">
      <ul className="u424-ls">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          const qId = `${uid}-q${idx}`;
          const aId = `${uid}-a${idx}`;
          return (
            <li key={item.id} className={`u424-it ${isOpen ? 'open' : ''}`}>
              <button
                ref={(el) => {
                  btnRefs.current[idx] = el;
                }}
                id={qId}
                type="button"
                className="u424-q"
                aria-expanded={isOpen}
                aria-controls={aId}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              >
                <span>{item.question}</span>
                <i className="u424-pm" aria-hidden="true" />
              </button>
              <div
                id={aId}
                className="u424-a"
                role="region"
                aria-labelledby={qId}
                aria-hidden={!isOpen}
              >
                <div>
                  <p>{item.answer}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
