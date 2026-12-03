// Lucian UX/UI Prompt #098 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#098
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import './LucianRollingKpi.css';

export type LucianKpiTone = 'blue' | 'emerald' | 'amber' | 'slate';

export interface LucianRollingKpiProps {
  /** 한영 병기 지표 제목 (예: '금일 총 생산 (Today Bales)') */
  label: string;
  /** 표시할 숫자 또는 포맷된 문자열 (예: 1284, '₩48,250,000', '125 kg') */
  value: string | number;
  /** 하단 보조 설명 문구 */
  subtext?: string;
  /** 상태/증감 배지 텍스트 (예: '+12 Bales', '오차 2 Bales (Mismatch)') */
  trendLabel?: string;
  /** 강조 색상 톤 */
  tone?: LucianKpiTone;
  /** 우측 상단 선택 아이콘 */
  icon?: React.ReactNode;
  /** 추가 래퍼 클래스 */
  className?: string;
}

interface ParsedCharToken {
  type: 'digit' | 'symbol';
  char: string;
  key: string;
  staggerIndex: number;
  isUnitSuffix: boolean;
}

/**
 * 개별 숫자 기둥(0~9): 마운트 직후 및 숫자 변경 시 바뀐 자리만 주행거리계처럼 회전합니다.
 */
function OdometerColumn({
  digit,
  staggerIndex,
  reducedMotion,
}: {
  digit: number;
  staggerIndex: number;
  reducedMotion: boolean;
}) {
  const [shownDigit, setShownDigit] = useState<number>(() => (reducedMotion ? digit : 0));

  useEffect(() => {
    if (reducedMotion) {
      setShownDigit(digit);
      return;
    }
    const frameId = window.requestAnimationFrame(() => {
      setShownDigit(digit);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [digit, reducedMotion]);

  return (
    <span
      className="u098-col"
      aria-hidden="true"
      style={
        {
          '--d': shownDigit,
          '--i': staggerIndex,
        } as React.CSSProperties
      }
    >
      <span>0</span>
      <span>1</span>
      <span>2</span>
      <span>3</span>
      <span>4</span>
      <span>5</span>
      <span>6</span>
      <span>7</span>
      <span>8</span>
      <span>9</span>
    </span>
  );
}

/**
 * 자리마다 굴러가는 실시간 지표 카드 (#098 포팅)
 * - 원본 #098의 마스크 그라데이션과 cubic-bezier(.3, 1.25, .5, 1) 주행거리계 이징을 보존하면서,
 *   ERP 상단 그리드 및 375px 모바일 폭에 맞춰 유동 폭(Fluid Width)으로 적응시켰습니다.
 */
export function LucianRollingKpi({
  label,
  value,
  subtext,
  trendLabel,
  tone = 'blue',
  icon,
  className = '',
}: LucianRollingKpiProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const formattedText = useMemo(() => {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value.toLocaleString('ko-KR') : '0';
    }
    return String(value ?? '0');
  }, [value]);

  // 오른쪽 끝 자리(일의 자리, 십의 자리...) 기준으로 안정된 key를 부여해 자릿수가 늘어나도 기존 기둥의 모션이 자연스럽게 이어지도록 설계
  const tokens = useMemo<ParsedCharToken[]>(() => {
    const chars = Array.from(formattedText);
    const totalDigits = chars.filter((ch) => /\d/.test(ch)).length;
    let seenDigits = 0;
    let seenAnyDigit = false;

    return chars.map((ch, idx) => {
      if (/\d/.test(ch)) {
        const placeFromRight = totalDigits - 1 - seenDigits;
        const staggerIndex = seenDigits;
        seenDigits += 1;
        seenAnyDigit = true;
        return {
          type: 'digit',
          char: ch,
          key: `d-${placeFromRight}`,
          staggerIndex,
          isUnitSuffix: false,
        };
      }
      // 숫자 뒤에 붙는 단위(kg, Bales, %, 원 등)는 작고 단정한 보조 타이포(.sm)로 렌더링
      const isPunctuation = ch === ',' || ch === '.' || ch === '-' || ch === '+' || ch === '₩' || ch === '$';
      const isUnitSuffix = seenAnyDigit && !isPunctuation && ch.trim().length > 0;
      return {
        type: 'symbol',
        char: ch,
        key: `s-${idx}-${ch}`,
        staggerIndex: idx,
        isUnitSuffix,
      };
    });
  }, [formattedText]);

  const isDense = formattedText.length >= 11;
  const isNegativeOrWarn =
    tone === 'amber' ||
    (trendLabel ? /^[-−]|오차|부족|Mismatch|Low/i.test(trendLabel.trim()) : false);

  return (
    <article
      className={`ux u098 ${isDense ? 'is-dense' : ''} ${className}`.trim()}
      data-tone={tone}
    >
      <div className="u098-h">
        <span className="u098-live" aria-hidden="true" />
        <span className="u098-tt" title={label}>
          {label}
        </span>
        {icon ? (
          <span className="u098-ic" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>

      <div className="u098-num" role="img" aria-label={`${label}: ${formattedText}`}>
        {tokens.map((tk) =>
          tk.type === 'digit' ? (
            <OdometerColumn
              key={tk.key}
              digit={Number(tk.char)}
              staggerIndex={tk.staggerIndex}
              reducedMotion={reducedMotion}
            />
          ) : (
            <span
              key={tk.key}
              className={`u098-sym ${tk.isUnitSuffix ? 'sm' : ''}`.trim()}
              aria-hidden="true"
            >
              {tk.char}
            </span>
          )
        )}
      </div>

      {(trendLabel || subtext) && (
        <div className="u098-dl">
          {trendLabel ? (
            <span className={`u098-bd ${isNegativeOrWarn ? 'dn' : ''}`.trim()}>
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <path d="M5 1.5L9 7.5H1z" />
              </svg>
              <b>{trendLabel}</b>
            </span>
          ) : null}
          {subtext ? <span className="u098-sub">{subtext}</span> : null}
        </div>
      )}

      <span className="u098-glow" aria-hidden="true" />
    </article>
  );
}
