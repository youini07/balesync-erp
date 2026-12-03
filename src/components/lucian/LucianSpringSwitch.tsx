// Lucian UX/UI Prompt #433 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#433
'use client';

import React, { useId, useState } from 'react';
import './LucianSpringSwitch.css';

export interface LucianSpringSwitchProps {
  /** 스위치 체크 상태 */
  checked: boolean;
  /** 토글 변경 핸들러 */
  onChange: (checked: boolean) => void;
  /** 한영 병기 라벨 (예: '재고 보유 품목만 보기 (In-Stock Only)') */
  label: string;
  /** 선택적 보조 설명 */
  description?: string;
  /** 비활성화 여부 */
  disabled?: boolean;
  /** 추가 클래스 */
  className?: string;
}

/**
 * 탄성 스위치 (#433 포팅)
 * - 누르고 있는 동안 손잡이가 말랑하게 늘어났다가 놓는 순간 cubic-bezier(.3, 1.5, .5, 1) 스프링으로 미끄러집니다.
 * - Tab 초점 링과 Space 키보드 조작을 지원합니다.
 */
export function LucianSpringSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className = '',
}: LucianSpringSwitchProps) {
  const inputId = useId();
  const [pressing, setPressing] = useState(false);

  return (
    <div className={`ux u433 ${className}`.trim()}>
      <label
        htmlFor={inputId}
        className={`u433-row u433-sw-row ${pressing && !disabled ? 'is-press' : ''} ${
          disabled ? 'is-disabled' : ''
        }`.trim()}
        onPointerDown={(e) => {
          if (!disabled && e.button === 0) setPressing(true);
        }}
        onPointerUp={() => setPressing(false)}
        onPointerLeave={() => setPressing(false)}
        onPointerCancel={() => setPressing(false)}
      >
        <span className="u433-txt">
          <span className="u433-lbl">{label}</span>
          {description ? <small className="u433-desc">{description}</small> : null}
        </span>
        <input
          id={inputId}
          className="u433-in"
          type="checkbox"
          role="switch"
          aria-checked={checked}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          onKeyDown={(e) => {
            if (!disabled && e.key === ' ') setPressing(true);
          }}
          onKeyUp={() => setPressing(false)}
          onBlur={() => setPressing(false)}
        />
        <span className="u433-sw" aria-hidden="true" />
      </label>
    </div>
  );
}
