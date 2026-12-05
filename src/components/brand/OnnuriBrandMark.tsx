'use client';

import React from 'react';

export interface OnnuriBrandMarkProps {
  /** 아이콘 규격 (sm: 28px, md: 34px, lg: 44px) */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-7 h-7 rounded-[8px]',
  md: 'w-8 h-8 rounded-[9px]',
  lg: 'w-11 h-11 rounded-[12px]',
} as const;

/**
 * 온누리엘디 무역 (Onnuri LD Trading) 전용 기하학 브랜드 심볼
 * - 수출 컨테이너/베일 결속선을 연상시키는 절제된 LD 모노그램 엠블럼
 * - 라이트/다크 모드 모두에서 고대비로 또렷하게 보이도록 설계했습니다.
 */
export function OnnuriBrandMark({
  size = 'md',
  className = '',
}: OnnuriBrandMarkProps) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
      style={{
        background: '#0F172A',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        className="w-[72%] h-[72%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 외곽 정밀 프레임 (수출 봉인 씰) */}
        <rect
          x="2.5"
          y="2.5"
          width="27"
          height="27"
          rx="6"
          stroke="#3B82F6"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        {/* 좌측 L (LD 무역 모노그램) */}
        <path
          d="M9 9.5V21.5H15.2"
          stroke="#F8FAFC"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* 우측 D */}
        <path
          d="M17.8 9.5H20.4C22.9 9.5 24.4 11.4 24.4 15.5C24.4 19.6 22.9 21.5 20.4 21.5H17.8V9.5Z"
          stroke="#38BDF8"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* 우상단 수출 포인트 도트 */}
        <circle cx="24.5" cy="7.5" r="1.8" fill="#10B981" />
      </svg>
    </span>
  );
}
