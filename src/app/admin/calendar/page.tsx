'use client';

import React from 'react';
import { CalendarDays, Lock, StickyNote } from 'lucide-react';
import { BaleSyncCalendarView } from '@/components/calendar/BaleSyncCalendarView';
import { useBaleSync } from '@/lib/store/balesync-store';

/**
 * 8. 일정 캘린더 & 포스트잇 메모 스튜디오 (/admin/calendar)
 * - '옷장정리' Lucian 포스트잇 캘린더 1:1 이식 + 연차/컨테이너/비자 만료일 연동
 */
export default function AdminCalendarPage() {
  const {
    state,
    adminRole,
    selectedDate,
    createCalendarMemo,
    updateCalendarMemo,
    deleteCalendarMemo,
  } = useBaleSync();

  const isOwner = adminRole === 'OWNER';
  const memos = state.calendarMemos ?? [];
  const privateCount = memos.filter((m) => m.isPrivate).length;

  return (
    <div className="space-y-4">
      <section className="lx-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: 'var(--ux-accent-soft)',
              color: 'var(--ux-accent)',
            }}
          >
            <CalendarDays className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold">
              온누리엘디 무역 일정 캘린더 &amp; 포스트잇 메모 (Schedule Calendar)
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              날짜를 클릭하면 우측에서 6색 포스트잇·16종 스티커 메모를 작성할 수 있으며, 직원 연차·컨테이너 출고·비자 만료일이 자동 표시됩니다.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold">
            <StickyNote className="w-3.5 h-3.5" style={{ color: 'var(--ux-warn)' }} />
            전체 메모 {memos.length}개
          </span>
          {isOwner && privateCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold"
              style={{
                background: 'var(--ux-warn-soft)',
                color: 'var(--ux-warn)',
              }}
            >
              <Lock className="w-3 h-3" />
              나만보기 {privateCount}개 (직원 비공개)
            </span>
          )}
        </div>
      </section>

      <BaleSyncCalendarView
        memos={isOwner ? memos : memos.filter((m) => !m.isPrivate)}
        employees={state.employees ?? []}
        leaveRecords={state.leaveRecords ?? []}
        shipments={state.shipments}
        readOnly={false}
        canPrivate={isOwner}
        initialDate={selectedDate}
        onCreateMemo={(payload) => createCalendarMemo(payload)}
        onUpdateMemo={(id, patch) => updateCalendarMemo(id, patch)}
        onDeleteMemo={(id) => deleteCalendarMemo(id)}
      />
    </div>
  );
}
