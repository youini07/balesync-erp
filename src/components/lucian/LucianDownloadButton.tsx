// Lucian UX/UI Prompt #004 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#004
'use client';

import React, { useEffect, useRef, useState } from 'react';
import './LucianDownloadButton.css';

export interface LucianDownloadButtonProps {
  label: string;
  doneLabel?: string;
  onDownload: () => Promise<void> | void;
}

type DownloadState = 'idle' | 'run' | 'fold' | 'done';

/**
 * 진행률 다운로드 버튼 (#004 포팅)
 * - 동적 임포트(xlsx) 엑셀 생성 중 진행 바 -> 원형 민트 체크 -> 저장 완료 상태로 부드럽게 전환됩니다.
 */
export function LucianDownloadButton({
  label,
  doneLabel = '저장 완료',
  onDownload,
}: LucianDownloadButtonProps) {
  const [state, setState] = useState<DownloadState>('idle');
  const [progress, setProgress] = useState(0);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);

  const clearAll = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => clearAll, []);

  const handleClick = async () => {
    if (state !== 'idle') return;
    clearAll();

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setState('run');
    setProgress(0.15);

    const startTime = performance.now();
    const minVisualMs = reduced ? 120 : 620;

    // 진행률 애니메이션 시작과 동시에 실제 엑셀 비동기 생성 실행
    const animate = (now: number) => {
      const ratio = Math.min(0.92, (now - startTime) / minVisualMs);
      setProgress(ratio);
      if (ratio < 0.92) {
        rafRef.current = window.requestAnimationFrame(animate);
      }
    };
    rafRef.current = window.requestAnimationFrame(animate);

    try {
      await onDownload();
    } finally {
      const elapsed = performance.now() - startTime;
      const waitMs = Math.max(0, minVisualMs - elapsed);

      const t1 = window.setTimeout(() => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        setProgress(1);
        setState('fold');

        const t2 = window.setTimeout(() => {
          setState('done');
        }, reduced ? 60 : 420);

        const t3 = window.setTimeout(() => {
          setState('idle');
          setProgress(0);
        }, reduced ? 1200 : 2200);

        timersRef.current.push(t2, t3);
      }, waitMs);

      timersRef.current.push(t1);
    }
  };

  return (
    <div className="ux u004" data-state={state}>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label={label}
        className="u004-btn"
        style={{ ['--p' as string]: progress.toFixed(4) }}
      >
        <span className="u004-track" aria-hidden="true">
          <span className="u004-bar" />
        </span>

        <span className="u004-idle" aria-hidden="true">
          <span className="u004-arw">
            <svg viewBox="0 0 24 24">
              <g className="u004-a">
                <path d="M12 4.5v11M7 11l5 5 5-5" />
              </g>
              <path d="M5 19.5h14" />
            </svg>
          </span>
          <b>{label}</b>
        </span>

        <span className="u004-run" aria-hidden="true">
          <b>{Math.round(progress * 100)}%</b>
          <small>생성 중</small>
        </span>

        <span className="u004-ok" aria-hidden="true">
          <i>
            <svg viewBox="0 0 16 16">
              <path d="M3.5 8.4l3 3 6-6.4" />
            </svg>
          </i>
          <span>{doneLabel}</span>
        </span>
      </button>
    </div>
  );
}
