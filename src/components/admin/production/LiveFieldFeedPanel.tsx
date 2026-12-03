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

            return (
              <div
                key={ev.id}
                onClick={() => {
                  if (ev.category_ko && onSelectCategory) {
                    onSelectCategory(ev.category_ko);
                  }
                }}
                className={`lx-table-row px-4 py-2.5 text-xs ${
                  ev.category_ko && onSelectCategory ? 'cursor-pointer' : ''
                }`}
                style={isLive ? { background: 'var(--ux-mint-soft)' } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {ev.item_code && (
                      <span className="font-mono font-bold shrink-0">{ev.item_code}</span>
                    )}
                    {deltaText && (
                      <span
                        className="font-mono font-bold tabular-nums"
                        style={{
                          color:
                            ev.delta && ev.delta < 0
                              ? 'var(--ux-danger)'
                              : 'var(--ux-mint)',
                        }}
                      >
                        {deltaText}
                      </span>
                    )}
                  </div>
                  <span
                    className="text-[10.5px] tabular-nums shrink-0"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    {formatClock(ev.timestamp)}
                  </span>
                </div>
                <p
                  className="text-[11px] truncate mt-0.5"
                  style={{ color: 'var(--ux-ink-2)' }}
                >
                  {ev.device_name ? `${ev.device_name} · ` : ''}
                  {ev.summary}
                </p>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
});
