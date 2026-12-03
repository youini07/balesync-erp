// Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './LucianUndoToast.css';

export interface LucianToastItem {
  id: string;
  /** 메인 알림 문구 (예: '마대 표기: LBJ-0 (90kg) → 금일 누적 3개') */
  title: string;
  /** 보조 설명 문구 */
  subtitle?: string;
  /** 품목 코드 배지 (예: 'LBJ-0') */
  badge?: string;
  /** 실행 취소 버튼 노출 여부 (기본값 true) */
  canUndo?: boolean;
}

export interface LucianUndoToastProps {
  /** 표시할 토스트 큐 배열 */
  toasts: LucianToastItem[];
  /** [최근 입력 취소 (Undo)] 클릭 핸들러 */
  onUndo?: (id: string) => void;
  /** 자동 만료 또는 닫기(×/스와이프) 핸들러 */
  onDismiss: (id: string) => void;
  /** 토스트 유지 시간 ms (기본값 4800ms) */
  durationMs?: number;
  /** 추가 클래스 */
  className?: string;
}

interface UndoneGhost {
  id: string;
  title: string;
}

const CARD_H = 66;
const CARD_GAP = 8;
const MAX_VISIBLE = 3;

/**
 * 단일 토스트 카드: 자동 닫힘 타이머 일시정지/재개 및 좌우 스와이프 닫기를 자체 관리합니다.
 */
function ToastCard({
  item,
  stackDepth,
  expanded,
  paused,
  isUndone,
  hasUndoHandler,
  durationMs,
  onUndoTrigger,
  onDismiss,
}: {
  item: LucianToastItem;
  /** 0 = 맨 앞 최신 카드, 1 = 뒤 카드, 2 = 맨 뒤 카드 */
  stackDepth: number;
  expanded: boolean;
  paused: boolean;
  isUndone: boolean;
  hasUndoHandler: boolean;
  durationMs: number;
  onUndoTrigger: (item: LucianToastItem) => void;
  onDismiss: (id: string) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const remainingRef = useRef<number>(isUndone ? 1400 : durationMs);
  const startedAtRef = useRef<number>(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    dx: number;
  }>({ active: false, startX: 0, dx: 0 });

  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  // isUndone 전환 시 짧은 확인 시간(1.4s) 후 자동 닫힘
  useEffect(() => {
    if (isUndone) {
      remainingRef.current = 1400;
    }
  }, [isUndone]);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (paused || dragging) {
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(500, remainingRef.current - elapsed);
      return;
    }

    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onDismiss(item.id);
    }, remainingRef.current);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [paused, dragging, isUndone, item.id, onDismiss]);

  const yOffset = expanded ? -stackDepth * (CARD_H + CARD_GAP) : -stackDepth * 11;
  const scale = expanded ? 1 : 1 - stackDepth * 0.055;
  const baseOpacity = stackDepth < MAX_VISIBLE ? 1 : 0;
  const dragOpacity = dragging ? Math.max(0.35, 1 - Math.abs(dragX) / 280) : baseOpacity;

  return (
    <div
      ref={cardRef}
      role="status"
      aria-live="polite"
      className={`u435-t is-enter ${isUndone ? 'is-undo' : ''} ${
        !expanded && stackDepth > 0 ? 'is-back' : ''
      } ${dragging ? 'is-drag' : ''}`.trim()}
      style={
        {
          '--x': `${dragX.toFixed(1)}px`,
          '--y': `${yOffset}px`,
          '--s': scale.toFixed(3),
          '--o': dragOpacity,
          zIndex: 30 - stackDepth,
        } as React.CSSProperties
      }
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
        dragRef.current = { active: true, startX: e.clientX, dx: 0 };
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // 일부 브라우저 합성 이벤트 환경에서의 pointerCapture 예외 무시
        }
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.startX;
        dragRef.current.dx = dx;
        setDragX(dx);
      }}
      onPointerUp={() => {
        if (!dragRef.current.active) return;
        const finalDx = dragRef.current.dx;
        dragRef.current.active = false;
        setDragging(false);
        if (Math.abs(finalDx) > 80) {
          onDismiss(item.id);
        } else {
          setDragX(0);
        }
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
        setDragging(false);
        setDragX(0);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onDismiss(item.id);
        }
      }}
    >
      <span className="u435-ic" aria-hidden="true">
        <span className="ok">
          <svg viewBox="0 0 24 24">
            <path d="m6 12.5 4 4 8-9" />
          </svg>
        </span>
        <span className="bk">
          <svg viewBox="0 0 24 24">
            <path d="M9 14 4.5 9.5 9 5" />
            <path d="M4.5 9.5h9a5.5 5.5 0 0 1 0 11H11" />
          </svg>
        </span>
      </span>

      <span className="u435-tx">
        <span className="u435-head">
          {item.badge && !isUndone ? <span className="u435-badge">{item.badge}</span> : null}
          <b className="u435-title">
            {isUndone ? '직전 입력 취소 완료 (Undone)' : item.title}
          </b>
        </span>
        {item.subtitle && !isUndone ? (
          <span className="u435-sub">{item.subtitle}</span>
        ) : isUndone ? (
          <span className="u435-sub">{item.title}</span>
        ) : null}
      </span>

      {item.canUndo !== false && hasUndoHandler && !isUndone ? (
        <button
          type="button"
          className="u435-un"
          onClick={(e) => {
            e.stopPropagation();
            onUndoTrigger(item);
          }}
        >
          최근 입력 취소 (Undo)
        </button>
      ) : null}

      <button
        type="button"
        className="u435-x"
        aria-label="알림 닫기 (Dismiss)"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss(item.id);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>

      <span className="u435-pb" aria-hidden="true">
        <i
          key={isUndone ? 'undo-bar' : 'live-bar'}
          style={{ animationDuration: `${isUndone ? 1400 : durationMs}ms` }}
        />
      </span>
    </div>
  );
}

