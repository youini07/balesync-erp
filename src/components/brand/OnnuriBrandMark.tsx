'use client';

import React, { useId } from 'react';

export interface OnnuriBrandMarkProps {
  /** 아이콘 규격 (sm: 28px, md: 34px, lg: 44px, xl: 64px) */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-7 h-7 rounded-[7px]',
  md: 'w-[34px] h-[34px] rounded-[9px]',
  lg: 'w-11 h-11 rounded-[12px]',
  xl: 'w-16 h-16 rounded-[16px]',
} as const;

/**
 * 온누리LD무역 (Onnuri LD Trading) 공식 브랜드 마크
 * - 딥 차콜(#2A2A34) 배경 위 브러시드 샴페인 골드 인터로킹 LD 모노그램
 * - PC ERP · 현장 베일 카운터 웹앱 · 직원 전용 웹앱 · Android APK 전역 통일 심볼
 */
export function OnnuriBrandMark({
  size = 'md',
  className = '',
}: OnnuriBrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `onnuri-ld-gold-${uid}`;
  const sheenId = `onnuri-ld-sheen-${uid}`;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${SIZE_MAP[size]} ${className}`}
      style={{
        background: '#2A2A34',
        border: '1px solid rgba(241, 215, 188, 0.22)',
        boxShadow: 'inset 0 1px 0 rgba(255, 242, 226, 0.1)',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 256 256"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="28"
            y1="90"
            x2="228"
            y2="165"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#C8AF99" />
            <stop offset="22%" stopColor="#A1866E" />
            <stop offset="48%" stopColor="#F1D7BC" />
            <stop offset="72%" stopColor="#D7BC9F" />
            <stop offset="88%" stopColor="#A58971" />
            <stop offset="100%" stopColor="#CFB499" />
          </linearGradient>
          <linearGradient
            id={sheenId}
            x1="128"
            y1="54"
            x2="128"
            y2="198"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFF2E2" stopOpacity="0.28" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="100%" stopColor="#4A3828" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <rect width="256" height="256" fill="#2A2A34" />
        <path d="M33 66H59.25V166H138V189.75H33V66Z" fill={`url(#${gradId})`} />
        <path
          d="M109.25 66H161A62 61.875 0 0 1 161 189.75H156.75V166H161A35.75 38.125 0 0 0 161 89.75H136.75V146H109.25V66Z"
          fill={`url(#${gradId})`}
        />
        <path d="M33 66H59.25V166H138V189.75H33V66Z" fill={`url(#${sheenId})`} />
        <path
          d="M109.25 66H161A62 61.875 0 0 1 161 189.75H156.75V166H161A35.75 38.125 0 0 0 161 89.75H136.75V146H109.25V66Z"
          fill={`url(#${sheenId})`}
        />
      </svg>
    </span>
  );
}
