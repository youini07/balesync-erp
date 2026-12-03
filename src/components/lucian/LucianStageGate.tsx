// Lucian UX/UI Prompt #189 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#189
'use client';

import React, { useCallback, useRef } from 'react';
import './LucianStageGate.css';

export type ShipmentGateStatus = 'PREPARING' | 'OUTBOUND' | 'SHIPPED';

export interface LucianStageGateProps {
  /** 현재 선적 상태 (PREPARING -> OUTBOUND -> SHIPPED) */
  status: ShipmentGateStatus;
  /** 원클릭 상태 변경 콜백 (stock_ledger 차감/복원 멱등성 엔진과 직결) */
  onStatusChange: (next: ShipmentGateStatus) => void;
  /** 비활성화 여부 */
  disabled?: boolean;
  /** 추가 클래스 */
  className?: string;
}

interface StageMeta {
  id: ShipmentGateStatus;
  stepTag: string;
  ko: string;
  en: string;
  fullLabel: string;
  ledgerHint: string;
  promoteLabel: string;
  next: ShipmentGateStatus;
}

const STAGES: StageMeta[] = [
  {
    id: 'PREPARING',
    stepTag: 'STEP 1',
    ko: '출고준비',
    en: '(Preparing)',
    fullLabel: '출고준비 (Preparing)',
    ledgerHint: '상차 대기 · 창고 재고 미차감 (Stock Held)',
    promoteLabel: '당일 출고완료로 승격 (Outbound) →',
    next: 'OUTBOUND',
  },
  {
    id: 'OUTBOUND',
    stepTag: 'STEP 2',
    ko: '당일 출고완료',
    en: '(Outbound)',
    fullLabel: '당일 출고완료 (Outbound)',
    ledgerHint: '출고 원장 1회 반영 · 창고 재고 차감됨 (Stock Deducted)',
    promoteLabel: '선적완료 확정 (Confirm Shipped) →',
    next: 'SHIPPED',
  },
  {
    id: 'SHIPPED',
    stepTag: 'STEP 3',
    ko: '선적완료',
    en: '(Shipped)',
    fullLabel: '선적완료 (Shipped)',
    ledgerHint: '수출 선적 확정 · 중복 차감 없음 (Ledger Locked)',
    promoteLabel: '↺ 출고준비로 복원 (Reset to Preparing)',
    next: 'PREPARING',
  },
];

/**
 * 환경 승격 게이트 기반 선적 3단계 파이프라인 스위치 (#189 포팅)
 * - 개별 단계 포털을 직접 클릭하거나 하단 승격 버튼을 눌러 원클릭으로 선적 상태를 전환합니다.
 * - orchestration.md 규칙에 따라 OUTBOUND->PREPARING 복원 시에도 즉시 콜백을 호출합니다.
 */
export function LucianStageGate({
  status,
  onStatusChange,
  disabled = false,
  className = '',
}: LucianStageGateProps) {
  const portalRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.id === status)
  );
  const currentStage = STAGES[activeIdx] ?? STAGES[0];

  const selectStage = useCallback(
    (nextStatus: ShipmentGateStatus, focusPortal = false) => {
      if (disabled) return;
      const targetIdx = STAGES.findIndex((s) => s.id === nextStatus);
      const btn = portalRefs.current[targetIdx];

      if (btn && typeof btn.animate === 'function') {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced) {
          btn.animate(
            [
              { transform: 'translateY(-1px) scale(0.97)' },
              { transform: 'translateY(-6px) scale(1.02)' },
              { transform: 'translateY(-4px) scale(1)' },
            ],
            { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' }
          );
        }
      }

      if (focusPortal && btn) {
        btn.focus({ preventScroll: true });
      }

      if (nextStatus !== status) {
        onStatusChange(nextStatus);
      }
    },
    [disabled, onStatusChange, status]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = STAGES[(activeIdx + 1) % STAGES.length];
      if (next) selectStage(next.id, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = STAGES[(activeIdx - 1 + STAGES.length) % STAGES.length];
      if (prev) selectStage(prev.id, true);
    }
  };

  // 파이프라인 연결선(left: 16% ~ right: 16%, 총 폭 68%) 진행 비율
  const progressWidth = activeIdx === 0 ? '0%' : activeIdx === 1 ? '34%' : '68%';

  return (
    <div
      className={`ux u189 ${className}`.trim()}
      data-stage={status}
      data-state={`environment-${activeIdx}`}
      style={{ '--u189-prog': progressWidth } as React.CSSProperties}
    >
      <div
        className="environments"
        role="radiogroup"
        aria-label="선적 진행 단계 (Shipment Stage Gate)"
        onKeyDown={handleKeyDown}
      >
        {STAGES.map((stage, idx) => {
          const isCurrent = idx === activeIdx;
          const isDone = idx < activeIdx;
          return (
            <div
              key={stage.id}
              className={`env ${isCurrent ? 'on' : ''} ${isDone ? 'is-done' : ''}`.trim()}
            >
              <button
                ref={(el) => {
                  portalRefs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isCurrent}
                aria-label={stage.fullLabel}
                tabIndex={isCurrent ? 0 : -1}
                disabled={disabled}
                className="portal"
                onClick={(e) => {
                  e.stopPropagation();
                  selectStage(stage.id);
                }}
              >
                <span className="portal-kicker">
                  {isDone ? '✓ DONE' : stage.stepTag}
                </span>
                <span className="portal-ko">{stage.ko}</span>
                <span className="portal-en">{stage.en}</span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="gate-footer">
        <span className="ledger-hint">{currentStage.ledgerHint}</span>
        <button
          type="button"
          className="promote"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            selectStage(currentStage.next);
          }}
        >
          {currentStage.promoteLabel}
        </button>
      </div>
    </div>
  );
}