/**
 * 스택형 실행 취소 토스트 (#435 포팅)
 * - 최대 3개까지 카드 더미처럼 쌓이고, 호버/포커스 시 부채처럼 펼쳐지며 타이머가 일시정지됩니다.
 * - [취소 (Undo)] 클릭 시 즉시 onUndo를 호출하고 원본 #435의 되돌림 아이콘 모션을 보여줍니다.
 */
export function LucianUndoToast({
  toasts,
  onUndo,
  onDismiss,
  durationMs = 4800,
  className = '',
}: LucianUndoToastProps) {
  const regionRef = useRef<HTMLElement>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ghostTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const [expanded, setExpanded] = useState(false);
  const [undoneMap, setUndoneMap] = useState<Record<string, UndoneGhost>>({});

  useEffect(() => {
    const timers = ghostTimersRef.current;
    return () => {
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
      timers.forEach((tm) => clearTimeout(tm));
      timers.clear();
    };
  }, []);

  const handleDismiss = useCallback(
    (id: string) => {
      const existingTm = ghostTimersRef.current.get(id);
      if (existingTm) {
        clearTimeout(existingTm);
        ghostTimersRef.current.delete(id);
      }
      setUndoneMap((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      onDismiss(id);
    },
    [onDismiss]
  );

  const handleUndoTrigger = useCallback(
    (item: LucianToastItem) => {
      // 부모가 onUndo 내부에서 toasts 배열을 즉시 제거하더라도 1.3초간 '취소 완료' 피드백이 남도록 고스트 보존
      setUndoneMap((prev) => ({
        ...prev,
        [item.id]: { id: item.id, title: item.title },
      }));

      onUndo?.(item.id);

      const prevTm = ghostTimersRef.current.get(item.id);
      if (prevTm) clearTimeout(prevTm);

      const tm = setTimeout(() => {
        ghostTimersRef.current.delete(item.id);
        setUndoneMap((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        onDismiss(item.id);
      }, 1350);

      ghostTimersRef.current.set(item.id, tm);
    },
    [onDismiss, onUndo]
  );

  const mergedList = useMemo<LucianToastItem[]>(() => {
    const idsInProps = new Set(toasts.map((t) => t.id));
    const ghosts: LucianToastItem[] = Object.values(undoneMap)
      .filter((g) => !idsInProps.has(g.id))
      .map((g) => ({
        id: g.id,
        title: g.title,
        canUndo: false,
      }));
    return [...toasts, ...ghosts].slice(-MAX_VISIBLE);
  }, [toasts, undoneMap]);

  if (mergedList.length === 0) {
    return null;
  }

  const count = mergedList.length;
  const regionHeight =
    expanded && count > 1 ? count * CARD_H + (count - 1) * CARD_GAP : CARD_H + 22;

  return (
    <div className={`ux u435 ${className}`.trim()}>
      <section
        ref={regionRef}
        className={`u435-rg ${expanded ? 'is-paused' : ''}`.trim()}
        aria-label="실시간 작업 알림 (Action Toasts)"
        style={{ height: `${regionHeight}px` }}
        onPointerEnter={() => {
          if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
          setExpanded(true);
        }}
        onPointerLeave={() => {
          if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
          leaveTimerRef.current = setTimeout(() => {
            if (!regionRef.current?.contains(document.activeElement)) {
              setExpanded(false);
            }
          }, 140);
        }}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => {
          if (!regionRef.current?.contains(e.relatedTarget as Node | null)) {
            setExpanded(false);
          }
        }}
      >
        {mergedList.map((item, idx) => {
          const stackDepth = count - 1 - idx;
          return (
            <ToastCard
              key={item.id}
              item={item}
              stackDepth={stackDepth}
              expanded={expanded}
              paused={expanded}
              isUndone={Boolean(undoneMap[item.id])}
              hasUndoHandler={Boolean(onUndo)}
              durationMs={durationMs}
              onUndoTrigger={handleUndoTrigger}
              onDismiss={handleDismiss}
            />
          );
        })}
      </section>
    </div>
  );
}
