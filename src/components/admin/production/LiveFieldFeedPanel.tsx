'use client';

import React, { useMemo } from 'react';
import { Activity } from 'lucide-react';
import type { RealtimeFeedEvent } from '@/types/balesync';

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/**
 * 좁은 피드 카드에서 괄호 영문 병기가 본문 공간을 과도하게 차지하지 않도록 앞부분 기기명만 간결히 추출합니다.
 * 전체 기기명은 DOM title 툴팁으로 유지합니다.
 */
function formatCompactDeviceName(name?: string): string {
  if (!name) return '';
  const trimmed = name.trim();
  const parenIdx = trimmed.indexOf(' (');
  return parenIdx > 0 ? trimmed.slice(0, parenIdx) : trimmed;
}

/**
 * 품목코드가 없는 이벤트(기기 연결, 쓰레기 계근, 선적 상태 등)에서도 윗줄이 비지 않도록
 * 타입별 한영 병기 라벨과 시맨틱 색상을 반환합니다.
 */
function getEventTypeBadge(ev: RealtimeFeedEvent): {
  label: string;
  bg: string;
  color: string;
} | null {
  switch (ev.type) {
    case 'DEVICE_PAIRED':
      return {
        label: '기기 연결 (Paired)',
        bg: 'var(--ux-accent-soft)',
        color: 'var(--ux-accent)',
      };
    case 'TRASH_WEIGHED':
      return {
        label: ev.category_ko ? `${ev.category_ko} 계근 (Trash)` : '쓰레기 계근 (Trash)',
        bg: 'var(--ux-warn-soft)',
        color: 'var(--ux-warn)',
      };
    case 'SHIPMENT_STATUS':
      return {
        label: '선적 (Shipment)',
        bg: 'var(--ux-accent-soft)',
        color: 'var(--ux-accent)',
      };
    case 'QUICK_ADJUST':
      return {
        label: '보정 (Adjust)',
        bg: 'var(--ux-warn-soft)',
        color: 'var(--ux-warn)',
      };
    case 'PRODUCTION_UNDO':
      return {
        label: '취소 (Undo)',
        bg: 'color-mix(in srgb, var(--ux-danger) 14%, transparent)',
        color: 'var(--ux-danger)',
      };
    default:
      return null;
  }
}

export interface LiveFieldFeedPanelProps {
  events: RealtimeFeedEvent[];
  highlightedItemIds: Record<string, number>;
  isHydrated: boolean;
  onSelectCategory?: (categoryKo: RealtimeFeedEvent['category_ko']) => void;
}

export const LiveFieldFeedPanel = React.memo(function LiveFieldFeedPanel({
  events,
  highlightedItemIds,
  isHydrated,
  onSelectCategory,
}: LiveFieldFeedPanelProps) {
  const visibleEvents = useMemo(() => events.slice(0, 14), [events]);

  return (
    <aside
      className="lx-card flex flex-col overflow-hidden"
      aria-label="실시간 현장 피드 (Live Field Feed)"
    >
      <div
        className="px-4 py-3 border-b flex items-center justify-between"
        style={{ borderColor: 'var(--ux-line)' }}
      >
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <Activity className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
          <span>실시간 피드</span>
          <span className="text-[11px] font-normal" style={{ color: 'var(--ux-ink-3)' }}>
            Live Feed
          </span>
        </div>
        <span className="text-[11px] tabular-nums" style={{ color: 'var(--ux-ink-3)' }}>
          {visibleEvents.length}건
        </span>
      </div>

      <div className="max-h-[540px] overflow-y-auto">
        {!isHydrated || visibleEvents.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs" style={{ color: 'var(--ux-ink-3)' }}>
            현장 기기 입력 대기 중
          </div>
        ) : (
          visibleEvents.map((ev) => {
            const isLive = Boolean(ev.item_id && highlightedItemIds[ev.item_id]);
            const deltaText =
              typeof ev.delta === 'number'
                ? ev.delta > 0
                  ? `+${ev.delta}`
                  : `${ev.delta}`
                : typeof ev.trash_kg === 'number'
                  ? `+${ev.trash_kg}kg`
                  : null;
            const badge = getEventTypeBadge(ev);
            const compactDevice = formatCompactDeviceName(ev.device_name);
            const fullTooltip = ev.device_name
              ? `${ev.device_name} · ${ev.summary}`
              : ev.summary;

            return (
              <div
                key={ev.id}
                title={fullTooltip}
                onClick={() => {
                  if (ev.category_ko && onSelectCategory) {
                    onSelectCategory(ev.category_ko);
                  }
                }}
                className={`lx-table-row px-3.5 py-2.5 text-xs ${
                  ev.category_ko && onSelectCategory ? 'cursor-pointer' : ''
                }`}
                style={isLive ? { background: 'var(--ux-mint-soft)' } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    {ev.item_code ? (
                      <span className="font-mono font-bold shrink-0">{ev.item_code}</span>
                    ) : null}
                    {badge ? (
                      <span
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none shrink-0"
                        style={{ background: badge.bg, color: badge.color }}
                      >
                        {badge.label}
                      </span>
                    ) : !ev.item_code ? (
                      <span
                        className="text-[10.5px] font-semibold shrink-0"
                        style={{ color: 'var(--ux-ink-2)' }}
                      >
                        활동 (Event)
                      </span>
                    ) : null}
                    {deltaText ? (
                      <span
                        className="font-mono font-bold tabular-nums shrink-0"
                        style={{
                          color:
                            ev.delta && ev.delta < 0
                              ? 'var(--ux-danger)'
                              : typeof ev.trash_kg === 'number'
                                ? 'var(--ux-warn)'
                                : 'var(--ux-mint)',
                        }}
                      >
                        {deltaText}
                      </span>
                    ) : null}
                  </div>
                  <span
                    className="text-[10.5px] tabular-nums shrink-0"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    {formatClock(ev.timestamp)}
                  </span>
                </div>
                <p
                  className="text-[11px] leading-snug line-clamp-2 break-words mt-1"
                  style={{ color: 'var(--ux-ink-2)' }}
                >
                  {ev.summary}
                </p>
                {compactDevice ? (
                  <p
                    className="text-[10px] truncate mt-0.5"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    {compactDevice}
                  </p>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
});
